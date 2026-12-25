import type { ReactNode } from 'react'
import { ArrowUpRight, Link2, LoaderCircle } from 'lucide-react'

import { evidenceIcon, evidenceTitle } from '@/features/evidence/evidence-meta'
import { formatShortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { TrackingAttachment, TrackingEvent, TrackingJob } from '@/types/tracking'
import { Ornament } from './ornament'

interface JobDocumentsProps {
  job: TrackingJob
  busy: boolean
  openingId: string | null
  onOpenEvidence: (attachment: TrackingAttachment, event: TrackingEvent | null, opener: HTMLElement) => void
  className?: string
}

type DocumentEntry =
  | { attachment: TrackingAttachment; event: TrackingEvent | null }
  | { listingUrl: string; event: TrackingEvent }

/**
 * What the documents panel lists, newest first: every file of the job with
 * the event it belongs to (one no event points at comes last), and the
 * listing the ERP sends (only when its domain is one the shop allows), dated
 * by the latest LISTED step that nothing has corrected. A listing whose
 * every LISTED step was corrected is left out.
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

/** What every entry looks like: a tile on phones and tablets, a row in the side column from lg. */
const entry =
  'flex size-full cursor-pointer flex-col justify-between gap-3 rounded-[12px] border border-black/10 bg-white/45 p-3.5 text-left transition-colors outline-none hover:border-gold/40 hover:bg-white/75 focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50 lg:flex-row lg:items-center lg:gap-4 lg:px-4.5 lg:py-3'

/** The inside of an entry: its icon and an arrow (side by side on a tile, at the two ends of a row), with the name and day. */
function EntryContent({ icon, title, date, hint }: { icon: ReactNode; title: string; date?: string; hint?: string }) {
  return (
    <>
      <span className="flex items-center justify-between lg:contents">
        <span aria-hidden="true" className="flex size-[42px] shrink-0 items-center justify-center rounded-full border border-gold/45 text-bronze lg:order-1 lg:size-[46px]">
          {icon}
        </span>
        <ArrowUpRight size={17} strokeWidth={1.5} className="shrink-0 text-bronze lg:order-3" aria-hidden="true" />
      </span>
      <span className="min-w-0 lg:order-2 lg:flex-1">
        <span className="block text-[15px] leading-snug font-medium break-words">{title}</span>
        {date && <span className="mt-0.5 block text-[13px] text-muted-foreground tabular-nums">{date}</span>}
        {hint && <span className="sr-only">{hint}</span>}
      </span>
    </>
  )
}

/**
 * The job's documents and evidence in one place. A file opens in the
 * evidence dialog, after access is checked again; the listing opens in a new
 * tab. A job with nothing to open has no panel: the page gives its place to
 * the history.
 */
export function JobDocuments({ job, busy, openingId, onOpenEvidence, className }: JobDocumentsProps) {
  const documents = documentsOf(job)
  if (documents.length === 0) return null

  return (
    <section aria-labelledby="documents" className={cn('panel-glass flex flex-col px-5 pt-5.5 pb-5 sm:px-7 sm:pt-7 sm:pb-7', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="documents" className="text-[22px] leading-snug font-medium sm:text-2xl">เอกสารและหลักฐาน</h2>
        <p className="text-[13px] text-muted-foreground">{documents.length} รายการ</p>
      </div>
      <Ornament className="mt-3 mb-4 sm:mt-3.5 sm:mb-4.5" />

      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:flex lg:flex-1 lg:flex-col">
        {documents.map((document) => {
          const date = document.event ? formatShortDate(document.event.occurredAt) : undefined
          if ('listingUrl' in document) {
            return (
              <li key="listing" className="min-h-[124px] lg:max-h-[104px] lg:min-h-[78px] lg:flex-1">
                <a href={document.listingUrl} target="_blank" rel="noopener noreferrer" className={entry}>
                  <EntryContent icon={<Link2 size={19} strokeWidth={1.5} />} title="ประกาศขาย" date={date} hint={`: ${document.event.label} (เปิดหน้าใหม่)`} />
                </a>
              </li>
            )
          }
          const { attachment, event } = document
          const Icon = evidenceIcon(attachment)
          return (
            <li key={attachment.attachmentId} className="min-h-[124px] lg:max-h-[104px] lg:min-h-[78px] lg:flex-1">
              <button type="button" className={entry} disabled={busy} onClick={(click) => onOpenEvidence(attachment, event, click.currentTarget)}>
                <EntryContent
                  icon={openingId === attachment.attachmentId ? <LoaderCircle size={19} className="animate-spin" /> : <Icon size={19} strokeWidth={1.5} />}
                  title={evidenceTitle(attachment)}
                  date={date}
                  hint={event ? `: ${event.label}` : undefined}
                />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
