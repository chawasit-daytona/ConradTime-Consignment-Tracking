import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { toTrackingJob } from '@/data/http-tracking-adapter'
import type { TrackingProjection } from '@/types/tracking'

import { JobDocuments } from './job-documents'
import { JobTimeline } from './job-timeline'
import { ProgressPanel } from './progress-panel'
import { WatchSummary } from './watch-summary'

// The ERP's own answers (fixtures/erp, written by the ERP's tests), shown as
// a real job: no demo wording, no sample files.
const answers = import.meta.glob<{ projection: TrackingProjection }>('../../../fixtures/erp/*.json', { eager: true, import: 'default' })
const jobs = Object.entries(answers).map(([file, answer]) => [file.replace(/^.*\/|\.json$/g, ''), toTrackingJob(answer.projection)] as const)

/** The text a person reads: tags out, entities back. */
const visibleText = (html: string) =>
  html.replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')

describe('the tracking page parts with what the ERP sends', () => {
  it('has all seven scenarios to show', () => {
    expect(jobs.map(([name]) => name).sort()).toEqual(['listed', 'paid', 'returned', 'reversed', 'selling', 'servicing', 'settled'])
  })

  it.each(jobs)('%s: the watch, progress, history and documents show without demo wording', (_name, job) => {
    const watch = renderToStaticMarkup(<WatchSummary job={job} />)
    const progress = renderToStaticMarkup(<ProgressPanel job={job} busy={false} refreshing={false} onRefresh={() => {}} />)
    const history = renderToStaticMarkup(<JobTimeline job={job} />)
    const documents = renderToStaticMarkup(<JobDocuments job={job} busy={false} openingId={null} onOpenEvidence={() => {}} />)
    const shown = visibleText(watch + progress + history + documents)

    expect(shown).toContain(job.trackingCode)
    expect(shown).toContain(job.watch.reference)
    expect(shown).toContain(job.watch.serialMasked)
    expect(shown).toContain(job.statusLabel)
    for (const event of job.timeline) expect(shown, event.type).toContain(event.label)
    expect(shown).not.toContain('ตัวอย่าง')
    expect(shown).not.toMatch(/undefined|null|NaN|\[object Object\]/)
  })
})
