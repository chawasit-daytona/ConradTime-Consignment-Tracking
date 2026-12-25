import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { toTrackingJob } from '@/data/http-tracking-adapter'
import type { TrackingProjection } from '@/types/tracking'

import { JobTimeline } from './job-timeline'
import { TrackingBreadcrumb } from './tracking-breadcrumb'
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
    // The breadcrumb ends in the Tracking code; the watch's card holds its details and, under them, the progress.
    const crumbs = renderToStaticMarkup(<MemoryRouter><TrackingBreadcrumb trackingCode={job.trackingCode} /></MemoryRouter>)
    const watch = renderToStaticMarkup(<WatchSummary job={job} busy={false} refreshing={false} onRefresh={() => {}} />)
    // The history carries each step's documents.
    const history = renderToStaticMarkup(<JobTimeline job={job} busy={false} openingId={null} onOpenEvidence={() => {}} />)
    const shown = visibleText(crumbs + watch + history)

    expect(shown).toContain(job.trackingCode)
    expect(shown).toContain(job.watch.reference)
    expect(shown).toContain(job.watch.serialMasked)
    expect(shown).toContain(job.statusLabel)
    for (const event of job.timeline) expect(shown, event.type).toContain(event.label)
    expect(shown).not.toContain('ตัวอย่าง')
    expect(shown).not.toMatch(/undefined|null|NaN|\[object Object\]/)
  })
})

describe('the watch at the top of the page', () => {
  const [, job] = jobs.find(([name]) => name === 'settled')!
  const render = (watch: Partial<typeof job.watch>) =>
    renderToStaticMarkup(<WatchSummary job={{ ...job, watch: { ...job.watch, ...watch } }} busy={false} refreshing={false} onRefresh={() => {}} />)

  it("shows the brand as its logo when the shop supplied one, named for screen readers", () => {
    const html = render({ brand: 'ROLEX' })
    expect(html).toContain('src="/brands/rolex.png"')
    expect(html).toContain('alt="Rolex"')
  })

  it('shows a brand with no logo by name, beside the model', () => {
    const html = render({ brand: 'Seiko', model: 'Presage' })
    expect(html).not.toContain('/brands/')
    expect(visibleText(html)).toContain('Seiko Presage')
  })

  it('keeps the Tracking code out of the card and the event notes out of the progress', () => {
    const shown = visibleText(render({}))
    expect(shown).not.toContain(job.trackingCode)
    expect(job.statusReason).toBeNull()
    expect(shown).not.toContain(job.timeline.at(-1)!.description)
  })

  const details = (html: string) =>
    [...html.matchAll(/<dt[^>]*>([^<]+)<\/dt><dd[^>]*>(.*?)<\/dd>/g)].map((match) => [match[1], visibleText(match[2]!).trim()])

  it('puts the dates before the reference and the serial', () => {
    expect(details(render({})).map(([name]) => name)).toEqual(['วันที่รับฝากขาย', 'วันที่ขายสำเร็จ', 'Ref.', 'หมายเลขประจำเรือน'])
  })

  it('keeps the sale date in its place before the watch is sold, with no date in it', () => {
    const [, unsold] = jobs.find(([name]) => name === 'listed')!
    const html = renderToStaticMarkup(<WatchSummary job={unsold} busy={false} refreshing={false} onRefresh={() => {}} />)
    const shown = details(html)
    expect(shown.map(([name]) => name)).toEqual(['วันที่รับฝากขาย', 'วันที่ขายสำเร็จ', 'Ref.', 'หมายเลขประจำเรือน'])
    expect(shown[1]![1]).toBe('— ยังไม่มีวันที่')
    expect(details(render({}))[1]![1]).toMatch(/\d/)
  })
})
