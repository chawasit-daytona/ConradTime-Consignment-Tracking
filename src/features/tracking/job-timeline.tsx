import {
  ArrowUpRight,
  Banknote,
  Camera,
  Check,
  ExternalLink,
  FileText,
  Handshake,
  LoaderCircle,
  PackageCheck,
  ShieldCheck,
  Tag,
  Undo2,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { evidenceActionLabel } from '@/features/evidence/evidence-meta'
import { formatShortDate, formatStackedDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { TrackingAttachment, TrackingEvent, TrackingJob } from '@/types/tracking'

function eventIcon(event: TrackingEvent): LucideIcon {
  const { type } = event
  if (type.includes('REVER') || type.includes('RETURN') || event.correctsEventIds.length > 0) return Undo2
  if (type.includes('INSPECT')) return ShieldCheck
  if (type.includes('CONTRACT')) return FileText
  if (type.includes('SERVICE') || type.includes('REPAIR')) return Wrench
  if (type.includes('PRESALE')) return Camera
  if (type.includes('LIST')) return Tag
  if (type.includes('RESERVE')) return Handshake
  if (type.includes('PAID') || type.includes('SETTLE')) return Banknote
  if (type.includes('SOLD')) return Check
  return PackageCheck
}

interface JobTimelineProps {
  job: TrackingJob
  busy: boolean
  openingId: string | null
  onOpenEvidence: (attachment: TrackingAttachment, event: TrackingEvent, opener: HTMLElement) => void
}

/**
 * Consignment history as a vertical timeline, newest first, adapted from
 * blocks.so `onboarding-06` (Onboarding Timeline, MIT). Corrected events stay
 * visible and are struck through; the event that corrects them is marked. The
 * card has no header of its own, since the page heading already names it.
 * Evidence buttons are all one width, icon and words at the start and the
 * arrow at the end, so they line up as a column.
 *
 * On phones it reads like a parcel tracker: date and time on the left, a thin
 * line of dots, then the step; the newest has a gold dot and dark text, the
 * rest are grey, and evidence sits under the step. From sm each step has its
 * icon on the line and its date at the right, its evidence in a column of the
 * buttons' width under the date, and the description keeps room for a button
 * (two lines until lg, where descriptions may wrap), with both centred on that
 * band, so a step with evidence is no taller than one without and its text
 * sits level with the button.
 *
 * The listing the ERP sends (only when its domain is one the shop allows)
 * opens from the latest LISTED step that nothing has corrected, as a link
 * button in the evidence column.
 */
export function JobTimeline({ job, busy, openingId, onOpenEvidence }: JobTimelineProps) {
  const correctedIds = new Set(job.timeline.flatMap((event) => event.correctsEventIds))
  const attachmentsFor = (event: TrackingEvent) => event.attachmentIds
    .map((id) => job.attachments.find((attachment) => attachment.attachmentId === id))
    .filter((attachment): attachment is TrackingAttachment => attachment !== undefined)
  // The newest event is the current one and comes first; the oldest closes the line.
  const events = [...job.timeline].reverse()
  const oldestId = job.timeline[0]?.eventId
  const listingId = job.listing
    ? [...job.timeline].reverse().find((event) => event.type === 'LISTED' && !correctedIds.has(event.eventId))?.eventId
    : undefined

  return (
    <Card>
      <h2 className="sr-only">เส้นทางการฝากขาย</h2>

      <CardContent>
        <ol className="space-y-6 sm:space-y-8">
          {events.map((event, index) => {
            const isCurrent = index === 0
            const isOldest = event.eventId === oldestId
            const isCorrection = event.correctsEventIds.length > 0
            const isCorrected = correctedIds.has(event.eventId)
            const Icon = eventIcon(event)
            const attachments = attachmentsFor(event)
            const listingUrl = event.eventId === listingId ? job.listing?.url : undefined
            const stacked = formatStackedDate(event.occurredAt)

            return (
              <li key={event.eventId} className="relative flex gap-x-3 sm:gap-x-4" aria-current={isCurrent ? 'step' : undefined}>
                {/* Phones: the line runs from this dot to the next, past the date column (w-16) and gap (12px). */}
                {!isOldest && (
                  <div aria-hidden="true" className="absolute top-[11px] -bottom-[35px] left-[76px] flex w-2.5 justify-center sm:hidden">
                    <span className="w-px bg-border" />
                  </div>
                )}
                <div aria-hidden="true" className={cn('absolute top-0 left-0 flex w-9 justify-center max-sm:hidden', isOldest ? 'h-9' : '-bottom-8')}>
                  <span className="w-px bg-border" />
                </div>

                <time
                  dateTime={event.occurredAt}
                  className={cn('w-16 shrink-0 pt-1 text-right text-xs leading-4 tabular-nums sm:hidden', isCurrent ? 'text-foreground' : 'text-muted-foreground')}
                >
                  <span className="block">{stacked.date}</span>
                  {stacked.time && <span className="block">{stacked.time} น.</span>}
                </time>
                <span aria-hidden="true" className="flex w-2.5 shrink-0 justify-center pt-1.5 sm:hidden">
                  <span className={cn('relative size-2.5 rounded-full', isCurrent ? 'bg-gold ring-4 ring-gold/20' : 'bg-muted-foreground/35')} />
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'relative flex size-9 flex-none items-center justify-center rounded-full border bg-background text-muted-foreground ring-4 ring-card max-sm:hidden',
                    isCurrent && 'border-primary bg-primary text-gold-light',
                    isCorrection && 'border-bronze/30 bg-accent text-accent-foreground',
                  )}
                >
                  <Icon className="size-4" strokeWidth={1.8} />
                </span>

                <div className="grid min-w-0 flex-1 max-sm:grid-cols-1 sm:grid-cols-[minmax(0,1fr)_12rem] sm:gap-x-6 sm:pt-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h3
                      className={cn(
                        'font-medium text-foreground',
                        !isCurrent && 'max-sm:text-muted-foreground',
                        isCorrected && 'text-muted-foreground line-through',
                      )}
                    >
                      {event.label}
                    </h3>
                    {isCorrection && <Badge variant="accent">ปรับปรุงรายการ</Badge>}
                    {isCorrected && <Badge variant="secondary">มีรายการแก้ไข</Badge>}
                  </div>
                  <time
                    dateTime={event.occurredAt}
                    className="text-xs text-muted-foreground tabular-nums max-sm:hidden sm:col-start-2 sm:row-start-1 sm:self-center sm:text-right"
                  >
                    {formatShortDate(event.occurredAt, true)} น.
                  </time>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground sm:col-start-1 sm:flex sm:min-h-12 sm:items-center lg:min-h-9">{event.description}</p>

                  {(attachments.length > 0 || listingUrl) && (
                    <div className="mt-3 flex flex-wrap gap-2 sm:col-start-2 sm:row-start-2 sm:mt-1 sm:justify-end sm:self-center">
                      {attachments.map((attachment) => {
                        const label = evidenceActionLabel(attachment)
                        return (
                          <Button
                            key={attachment.attachmentId}
                            variant="outline"
                            size="sm"
                            className="w-48 justify-start max-sm:max-w-full"
                            disabled={busy}
                            aria-label={`${label}: ${event.label}`}
                            onClick={(click) => onOpenEvidence(attachment, event, click.currentTarget)}
                          >
                            {openingId === attachment.attachmentId
                              ? <LoaderCircle className="animate-spin" aria-hidden="true" />
                              : <FileText aria-hidden="true" />}
                            <span className="max-sm:min-w-0 max-sm:truncate">{label}</span>
                            <ArrowUpRight className="ms-auto size-3.5" aria-hidden="true" />
                          </Button>
                        )
                      })}
                      {listingUrl && (
                        <Button asChild variant="outline" size="sm" className="w-48 justify-start max-sm:max-w-full">
                          <a href={listingUrl} target="_blank" rel="noopener noreferrer" aria-label={`ดูประกาศ: ${event.label} (เปิดหน้าใหม่)`}>
                            <ExternalLink aria-hidden="true" />
                            <span className="max-sm:min-w-0 max-sm:truncate">ดูประกาศ</span>
                            <ArrowUpRight className="ms-auto size-3.5" aria-hidden="true" />
                          </a>
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </CardContent>
    </Card>
  )
}
