import { formatShortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { TrackingJob } from '@/types/tracking'
import { Ornament } from './ornament'

/** Model names longer than this step down a size, so they wrap onto fewer lines. */
const LONG_MODEL_NAME = 20

/** From xl the facts sit on one row, one column each. */
const ONE_ROW: Record<number, string> = {
  1: 'xl:grid-cols-1',
  2: 'xl:grid-cols-2',
  3: 'xl:grid-cols-3',
  4: 'xl:grid-cols-4',
  5: 'xl:grid-cols-5',
}

/**
 * Which watch this is: its photograph as a soft-cornered picture with a faint
 * warm halo, beside (under, on phones) its brand, its model in the page's
 * largest type and the consignment's fixed facts. A fact the job does not
 * have yet, such as a sale date, is left out.
 */
export function WatchSummary({ job }: { job: TrackingJob }) {
  const { watch } = job
  const intake = job.timeline.find((event) => event.type === 'INTAKE') ?? job.timeline[0]
  // The sale that stands: one a later event corrected does not count.
  const correctedIds = new Set(job.timeline.flatMap((event) => event.correctsEventIds))
  const sale = job.timeline.find((event) => event.type === 'SOLD' && !correctedIds.has(event.eventId))
  const facts = [
    { label: 'Ref.', value: watch.reference },
    { label: 'หมายเลขประจำเรือน', value: watch.serialMasked },
    { label: 'เลข Tracking', value: job.trackingCode },
    { label: 'วันที่รับฝากขาย', value: intake && formatShortDate(intake.occurredAt) },
    { label: 'วันที่ขายสำเร็จ', value: sale && formatShortDate(sale.occurredAt) },
  ].filter(({ value }) => value)
  // Empty cells that carry the hairline to the end of the last row: two columns below lg, three below xl.
  const emptyCells = (columns: number) => (columns - (facts.length % columns)) % columns

  return (
    <section aria-labelledby="watch-name" className="flex flex-col gap-7 sm:flex-row sm:items-center sm:gap-8 lg:gap-15">
      <figure className="relative shrink-0 sm:w-56 lg:w-80">
        <div
          aria-hidden="true"
          className="absolute -inset-x-3 -inset-y-3.5 rounded-[50%] bg-[radial-gradient(closest-side,rgb(227_212_176/0.2),transparent)] blur-[10px] lg:-inset-x-6.5 lg:-inset-y-5.5"
        />
        <img
          src={watch.imageUrl}
          alt={job.isDemo ? 'ภาพนาฬิกาประกอบข้อมูลตัวอย่าง' : 'ภาพนาฬิกาประกอบ ไม่ใช่ภาพนาฬิกาของคุณ'}
          className="relative aspect-[4/3] w-full rounded-3xl object-cover object-[54%_40%] shadow-[0_0_0_1px_rgb(227_212_176/0.2),0_44px_90px_rgb(0_0_0/0.55)] sm:aspect-[4/5] sm:rounded-[28px]"
        />
        <figcaption className="absolute bottom-4 left-4 rounded-full bg-background/60 px-3 py-0.5 text-xs text-white/75">ภาพประกอบ</figcaption>
      </figure>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium tracking-[0.34em] text-gold-light uppercase lg:text-[13px]">{watch.brand}</p>
        <h2
          id="watch-name"
          className={cn(
            'mt-0.5 font-display leading-[1.08] font-medium tracking-[0.01em] text-balance break-words',
            watch.model.length > LONG_MODEL_NAME ? 'text-4xl lg:text-5xl xl:text-6xl' : 'text-5xl lg:text-6xl xl:text-[76px]',
          )}
        >
          {watch.model}
        </h2>
        <Ornament className="mt-4 mb-3.5 lg:mt-5.5 lg:mb-5" />

        <h3 className="font-sans text-[13px] font-medium text-gold-light">ข้อมูลนาฬิกา</h3>
        <dl className={cn('mt-2.5 grid grid-cols-2 gap-x-4 border-b lg:grid-cols-3 lg:gap-x-6', ONE_ROW[facts.length])}>
          {facts.map(({ label, value }) => (
            <div key={label} className="min-w-0 border-t pt-3 pb-2.5 lg:pt-3.5 lg:pb-3">
              <dt className="text-[13px] text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 font-medium break-words tabular-nums lg:text-[17px] xl:text-base">{value}</dd>
            </div>
          ))}
          {[0, 1].map((cell) => (
            <div
              key={cell}
              aria-hidden="true"
              className={cn('border-t xl:hidden', cell < emptyCells(2) ? 'block' : 'hidden', cell < emptyCells(3) ? 'lg:block' : 'lg:hidden')}
            />
          ))}
        </dl>
      </div>
    </section>
  )
}
