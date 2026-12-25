import { formatShortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { TrackingJob } from '@/types/tracking'
import { JobProgress } from './job-progress'
import { WatchPhotos } from './watch-photos'

/** Model names longer than this step down a size, so they wrap onto fewer lines. */
const LONG_MODEL_NAME = 20

/**
 * Below xl the details are two to a row, the left column a little wider for the Tracking code.
 * From xl they sit on one row: the Tracking code, then a column for each of the others.
 */
const TWO_COLUMNS = 'grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]'

const ONE_ROW: Record<number, string> = {
  1: 'xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]',
  2: 'xl:grid-cols-[minmax(0,1.25fr)_repeat(2,minmax(0,1fr))]',
  3: 'xl:grid-cols-[minmax(0,1.25fr)_repeat(3,minmax(0,1fr))]',
  4: 'xl:grid-cols-[minmax(0,1.25fr)_repeat(4,minmax(0,1fr))]',
}

const CELL = 'min-w-0 px-4 py-[11px] sm:px-[18px] sm:py-3'
const NAME = 'text-[11px] font-medium tracking-[0.03em] text-muted-foreground'

interface WatchSummaryProps {
  job: TrackingJob
  busy: boolean
  refreshing: boolean
  onRefresh: () => void
}

/**
 * The top of the page, on its white satin: the watch's pictures as a pile of
 * prints, and beside them (under them on phones) its brand, its model, and
 * one glass card. The card's top is a strip of the consignment's fixed
 * details, a small name over each value, the Tracking code first and
 * largest; a detail the job does not have yet, such as a sale date, has no
 * cell. On a narrow card the intake date moves up beside the Tracking code.
 * Under the strip, in the same card, is where the consignment stands.
 */
export function WatchSummary({ job, busy, refreshing, onRefresh }: WatchSummaryProps) {
  const { watch } = job
  const intake = job.timeline.find((event) => event.type === 'INTAKE') ?? job.timeline[0]
  // The sale that stands: one a later event corrected does not count.
  const correctedIds = new Set(job.timeline.flatMap((event) => event.correctsEventIds))
  const sale = job.timeline.find((event) => event.type === 'SOLD' && !correctedIds.has(event.eventId))
  const details = [
    { label: 'Ref.', value: watch.reference, besideCode: false },
    { label: 'หมายเลขประจำเรือน', value: watch.serialMasked, besideCode: false },
    { label: 'วันที่รับฝากขาย', value: intake && formatShortDate(intake.occurredAt), besideCode: true },
    { label: 'วันที่ขายสำเร็จ', value: sale && formatShortDate(sale.occurredAt), besideCode: false },
  ].filter(({ value }) => value)
  // The order below xl, after the Tracking code: the intake date beside the code, then the others as they come.
  const narrow = [...details].sort((a, b) => Number(b.besideCode) - Number(a.besideCode))
  const cells = details.length + 1

  return (
    <section aria-labelledby="watch-name" className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:gap-8 lg:gap-11">
      <WatchPhotos
        className="shrink-0 sm:w-52 lg:w-64"
        images={watch.imageUrls}
        alt={job.isDemo ? 'ภาพนาฬิกาประกอบข้อมูลตัวอย่าง' : 'ภาพนาฬิกาประกอบ ไม่ใช่ภาพนาฬิกาของคุณ'}
      />

      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium tracking-[0.34em] text-bronze uppercase">{watch.brand}</p>
        <h2
          id="watch-name"
          className={cn(
            'mt-0.5 font-display leading-[1.08] font-medium tracking-[0.01em] text-balance break-words',
            watch.model.length > LONG_MODEL_NAME ? 'text-[32px] lg:text-[40px]' : 'text-[40px] lg:text-[52px]',
          )}
        >
          {watch.model}
        </h2>

        <div className="panel-glass mt-3.5 overflow-hidden rounded-[16px]">
          <h3 className="sr-only">ข้อมูลนาฬิกา</h3>
          <dl className={cn('grid', TWO_COLUMNS, ONE_ROW[details.length])}>
            <div className={CELL}>
              <dt className={NAME}>เลข Tracking</dt>
              <dd className="mt-0.5 text-[17px] leading-snug font-bold tracking-[0.04em] break-words tabular-nums">{job.trackingCode}</dd>
            </div>
            {details.map((detail) => {
              // Its place below xl, the Tracking code being 0.
              const place = narrow.indexOf(detail) + 1
              return (
                <div
                  key={detail.label}
                  className={cn(
                    CELL,
                    'border-black/8 xl:border-l',
                    detail.besideCode ? 'max-xl:order-1' : 'max-xl:order-2',
                    // Two to a row until xl: a hairline over every row but the first and between each pair, and one left over takes the row.
                    place >= 2 && 'max-xl:border-t',
                    place % 2 === 1 && 'max-xl:border-l',
                    cells % 2 === 1 && place === cells - 1 && 'max-xl:col-span-2',
                  )}
                >
                  <dt className={NAME}>{detail.label}</dt>
                  <dd className="mt-0.5 text-[15px] leading-snug font-semibold break-words tabular-nums">{detail.value}</dd>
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
