import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { formatShortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { TrackingJob } from '@/types/tracking'
import { Ornament } from './ornament'
import { stageLabels, stageNumerals } from './stages'

/** Events phones show before the rest is asked for. */
const EVENTS_ON_PHONES = 5

/**
 * Everything that has happened to the consignment, newest first, one event to
 * a row: when, what and (to the right) which of the six main stages it
 * belongs to. Phones put the day and the stage on a line above the event,
 * and start with the newest few and a button that opens the rest, so a long
 * history does not bury the documents after it.
 * Corrected events stay visible and are struck through; the event that
 * corrects them is marked. Files and the listing open from the documents
 * panel, not from here.
 */
export function JobTimeline({ job, className }: { job: TrackingJob; className?: string }) {
  const [showAll, setShowAll] = useState(false)
  const correctedIds = new Set(job.timeline.flatMap((event) => event.correctsEventIds))
  const events = [...job.timeline].reverse()
  const earlier = events.length - EVENTS_ON_PHONES

  return (
    <section aria-labelledby="history" className={cn('panel-glass px-5 pt-5.5 pb-4 sm:px-8 sm:pt-7', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="history" className="text-[22px] leading-snug font-medium sm:text-2xl">ประวัติทั้งหมด</h2>
        <p className="text-[13px] text-muted-foreground">
          {events.length} รายการ<span className="max-sm:hidden"> ล่าสุดอยู่ก่อน</span>
        </p>
      </div>
      <Ornament className="mt-3 sm:mt-3.5" />

      <ol id="history-events" className="mt-1">
        {events.map((event, index) => {
          const isCorrection = event.correctsEventIds.length > 0
          const isCorrected = correctedIds.has(event.eventId)
          return (
            <li
              key={event.eventId}
              className={cn(
                'border-t border-black/8 py-3.5 first:border-t-0 sm:grid sm:grid-cols-[9.5rem_minmax(0,1fr)_auto] sm:items-baseline sm:gap-x-5',
                !showAll && index >= EVENTS_ON_PHONES && 'max-sm:hidden',
              )}
              aria-current={index === 0 ? 'step' : undefined}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 sm:contents">
                <time dateTime={event.occurredAt} className="text-[13px] text-muted-foreground tabular-nums sm:order-1">
                  {formatShortDate(event.occurredAt, true)} น.
                </time>
                <p className="flex items-baseline gap-2 text-[13px] text-muted-foreground sm:order-3">
                  {event.stage && <span aria-hidden="true" className="font-display text-base leading-none text-bronze">{stageNumerals[event.stage]}</span>}
                  {event.stage ? stageLabels[event.stage] : 'รายการอื่น'}
                </p>
              </div>
              <div className="mt-0.5 min-w-0 sm:order-2 sm:mt-0">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h3
                    className={cn(
                      'font-sans text-[15px] leading-normal font-semibold',
                      index === 0 && 'text-bronze',
                      isCorrected && 'font-medium text-muted-foreground line-through',
                    )}
                  >
                    {event.label}
                  </h3>
                  {isCorrection && <Badge variant="accent">ปรับปรุงรายการ</Badge>}
                  {isCorrected && <Badge variant="secondary">มีรายการแก้ไข</Badge>}
                </div>
                <p className="text-[13px] text-muted-foreground">{event.description}</p>
              </div>
            </li>
          )
        })}
      </ol>

      {earlier > 0 && (
        <button
          type="button"
          className="mt-1.5 mb-1 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-gold/50 bg-white/40 text-[15px] font-semibold text-bronze outline-none hover:bg-white/70 focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:hidden"
          aria-expanded={showAll}
          aria-controls="history-events"
          onClick={() => setShowAll(!showAll)}
        >
          {showAll ? 'ย่อประวัติ' : `ดูประวัติอีก ${earlier} รายการ`}
          <ChevronDown size={16} className={cn('transition-transform', showAll && 'rotate-180')} aria-hidden="true" />
        </button>
      )}
    </section>
  )
}
