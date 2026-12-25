import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { getDemoJobFixture } from '@/data/fixtures'
import type { TrackingJob } from '@/types/tracking'

import { documentsOf } from './job-documents'
import { JobTimeline } from './job-timeline'

// The documents show inside the history, each under the step it belongs to.
const render = (job: TrackingJob) =>
  renderToStaticMarkup(<JobTimeline job={job} busy={false} openingId={null} onOpenEvidence={() => {}} />)

const links = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>/g)].map((match) => match[0])
/** The buttons that open a file: the only ones in the history that open a dialog. */
const fileButtons = (html: string) => html.match(/<button [^>]*aria-haspopup="dialog"/g) ?? []
/** The history's rows, newest first: each runs from its own time to the next row's. */
const rows = (html: string) => html.split('<time').slice(1)

describe('documents of a job', () => {
  it('lists every file once, newest event first', () => {
    const job = getDemoJobFixture('settled')
    const entries = documentsOf(job)
    expect(entries).toHaveLength(job.attachments.length)
    const positions = entries.map((entry) => (entry.event ? job.timeline.indexOf(entry.event) : -1))
    expect(positions).toEqual([...positions].sort((a, b) => b - a))
  })

  it('shows each file under the step it belongs to', () => {
    const job = getDemoJobFixture('settled')
    const html = render(job)
    expect(fileButtons(html)).toHaveLength(job.attachments.length)
    const newestFirst = [...job.timeline].reverse()
    rows(html).forEach((row, index) => {
      expect(fileButtons(row), newestFirst[index]!.label).toHaveLength(newestFirst[index]!.attachmentIds.length)
    })
  })

  it('puts a file no event points at last, after the list, and still shows it', () => {
    const base = getDemoJobFixture('listed')
    const loose = { ...base.attachments[0]!, attachmentId: 'att_loose', eventId: null, name: 'loose.pdf' }
    const job: TrackingJob = { ...base, attachments: [loose, ...base.attachments] }
    expect(documentsOf(job).at(-1)).toEqual({ attachment: loose, event: null })
    const html = render(job)
    expect(fileButtons(html)).toHaveLength(job.attachments.length)
    expect(html.indexOf('เอกสารอื่น')).toBeGreaterThan(html.lastIndexOf('<time'))
  })

  it('shows nothing to open while the job has no documents', () => {
    const job: TrackingJob = { ...getDemoJobFixture('listed'), attachments: [] }
    expect(documentsOf(job)).toEqual([])
    const html = render(job)
    expect(fileButtons(html)).toEqual([])
    expect(html).not.toContain('เอกสารอื่น')
  })

  it('tells phones how many documents are in the older part of the history', () => {
    const job = getDemoJobFixture('settled')
    const hidden = [...job.timeline].reverse().slice(5).reduce((sum, event) => sum + event.attachmentIds.length, 0)
    expect(hidden).toBeGreaterThan(0)
    expect(render(job)).toContain(`· เอกสาร ${hidden}`)
  })
})

describe('listing link in the history', () => {
  it('has no listing link while the ERP sends none', () => {
    expect(links(render(getDemoJobFixture('listed')))).toEqual([])
  })

  it('opens the listing in a new tab without the opener, under the latest LISTED step', () => {
    const job = { ...getDemoJobFixture('selling'), listing: { url: 'https://shop.example.com/watch/1' } }
    const html = render(job)
    const found = links(html)
    expect(found).toHaveLength(1)
    expect(found[0]).toContain('href="https://shop.example.com/watch/1"')
    expect(found[0]).toContain('target="_blank"')
    expect(found[0]).toContain('rel="noopener noreferrer"')
    expect(html).toContain('(เปิดหน้าใหม่)')
    const listedRow = rows(html).find((row) => row.includes('ทำการตลาดเผยแพร่ขึ้นเว็บไซต์'))!
    expect(links(listedRow)).toHaveLength(1)
  })

  it('leaves a corrected listing without the link', () => {
    const base = getDemoJobFixture('listed')
    const listed = base.timeline.find((event) => event.type === 'LISTED')!
    const job: TrackingJob = {
      ...base,
      listing: { url: 'https://shop.example.com/watch/1' },
      timeline: [...base.timeline, {
        eventId: 'evt_unlisted', type: 'UNLISTED', label: 'ถอนการวางจำหน่าย', occurredAt: '2026-10-16T10:00:00+07:00',
        description: 'นำนาฬิกาออกจากการวางจำหน่ายแล้ว', stage: 'LISTING', attachmentIds: [], correctsEventIds: [listed.eventId],
      }],
    }
    expect(links(render(job))).toEqual([])
  })
})
