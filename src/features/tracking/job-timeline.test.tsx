import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { getDemoJobFixture } from '@/data/fixtures'
import type { TrackingJob } from '@/types/tracking'

import { JobTimeline } from './job-timeline'

const render = (job: TrackingJob) =>
  renderToStaticMarkup(<JobTimeline job={job} busy={false} openingId={null} onOpenEvidence={() => {}} />)

const links = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>/g)].map((match) => match[0])

describe('job timeline listing link', () => {
  it('has no listing link while the ERP sends none', () => {
    expect(links(render(getDemoJobFixture('listed')))).toEqual([])
  })

  it('opens the listing from the latest LISTED step, in a new tab without the opener', () => {
    const job = { ...getDemoJobFixture('selling'), listing: { url: 'https://shop.example.com/watch/1' } }
    const html = render(job)
    const found = links(html)
    expect(found).toHaveLength(1)
    expect(found[0]).toContain('href="https://shop.example.com/watch/1"')
    expect(found[0]).toContain('target="_blank"')
    expect(found[0]).toContain('rel="noopener noreferrer"')
    expect(found[0]).toContain('aria-label="ดูประกาศ: ทำการตลาดเผยแพร่ขึ้นเว็บไซต์ (เปิดหน้าใหม่)"')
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
