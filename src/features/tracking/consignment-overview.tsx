import { LockKeyhole, ShieldCheck } from 'lucide-react'

import { formatDashedDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { StageState, TrackingJob } from '@/types/tracking'
import { skippedStageLabels, stageLabels, stageStateNames } from './stages'

/** Model names longer than this step down a size, so they wrap onto fewer lines. */
const LONG_MODEL_NAME = 20

/** Shown in place of the sale date until the watch has sold, in the shape the date will take; read out as words. */
const NOT_YET = 'dd-mm-yyyy'

/**
 * What the customer looks at first, in one navy card: the watch, and beside
 * it, in a half of the same width, the consignment's key details with two
 * short notes on how it is handled in a row underneath them; below both, on a
 * clear glass panel instead of a divider, where the consignment stands now.
 * The watch side opens with the brand, in the gold of a section label. The watch photo has a navy
 * background of its own, so it fades into the card: downwards on phones, to
 * the right from lg.
 */
export function ConsignmentOverview({ job }: { job: TrackingJob }) {
  const { watch } = job
  // The ERP gives a reason only when a job needs a second look, such as a reversed payout.
  const needsAttention = job.currentStatus === 'RETURNED' || job.statusReason !== null
  // A skipped stage counts as passed.
  const completed = job.milestones.filter(({ state }) => state === 'DONE' || state === 'SKIPPED').length
  const intake = job.timeline.find((event) => event.type === 'INTAKE') ?? job.timeline[0]!
  // The sale that stands: one a later event corrected does not count.
  const correctedIds = new Set(job.timeline.flatMap((event) => event.correctsEventIds))
  const sale = job.timeline.find((event) => event.type === 'SOLD' && !correctedIds.has(event.eventId))
  const details = [
    { label: 'Tracking', value: job.trackingCode },
    { label: 'หมายเลขประจำเรือน', value: watch.serialMasked },
    { label: 'วันที่รับฝากขาย', value: formatDashedDate(intake.occurredAt) },
    { label: 'วันที่ฝากขายสำเร็จ', value: sale ? formatDashedDate(sale.occurredAt) : null },
  ]
  const notes = [
    { Icon: ShieldCheck, text: 'ฝากขายกับมืออาชีพ' },
    { Icon: LockKeyhole, text: 'ป้องกันการเข้าถึงข้อมูล' },
  ]

  return (
    <section
      aria-labelledby="consignment-overview"
      // The hairline frame sits above the photo, so it runs unbroken round the whole card.
      className="frame-inset grid overflow-hidden rounded-2xl bg-primary text-white before:z-10 lg:grid-cols-[minmax(0,0.65fr)_minmax(0,1.7fr)] xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.7fr)]"
    >
      <h2 id="consignment-overview" className="sr-only">ภาพรวมงานฝากขาย</h2>

      {/*
        Wide and short above the text, so the card stays compact, framed a little high so the watch head stays whole;
        from lg the photo takes the card's height.
      */}
      <div className="relative aspect-[16/10] sm:aspect-[5/2] lg:aspect-auto">
        <img
          src={watch.imageUrl}
          alt={job.isDemo ? 'ภาพนาฬิกาประกอบข้อมูลตัวอย่าง' : 'ภาพนาฬิกาประกอบ ไม่ใช่ภาพนาฬิกาของคุณ'}
          className="absolute inset-0 size-full object-cover max-lg:object-[center_30%] [mask-image:linear-gradient(to_bottom,black_60%,transparent)] lg:[mask-image:linear-gradient(to_right,black_62%,transparent)]"
        />
        <span className="absolute bottom-4 left-5 text-[10px] tracking-[0.2em] text-white/55 max-lg:hidden">ILLUSTRATIVE IMAGE</span>
      </div>

      <div className="flex flex-col gap-6 px-6 pt-1 pb-6 sm:px-8 sm:pb-7 lg:py-7 lg:ps-6">
        {/* Watch and details share the row equally; a long model name wraps within its half. */}
        <div className="grid gap-6 md:grid-cols-2 md:gap-8 xl:gap-10">
          <div className="min-w-0">
            <p className="text-sm font-medium tracking-[0.2em] text-gold-light uppercase">{watch.brand}</p>
            <h3
              className={cn(
                'mt-1 font-heading text-3xl leading-tight tracking-[0.04em] text-balance break-words uppercase',
                watch.model.length > LONG_MODEL_NAME && 'text-2xl',
              )}
            >
              {watch.model}
            </h3>
            <p className="mt-1 text-sm text-white/60 tabular-nums">Ref. {watch.reference}</p>
          </div>

          {/* Top to bottom: the four details two by two, then the notes side by side. */}
          <div className="flex flex-col justify-center gap-4">
            <dl className="grid grid-cols-2 gap-x-8 gap-y-3">
              {details.map(({ label, value }) => (
                <div key={label} className="min-w-0">
                  <dt className="truncate text-xs text-white/55">{label}</dt>
                  <dd className="mt-0.5 truncate font-medium tabular-nums">
                    {value ?? (
                      <>
                        <span aria-hidden="true" className="text-white/45">{NOT_YET}</span>
                        <span className="sr-only">ยังไม่ระบุ</span>
                      </>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            <ul role="list" className="flex flex-wrap gap-x-6 gap-y-2 text-xs leading-5 text-white/65">
              {notes.map(({ Icon, text }) => (
                <li key={text} className="flex items-center gap-2">
                  <Icon className="size-3.5 shrink-0 text-gold-light/80" aria-hidden="true" /> {text}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* The status runs the full width, so each milestone has room for its name; the step count shares its line. */}
        <div className="glass-clear rounded-xl p-5 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
            <div>
              <p className="flex items-center gap-2 text-xs text-white/70">
                <span aria-hidden="true" className={cn('size-1.5 rounded-full', needsAttention ? 'bg-amber-300' : 'bg-emerald-300')} />
                สถานะปัจจุบัน
              </p>
              <h3 id="current-status" className="text-gold-gradient mt-1 text-2xl leading-snug font-medium">{job.statusLabel}</h3>
            </div>
            <p className="pb-1 text-sm text-white/70">
              ขั้นตอนหลัก <span className="ms-1 font-medium text-white tabular-nums">{completed} จาก {job.milestones.length}</span>
            </p>
          </div>
          {job.statusReason && <p className="mt-1 text-sm leading-6 text-white/70">{job.statusReason}</p>}
          <Milestones job={job} />
        </div>

      </div>
    </section>
  )
}

const labelColors: Record<StageState, string> = {
  DONE: 'text-white/80',
  CURRENT: 'text-gold-light',
  SKIPPED: 'text-white/50',
  UPCOMING: 'text-white/40',
}

/**
 * Segmented progress through the six main stages, adapted from blocks.so
 * `stats-06` (Stats with Status, MIT). The stages done and the one under way
 * are full gold bars, the one under way named in light gold (the dot by
 * "สถานะปัจจุบัน" says whether it needs attention), and a stage the job did
 * not need (no repair) is a faint gold bar named for why. Names show under the bars from
 * sm, wrapping if they must; on phones only screen readers get them, with
 * each stage's state.
 */
function Milestones({ job }: { job: TrackingJob }) {
  return (
    <ol aria-label="ขั้นตอนหลัก" className="mt-4 grid gap-1" style={{ gridTemplateColumns: `repeat(${job.milestones.length}, minmax(0, 1fr))` }}>
      {job.milestones.map(({ key, state }) => (
        <li key={key}>
          <span aria-hidden="true" className={cn('relative block h-1.5 overflow-hidden rounded-full', state === 'SKIPPED' ? 'bg-gold/60' : 'bg-white/15')}>
            {(state === 'DONE' || state === 'CURRENT') && (
              <span className="absolute inset-0 rounded-full bg-gradient-to-r from-gold to-gold-light" />
            )}
          </span>
          <span aria-hidden="true" className={cn('mt-2 block text-xs leading-snug text-balance max-sm:hidden', labelColors[state])}>
            {(state === 'SKIPPED' && skippedStageLabels[key]) || stageLabels[key]}
          </span>
          <span className="sr-only">{stageLabels[key]}: {stageStateNames[state]}</span>
        </li>
      ))}
    </ol>
  )
}
