import { ArrowUpRight, Link2, LoaderCircle } from 'lucide-react'

import { evidenceActionLabel, evidenceIcon } from '@/features/evidence/evidence-meta'
import { cn } from '@/lib/utils'
import type { TrackingAttachment, TrackingEvent, TrackingJob } from '@/types/tracking'

export type DocumentEntry =
  | { attachment: TrackingAttachment; event: TrackingEvent | null }
  | { listingUrl: string; event: TrackingEvent }

/**
 * Everything of the job that opens, newest first: every file with the event
 * it belongs to (one no event points at comes last), and the listing the ERP
 * sends (only when its domain is one the shop allows), under the latest
 * LISTED step that nothing has corrected. A listing whose every LISTED step
 * was corrected is left out.
 */
export function documentsOf(job: TrackingJob): DocumentEntry[] {
  const position = (event: TrackingEvent | null) => (event ? job.timeline.indexOf(event) : -1)
  const entries: DocumentEntry[] = job.attachments.map((attachment) => ({
    attachment,
    event: job.timeline.find((event) => event.attachmentIds.includes(attachment.attachmentId))
      ?? job.timeline.find((event) => event.eventId === attachment.eventId)
      ?? null,
  }))
  if (job.listing) {
    const correctedIds = new Set(job.timeline.flatMap((event) => event.correctsEventIds))
    const listed = job.timeline.filter((event) => event.type === 'LISTED' && !correctedIds.has(event.eventId)).at(-1)
    if (listed) entries.push({ listingUrl: job.listing.url, event: listed })
  }
  return entries.sort((a, b) => position(b.event) - position(a.event))
}

/** What every link looks like: a small pill, a full finger tall on phones. */
const link =
  'inline-flex min-h-10 max-w-full cursor-pointer items-center gap-2 rounded-full border border-gold/45 bg-white/60 py-1.5 ps-3 pe-3.5 text-left text-[13px] leading-snug font-medium text-bronze transition-colors outline-none hover:border-gold/70 hover:bg-white focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50 sm:min-h-9'

interface DocumentLinksProps {
  documents: DocumentEntry[]
  busy: boolean
  openingId: string | null
  onOpenEvidence: (attachment: TrackingAttachment, event: TrackingEvent | null, opener: HTMLElement) => void
  className?: string
}

/**
 * The documents of one step of the history, as a row of links under it. A
 * file opens in the evidence dialog, after access is checked again; the
 * listing opens in a new tab. With nothing to open there is no row.
 */
export function DocumentLinks({ documents, busy, openingId, onOpenEvidence, className }: DocumentLinksProps) {
  if (documents.length === 0) return null

  return (
    <ul className={cn('flex flex-wrap gap-2', className)}>
      {documents.map((document) => {
        if ('listingUrl' in document) {
          return (
            <li key="listing" className="max-w-full">
              <a href={document.listingUrl} target="_blank" rel="noopener noreferrer" className={link}>
                <Link2 size={15} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                ดูประกาศขาย
                <ArrowUpRight size={14} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                <span className="sr-only">(เปิดหน้าใหม่)</span>
              </a>
            </li>
          )
        }
        const { attachment, event } = document
        const opening = openingId === attachment.attachmentId
        const Icon = opening ? LoaderCircle : evidenceIcon(attachment)
        return (
          <li key={attachment.attachmentId} className="max-w-full">
            <button
              type="button"
              className={link}
              aria-haspopup="dialog"
              disabled={busy}
              onClick={(click) => onOpenEvidence(attachment, event, click.currentTarget)}
            >
              <Icon size={15} strokeWidth={1.75} className={cn('shrink-0', opening && 'animate-spin')} aria-hidden="true" />
              {evidenceActionLabel(attachment)}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
