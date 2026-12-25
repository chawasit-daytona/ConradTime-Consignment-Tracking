import { findWatchBrand } from '@/data/watch-brands'
import { formatShortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { TrackingJob } from '@/types/tracking'
import { BrandTag } from './brand-tag'
import { JobProgress } from './job-progress'
import { WatchPhotos } from './watch-photos'

/** Model names longer than this step down a size, so they stay beside the brand on more screens. */
const LONG_MODEL_NAME = 20

/** From xl the details sit on one row, a column each; below that they are two to a row. */
const ONE_ROW: Record<number, string> = {
  1: 'xl:grid-cols-1',
  2: 'xl:grid-cols-2',
  3: 'xl:grid-cols-3',
  4: 'xl:grid-cols-4',
}

interface WatchSummaryProps {
  job: TrackingJob
  busy: boolean
  refreshing: boolean
  onRefresh: () => void
}

/**
 * The top of the page, on its white satin: the watch's pictures as a pile of
 * prints, and beside them (under them on phones) its brand and model on one
 * line, then one glass card. The brand is its logo in a tag when the shop
 * supplied one (the tag lifts and leans under a pointer or a finger), and
 * its name in the model's type when not. The card's top is the consignment's
 * fixed details, a small name over each value: the intake date and the sale
 * date, then the reference and the serial. The sale date keeps its cell
 * before the watch is sold, with a dash where the date will be; any other
 * detail the job lacks has no cell. Under them, in the same card, is where
 * the consignment stands. The Tracking code is in the page's breadcrumb, not
 * here.
 */
export function WatchSummary({ job, busy, refreshing, onRefresh }: WatchSummaryProps) {
  const { watch } = job
  const brand = findWatchBrand(watch.brand)
  const intake = job.timeline.find((event) => event.type === 'INTAKE') ?? job.timeline[0]
  // The sale that stands: one a later event corrected does not count.
  const correctedIds = new Set(job.timeline.flatMap((event) => event.correctsEventIds))
  const sale = job.timeline.find((event) => event.type === 'SOLD' && !correctedIds.has(event.eventId))
  const details: { label: string; value?: string; awaited?: boolean }[] = [
    { label: 'วันที่รับฝากขาย', value: intake && formatShortDate(intake.occurredAt) },
    // Always there, beside the intake date: a watch not sold yet has no date to show.
    { label: 'วันที่ขายสำเร็จ', value: sale && formatShortDate(sale.occurredAt), awaited: true },
    { label: 'Ref.', value: watch.reference },
    { label: 'หมายเลขประจำเรือน', value: watch.serialMasked },
  ].filter(({ value, awaited }) => value || awaited)
  // Below xl, with an odd number of details the first takes a row alone, and the rest pair up under it.
  const lead = details.length % 2 === 1

  return (
    <section aria-labelledby="watch-name" className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:gap-8 lg:gap-11">
      <WatchPhotos
        className="shrink-0 sm:w-52 lg:w-64"
        images={watch.imageUrls}
        alt={job.isDemo ? 'ภาพนาฬิกาประกอบข้อมูลตัวอย่าง' : 'ภาพนาฬิกาประกอบ ไม่ใช่ภาพนาฬิกาของคุณ'}
      />

      <div className="min-w-0 flex-1">
        <h2
          id="watch-name"
          className={cn(
            'flex flex-wrap items-center gap-x-3 gap-y-2 font-display font-medium tracking-[0.01em] lg:gap-x-4',
            watch.model.length > LONG_MODEL_NAME ? 'text-[26px] sm:text-[32px] lg:text-[40px]' : 'text-[32px] sm:text-[40px] lg:text-[52px]',
            // After the sizes: cn drops a line height that comes before a font size.
            'leading-[1.08]',
          )}
        >
          {brand ? (
            <BrandTag brand={brand} />
          ) : (
            <span className="text-bronze">{watch.brand}</span>
          )}
          <span className="min-w-0 break-words">{watch.model}</span>
        </h2>

        <div className="panel-glass mt-3.5 overflow-hidden rounded-[16px]">
          <h3 className="sr-only">ข้อมูลนาฬิกา</h3>
          <dl className={cn('grid grid-cols-2', ONE_ROW[details.length])}>
            {details.map(({ label, value }, index) => {
              // Below xl: a hairline over every row but the first, and before the second of a pair.
              const firstRow = lead ? index === 0 : index < 2
              const second = lead ? index > 0 && index % 2 === 0 : index % 2 === 1
              return (
                <div
                  key={label}
                  className={cn(
                    'min-w-0 border-black/8 px-4 py-[11px] sm:px-[18px] sm:py-3',
                    index > 0 && 'xl:border-l',
                    lead && index === 0 && 'max-xl:col-span-2',
                    !firstRow && 'max-xl:border-t',
                    second && 'max-xl:border-l',
                  )}
                >
                  <dt className="text-[11px] font-medium tracking-[0.03em] text-muted-foreground">{label}</dt>
                  <dd className="mt-0.5 text-[15px] leading-snug font-semibold break-words tabular-nums">
                    {value ?? (
                      <>
                        <span aria-hidden="true" className="font-normal text-muted-foreground">—</span>
                        <span className="sr-only">ยังไม่มีวันที่</span>
                      </>
                    )}
                  </dd>
                </div>
              )
            })}
          </dl>
          <JobProgress
            className="border-t border-black/8 px-4 pt-3.5 pb-4 sm:px-[18px] sm:pt-4 sm:pb-[18px]"
            job={job}
            busy={busy}
            refreshing={refreshing}
            onRefresh={onRefresh}
          />
        </div>
      </div>
    </section>
  )
}
