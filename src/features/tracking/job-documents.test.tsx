import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { getDemoJobFixture } from '@/data/fixtures'
import type { TrackingJob } from '@/types/tracking'

import { documentsOf, JobDocuments } from './job-documents'

const render = (job: TrackingJob) =>
  renderToStaticMarkup(<JobDocuments job={job} busy={false} openingId={null} onOpenEvidence={() => {}} />)

const links = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>/g)].map((match) => match[0])

describe('documents panel', () => {
  it('lists every file once, newest event first', () => {
    const job = getDemoJobFixture('settled')
    const entries = documentsOf(job)
    expect(entries).toHaveLength(job.attachments.length)
    const positions = entries.map((entry) => (entry.event ? job.timeline.indexOf(entry.event) : -1))
    expect(positions).toEqual([...positions].sort((a, b) => b - a))
  })

  it('puts a file no event points at last, and still shows it', () => {
    const base = getDemoJobFixture('listed')
    const loose = { ...base.attachments[0]!, attachmentId: 'att_loose', eventId: null, name: 'loose.pdf' }
    const job: TrackingJob = { ...base, attachments: [loose, ...base.attachments] }
    const entries = documentsOf(job)
    expect(entries.at(-1)).toEqual({ attachment: loose, event: null })
    expect((render(job).match(/<button /g) ?? [])).toHaveLength(job.attachments.length)
  })

  it('says so when the job has nothing to open yet', () => {
    const job: TrackingJob = { ...getDemoJobFixture('listed'), attachments: [] }
    const html = render(job)
    expect(html).toContain('ยังไม่มีเอกสารให้เปิดดู')
    expect(html).not.toContain('<button')
  })
})

describe('documents panel listing link', () => {
  it('has no listing link while the ERP sends none', () => {
    expect(links(render(getDemoJobFixture('listed')))).toEqual([])
  })

  it('opens the listing in a new tab without the opener, named after the latest LISTED step', () => {
    const job = { ...getDemoJobFixture('selling'), listing: { url: 'https://shop.example.com/watch/1' } }
    const html = render(job)
    const found = links(html)
    expect(found).toHaveLength(1)
    expect(found[0]).toContain('href="https://shop.example.com/watch/1"')
    expect(found[0]).toContain('target="_blank"')
    expect(found[0]).toContain('rel="noopener noreferrer"')
    expect(html).toContain(': ทำการตลาดเผยแพร่ขึ้นเว็บไซต์ (เปิดหน้าใหม่)')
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
