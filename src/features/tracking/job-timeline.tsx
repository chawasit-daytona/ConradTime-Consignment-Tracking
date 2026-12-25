import { useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { formatShortDate, formatTime, shortDateParts } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { TrackingAttachment, TrackingEvent, TrackingJob } from '@/types/tracking'
import { DocumentLinks, documentsOf } from './job-documents'
import { Ornament } from './ornament'
import { stageLabels, stageNumerals } from './stages'

/** Events phones show before the rest is asked for. */
const EVENTS_ON_PHONES = 5

/** One day of the history: its date as the page writes it, the same in two pieces (null when it cannot be read), and its events with their place in the whole list. */
interface Day {
  date: string
  parts: ReturnType<typeof shortDateParts>
  events: { event: TrackingEvent; index: number }[]
}

/** The events as a ledger keeps them, a block to each day, in the order given. */
function byDay(events: TrackingEvent[]): Day[] {
  const days: Day[] = []
  events.forEach((event, index) => {
    const date = formatShortDate(event.occurredAt)
    const day = days.at(-1)
    if (day?.date === date) day.events.push({ event, index })
    else days.push({ date, parts: shortDateParts(event.occurredAt), events: [{ event, index }] })
  })
  return days
}

interface JobTimelineProps {
  job: TrackingJob
  busy: boolean
  openingId: string | null
  onOpenEvidence: (attachment: TrackingAttachment, event: TrackingEvent | null, opener: HTMLElement) => void
  /** What can be asked about the job, for the end of the heading's row. */
  actions?: ReactNode
}

/**
 * Everything that has happened to the consignment, newest first, kept like a
 * ledger: a block to each day, the date written once, and under it that
 * day's events by the hour. An event is its time, what happened, a short
 * line about it, the documents of that step (its files, and the listing
 * under the step that published it) and, at the end of the row, which of
 * the six main stages it belongs to. From md the date stands to the left of
 * its day, its number large; below that it is a line above the day, and the
 * stage goes under the event. Phones start with the newest few events and a
 * button that opens the rest; the button says how many documents are in the
 * part it opens. Corrected events stay visible and are struck through; the
 * event that corrects them is marked. A file no event points at comes after
 * the list.
 *
 * The heading has the number of events at the far end of its row. Given
 * actions, they take that end from md and the number moves up beside the
 * heading; below md they have a row of their own under it.
 */
export function JobTimeline({ job, busy, openingId, onOpenEvidence, actions }: JobTimelineProps) {
  const [showAll, setShowAll] = useState(false)
  const correctedIds = new Set(job.timeline.flatMap((event) => event.correctsEventIds))
  const events = [...job.timeline].reverse()
  const earlier = events.length - EVENTS_ON_PHONES
  const documents = documentsOf(job)
  const documentsFor = (event: TrackingEvent | null) => documents.filter((document) => document.event === event)
  const loose = documentsFor(null)
  const earlierDocuments = events.slice(EVENTS_ON_PHONES).reduce((sum, event) => sum + documentsFor(event).length, 0)
  /** Held back on phones until the rest is asked for. */
  const later = (index: number) => !showAll && index >= EVENTS_ON_PHONES && 'max-sm:hidden'

  return (
    <section aria-labelledby="history" className="panel-glass px-5 pt-5.5 pb-4 sm:px-8 sm:pt-7">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className={cn('flex w-full flex-wrap items-baseline justify-between gap-x-3.5', actions && 'md:w-auto md:justify-start')}>
          <h2 id="history" className="text-[22px] leading-snug font-medium sm:text-2xl">ประวัติทั้งหมด</h2>
          <p className="text-[13px] text-muted-foreground">
            {events.length} รายการ<span className="max-sm:hidden"> ล่าสุดอยู่ก่อน</span>
          </p>
        </div>
        {actions}
      </div>
      <Ornament className="mt-3 sm:mt-3.5" />

      <ol id="history-events" className="mt-1">
        {byDay(events).map((day) => (
          <li
            key={day.events[0]!.event.eventId}
            className={cn(
              // The first day has the heading's own rule above it.
              'pt-3.5 pb-1 md:grid md:grid-cols-[7rem_minmax(0,1fr)] md:gap-x-5 md:border-t md:border-black/8 md:py-[18px] md:first:border-t-0 lg:grid-cols-[150px_minmax(0,1fr)]',
              // A day goes with its events: all of them are held back when its newest one is.
              later(day.events[0]!.index),
            )}
          >
            <DayHeading day={day} />
            <ol className="flex flex-col gap-3 md:gap-3.5">
              {day.events.map(({ event, index }) => {
                const isCorrection = event.correctsEventIds.length > 0
                const isCorrected = correctedIds.has(event.eventId)
                return (
                  <li
                    key={event.eventId}
                    className={cn(
                      'grid grid-cols-[3.5rem_minmax(0,1fr)] items-baseline gap-x-2.5 md:grid-cols-[4.625rem_minmax(0,1fr)_auto] md:gap-x-[18px]',
                      later(index),
                    )}
                    aria-current={index === 0 ? 'step' : undefined}
                  >
                    <time dateTime={event.occurredAt} className="text-[13px] whitespace-nowrap text-muted-foreground tabular-nums">
                      {formatTime(event.occurredAt)} น.
                    </time>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <h4
                          className={cn(
                            'text-[15px] leading-normal font-semibold',
                            index === 0 && 'text-bronze',
                            isCorrected && 'font-medium text-muted-foreground line-through',
                          )}
                        >
                          {event.label}
                        </h4>
                        {isCorrection && <Badge variant="accent">ปรับปรุงรายการ</Badge>}
                        {isCorrected && <Badge variant="secondary">มีรายการแก้ไข</Badge>}
                      </div>
                      <p className="text-[13px] text-muted-foreground">{event.description}</p>
                      <DocumentLinks
                        className="mt-2 mb-0.5"
                        documents={documentsFor(event)}
                        busy={busy}
                        openingId={openingId}
                        onOpenEvidence={onOpenEvidence}
                      />
                    </div>
                    {/* Under the event until md, where the row has a column for it. */}
                    <p className="col-start-2 mt-[3px] flex items-baseline gap-[7px] text-[13px] whitespace-nowrap text-muted-foreground md:col-start-3 md:row-start-1 md:mt-0">
                      {event.stage && <span aria-hidden="true" className="font-display text-base leading-none font-semibold text-bronze">{stageNumerals[event.stage]}</span>}
                      {event.stage ? stageLabels[event.stage] : 'รายการอื่น'}
                    </p>
                  </li>
                )
              })}
            </ol>
          </li>
        ))}
      </ol>

      {earlier > 0 && (
        <button
          type="button"
          className="mt-1.5 mb-1 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-gold/50 bg-white/40 px-4 py-2 text-[15px] font-semibold text-bronze outline-none hover:bg-white/70 focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:hidden"
          aria-expanded={showAll}
          aria-controls="history-events"
          onClick={() => setShowAll(!showAll)}
        >
          {showAll ? 'ย่อประวัติ' : `ดูประวัติอีก ${earlier} รายการ${earlierDocuments > 0 ? ` · เอกสาร ${earlierDocuments}` : ''}`}
          <ChevronDown size={16} className={cn('shrink-0 transition-transform', showAll && 'rotate-180')} aria-hidden="true" />
        </button>
      )}

      {loose.length > 0 && (
        <div className="border-t border-black/8 pt-3.5 pb-1.5">
          <h3 className="font-sans text-[13px] font-normal text-muted-foreground">เอกสารอื่น</h3>
          <DocumentLinks className="mt-2" documents={loose} busy={busy} openingId={openingId} onOpenEvidence={onOpenEvidence} />
        </div>
      )}
    </section>
  )
}

/**
 * The date over a day's events. Until md it is one small line with a rule
 * running on from it; from md the day's number stands large, with the month
 * and year small beside it. A date that could not be read has no number to
 * set large, and stays small.
 */
function DayHeading({ day: { date, parts } }: { day: Day }) {
  return (
    <h3 className="mb-2.5 flex items-baseline gap-x-1 font-sans text-[13px] leading-normal font-semibold whitespace-nowrap md:mb-0 md:gap-x-2 md:font-normal">
      <span className={cn('tabular-nums', parts && 'md:font-display md:text-[40px] md:leading-[0.9] md:font-medium md:lining-nums')}>{parts?.day ?? date}</span>
      {parts && (
        <>
          {' '}
          <span className="tabular-nums md:text-xs md:text-muted-foreground">{parts.rest}</span>
        </>
      )}
      <span aria-hidden="true" className="ml-1.5 h-px flex-1 self-center bg-black/8 md:hidden" />
    </h3>
  )
}
