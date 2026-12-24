import { Check, Minus, RotateCw } from 'lucide-react'

import { formatDayMonth, formatShortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { StageKey, StageState, TrackingJob } from '@/types/tracking'
import { skippedStageLabels, stageLabels, stageNumerals, stageProgress, stageStateNames } from './stages'

interface ProgressPanelProps {
  job: TrackingJob
  busy: boolean
  refreshing: boolean
  onRefresh: () => void
}

/**
 * Where the consignment stands: its status in words, what last happened and
 * when the data last changed, with the six main stages on one line. From xl
 * the words sit beside the line; below that, above it.
 */
export function ProgressPanel({ job, busy, refreshing, onRefresh }: ProgressPanelProps) {
  // The ERP gives a reason only when a job needs a second look, such as a reversed payout.
  const needsAttention = job.currentStatus === 'RETURNED' || job.statusReason !== null
  const correctedIds = new Set(job.timeline.flatMap((event) => event.correctsEventIds))
  // Without a reason, the line under the status is what the newest standing event says happened.
  const note = job.statusReason ?? job.timeline.filter((event) => !correctedIds.has(event.eventId)).at(-1)?.description

  return (
    <section aria-labelledby="progress" className="panel-night px-5 pt-5.5 pb-4 sm:px-8 sm:pt-6.5 sm:pb-7 xl:flex xl:items-center xl:gap-11">
      <div className="xl:w-[23rem] xl:shrink-0">
        <h2 id="progress" className="text-[22px] leading-snug font-medium sm:text-2xl">ความคืบหน้า</h2>
        <p className="mt-2.5 flex items-center gap-2 text-[13px] font-medium text-gold-light">
          <span aria-hidden="true" className={cn('size-1.5 rounded-full', needsAttention ? 'bg-amber-300' : 'bg-emerald-300')} />
          สถานะปัจจุบัน
        </p>
        <p id="current-status" className="font-heading text-[26px] leading-snug font-medium sm:text-3xl sm:leading-snug xl:text-[28px]">{job.statusLabel}</p>
        {note && <p className="mt-0.5 max-w-prose text-sm text-muted-foreground">{note}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-x-1 text-[13px] text-muted-foreground max-md:hidden">
          <Updated job={job} />
          <RefreshButton busy={busy} refreshing={refreshing} onRefresh={onRefresh} />
        </div>
      </div>

      <StageLine job={job} className="mt-4 md:mt-7 xl:mt-0 xl:min-w-0 xl:flex-1 xl:border-l xl:ps-11" />

      {/* Phones: under the line, where the thumb is after reading it. */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 border-t text-[13px] text-muted-foreground md:hidden">
        <Updated job={job} />
        <RefreshButton busy={busy} refreshing={refreshing} onRefresh={onRefresh} labelled />
      </div>
    </section>
  )
}

function Updated({ job }: { job: TrackingJob }) {
  return <p>อัปเดตล่าสุด <time dateTime={job.sourceUpdatedAt} className="tabular-nums">{formatShortDate(job.sourceUpdatedAt, true)} น.</time></p>
}

function RefreshButton({ busy, refreshing, onRefresh, labelled = false }: Omit<ProgressPanelProps, 'job'> & { labelled?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md text-sm font-semibold text-gold-light outline-none hover:text-white focus-visible:ring-[3px] focus-visible:ring-gold-light/50 disabled:pointer-events-none disabled:opacity-50',
        !labelled && 'min-w-11',
      )}
      aria-label={labelled ? undefined : 'ดูข้อมูลล่าสุด'}
      disabled={busy}
      onClick={onRefresh}
    >
      <RotateCw size={labelled ? 15 : 17} className={cn(refreshing && 'animate-spin')} aria-hidden="true" />
      {labelled && 'ดูข้อมูลล่าสุด'}
    </button>
  )
}

/** Half of the line between two stages; lit once the job has got as far as the stage it leads to. */
function Segment({ lit, className }: { lit: boolean; className: string }) {
  return <span aria-hidden="true" className={cn('absolute', lit ? 'bg-gold-light' : 'bg-white/20', className)} />
}

/** The mark on the line: a gold seal once done, a ring where the job is now, a dash for a stage it did not need. */
function StageNode({ state }: { state: StageState }) {
  if (state === 'CURRENT') {
    return (
      <span className="relative flex size-7 items-center justify-center rounded-full border-2 border-gold-light bg-card shadow-[0_0_0_6px_rgb(227_212_176/0.14)]">
        <span className="size-2.5 rounded-full bg-gold-light" />
      </span>
    )
  }
  if (state === 'DONE') {
    return (
      <span className="relative flex size-[22px] items-center justify-center rounded-full bg-linear-to-br from-[#f1e6c9] to-[#c9aa80] text-navy">
        <Check size={13} strokeWidth={2.8} />
      </span>
    )
  }
  if (state === 'SKIPPED') {
    return (
      <span className="relative flex size-[22px] items-center justify-center rounded-full border border-gold-light/60 bg-card text-gold-light">
        <Minus size={12} strokeWidth={2.4} />
      </span>
    )
  }
  return <span className="relative size-[22px] rounded-full border border-white/40 bg-card" />
}

/**
 * The six main stages as a tracking line: gold as far as the job has got, a
 * numeral over each mark, the stage's name and the day it was finished under
 * it. Phones turn the line upright, with the name and day beside each mark.
 * Screen readers get every stage with its state either way.
 */
function StageLine({ job, className }: { job: TrackingJob; className?: string }) {
  const { reachedIndex } = stageProgress(job)
  const last = job.milestones.length - 1
  const correctedIds = new Set(job.timeline.flatMap((event) => event.correctsEventIds))
  const finishedAt = (key: StageKey) => job.timeline.filter((event) => event.stage === key && !correctedIds.has(event.eventId)).at(-1)?.occurredAt

  return (
    <ol
      aria-label="ขั้นตอนหลัก"
      className={cn('md:grid', className)}
      style={{ gridTemplateColumns: `repeat(${job.milestones.length}, minmax(0, 1fr))` }}
    >
      {job.milestones.map(({ key, state }, index) => {
        const finished = state === 'DONE' ? finishedAt(key) : undefined
        const reached = index <= reachedIndex
        return (
          <li key={key} className="relative flex min-h-[58px] items-center gap-2.5 md:min-h-0 md:flex-col md:items-center md:gap-0 md:px-1 md:text-center">
            {index > 0 && <Segment lit={reached} className="top-0 left-[47px] h-1/2 w-0.5 md:top-[39px] md:left-0 md:h-0.5 md:w-1/2" />}
            {index < last && <Segment lit={index < reachedIndex} className="top-1/2 left-[47px] h-1/2 w-0.5 md:top-[39px] md:left-1/2 md:h-0.5 md:w-1/2" />}
            <span
              aria-hidden="true"
              className={cn('w-6 shrink-0 font-display text-lg leading-none md:h-[26px] md:w-auto', state === 'CURRENT' ? 'text-white' : reached ? 'text-gold-light' : 'text-gold-light/60')}
            >
              {stageNumerals[key]}
            </span>
            <span aria-hidden="true" className="flex w-7 shrink-0 justify-center md:h-7 md:w-auto md:items-center">
              <StageNode state={state} />
            </span>
            <span aria-hidden="true" className="ms-1 min-w-0 flex-1 md:ms-0 md:mt-3 md:flex-none">
              <span className={cn('block text-[15px] leading-snug text-balance md:text-sm', state === 'CURRENT' ? 'font-semibold' : 'font-medium', state === 'UPCOMING' && 'text-white/75')}>
                {(state === 'SKIPPED' && skippedStageLabels[key]) || stageLabels[key]}
              </span>
            </span>
            <span aria-hidden="true" className="shrink-0 text-[13px] text-muted-foreground tabular-nums md:shrink">
              {state === 'DONE' && (finished ? `เสร็จ ${formatDayMonth(finished)}` : 'เสร็จแล้ว')}
              {state === 'CURRENT' && <span className="text-gold-light">{stageStateNames.CURRENT}</span>}
              {state === 'SKIPPED' && 'ข้ามขั้นนี้'}
            </span>
            <span className="sr-only">
              {stageLabels[key]}: {stageStateNames[state]}{finished ? ` ${formatDayMonth(finished)}` : ''}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
