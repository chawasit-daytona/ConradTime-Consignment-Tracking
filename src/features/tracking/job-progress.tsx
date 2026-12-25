import { useId } from 'react'
import { RotateCw } from 'lucide-react'

import { formatDayMonth, formatShortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { StageKey, StageState, TrackingJob } from '@/types/tracking'
import { skippedStageLabels, stageLabels, stageProgress, stageStateNames } from './stages'

interface JobProgressProps {
  job: TrackingJob
  busy: boolean
  refreshing: boolean
  onRefresh: () => void
  className?: string
}

/** One stage of the line: gold once done, dashed where the job skipped it, half navy while under way. */
const BAR: Record<StageState, string> = {
  DONE: 'bg-linear-to-r from-[#c9aa80] to-gold',
  SKIPPED: 'bg-[repeating-linear-gradient(90deg,#b8946c_0_5px,transparent_5px_9px)]',
  CURRENT: 'bg-[linear-gradient(90deg,#0f1c32_0_50%,rgb(15_28_50/0.14)_50%_100%)]',
  UPCOMING: 'bg-navy/10',
}

/**
 * Where the consignment stands, in little room: a ring for how far along the
 * six main stages it is, its status in words with what last happened, the
 * stages as one segmented line, and under the line the stage it is at and
 * the one after. It shows no heading of its own: it sits under the watch's
 * details, in their card. Screen readers get the heading and every stage
 * with its state.
 */
export function JobProgress({ job, busy, refreshing, onRefresh, className }: JobProgressProps) {
  const returned = job.currentStatus === 'RETURNED'
  // The ERP gives a reason only when a job needs a second look, such as a reversed payout.
  const needsAttention = returned || job.statusReason !== null
  const correctedIds = new Set(job.timeline.flatMap((event) => event.correctsEventIds))
  const standing = job.timeline.filter((event) => !correctedIds.has(event.eventId))
  // Without a reason, the line under the status is what the newest standing event says happened.
  const note = job.statusReason ?? standing.at(-1)?.description
  const finishedAt = (key: StageKey) => standing.filter((event) => event.stage === key).at(-1)?.occurredAt
  const { reachedIndex, next } = stageProgress(job)
  const reached = job.milestones[reachedIndex]!
  const allDone = job.milestones.every(({ state }) => state === 'DONE' || state === 'SKIPPED')
  // A stage under way counts as half of one.
  const share = job.milestones.reduce((sum, { state }) => sum + (state === 'DONE' || state === 'SKIPPED' ? 1 : state === 'CURRENT' ? 0.5 : 0), 0) / job.milestones.length
  const stages = job.milestones.map(({ key, state }) => {
    const finished = state === 'DONE' ? finishedAt(key) : undefined
    return { key, state, words: `${stageLabels[key]}: ${stageStateNames[state]}${finished ? ` ${formatDayMonth(finished)}` : ''}` }
  })
  const updated = <>อัปเดต <time dateTime={job.sourceUpdatedAt}>{formatShortDate(job.sourceUpdatedAt, true)} น.</time></>

  return (
    <section aria-labelledby="progress" className={className}>
      <h3 id="progress" className="sr-only">ความคืบหน้า</h3>
      <div className="flex items-start gap-3 sm:gap-4 xl:items-center">
        {/* A job handed back stopped where it was: its ring is grey, so it does not read as still going. */}
        <StageRing share={share} at={reachedIndex + 1} of={job.milestones.length} stopped={returned} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className={cn(
                'mt-2 size-2 shrink-0 rounded-full sm:mt-2.5',
                needsAttention ? 'bg-amber-500 shadow-[0_0_0_3px_rgb(245_158_11/0.2)]' : 'bg-emerald-500 shadow-[0_0_0_3px_rgb(16_185_129/0.18)]',
              )}
            />
            <p id="current-status" className="font-heading text-lg leading-snug font-semibold sm:text-xl sm:leading-snug">{job.statusLabel}</p>
          </div>
          {note && <p className="mt-0.5 text-[13px] leading-normal text-muted-foreground">{note}</p>}
          {/* Under the note until xl, where the card is wide enough to put it beside the refresh button. */}
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums xl:hidden">{updated}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
          <p className="tabular-nums max-xl:hidden">{updated}</p>
          <button
            type="button"
            className="group -my-1.5 -me-1.5 flex size-11 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50"
            aria-label="ดูข้อมูลล่าสุด"
            disabled={busy}
            onClick={onRefresh}
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-[rgb(118_118_128/0.12)] text-bronze transition-colors group-hover:bg-[rgb(118_118_128/0.22)] group-hover:text-navy">
              <RotateCw size={15} strokeWidth={2} className={cn(refreshing && 'animate-spin')} aria-hidden="true" />
            </span>
          </button>
        </div>
      </div>

      <div aria-hidden="true" className="mt-3.5 flex gap-1">
        {stages.map(({ key, state, words }) => (
          <span key={key} title={words} className={cn('h-[5px] flex-1 rounded-full', BAR[state])} />
        ))}
      </div>
      <p className="mt-2 flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
        <span>
          {returned ? 'หยุดที่ขั้นที่' : 'ขั้นที่'} {reachedIndex + 1}
          <span className="sr-only"> จาก {job.milestones.length}</span> ·{' '}
          <b className="font-semibold text-foreground">{(reached.state === 'SKIPPED' && skippedStageLabels[reached.key]) || stageLabels[reached.key]}</b>
        </span>
        {next ? (
          <span>ถัดไป <b className="font-semibold text-foreground">{next}</b></span>
        ) : (
          !returned && <span className="font-semibold text-bronze">{allDone ? 'ครบทุกขั้นตอน' : 'ขั้นสุดท้าย'}</span>
        )}
      </p>
      <ol aria-label="ขั้นตอนหลัก" className="sr-only">
        {stages.map(({ key, words }, index) => (
          <li key={key} aria-current={index === reachedIndex ? 'step' : undefined}>{words}</li>
        ))}
      </ol>
    </section>
  )
}

/** How far along the stages the job is, as a ring with the stage it has reached in the middle. */
function StageRing({ share, at, of, stopped }: { share: number; at: number; of: number; stopped: boolean }) {
  const gold = useId()
  const radius = 27
  const around = 2 * Math.PI * radius
  return (
    <div aria-hidden="true" className="relative size-14 shrink-0 sm:size-16">
      <svg viewBox="0 0 64 64" className="size-full -rotate-90">
        <defs>
          <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e3cfa2" />
            <stop offset="1" stopColor="#9d7b5c" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r={radius} fill="none" strokeWidth="7" className="stroke-navy/10" />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          stroke={stopped ? 'rgb(15 28 50 / 0.3)' : `url(#${gold})`}
          strokeDasharray={`${(around * share).toFixed(1)} ${around.toFixed(1)}`}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="flex items-baseline tabular-nums">
          <b className="text-[19px] leading-none font-bold sm:text-[21px]">{at}</b>
          <span className="text-[11px] leading-none text-muted-foreground sm:text-xs">/{of}</span>
        </span>
      </span>
    </div>
  )
}
