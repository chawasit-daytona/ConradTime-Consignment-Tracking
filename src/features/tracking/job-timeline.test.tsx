import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { getDemoJobFixture } from '@/data/fixtures'
import { formatShortDate, formatTime } from '@/lib/format'
import type { TrackingJob } from '@/types/tracking'

import { JobTimeline } from './job-timeline'

const render = (job: TrackingJob) =>
  renderToStaticMarkup(<JobTimeline job={job} busy={false} openingId={null} onOpenEvidence={() => {}} />)

/** The text a person reads: tags out, spaces evened. */
const visibleText = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
/** The day blocks, newest first: each runs from its heading to the next day's. */
const days = (html: string) => html.split('<h3').slice(1)
const headingOf = (day: string) => visibleText(day.slice(day.indexOf('>') + 1, day.indexOf('</h3>'))).trim()

describe('the history as a ledger of days', () => {
  const job = getDemoJobFixture('settled')
  const newestFirst = [...job.timeline].reverse()
  const dates = [...new Set(newestFirst.map((event) => formatShortDate(event.occurredAt)))]

  it('has events on more than one day, and days with more than one event, to show', () => {
    expect(dates.length).toBeGreaterThan(1)
    expect(dates.length).toBeLessThan(newestFirst.length)
  })

  it('writes each date once, newest day first', () => {
    expect(days(render(job)).map(headingOf)).toEqual(dates)
  })

  it("puts under a date that day's events, each with its time and its stage", () => {
    const blocks = days(render(job))
    dates.forEach((date, index) => {
      const shown = visibleText(blocks[index]!)
      const thatDay = newestFirst.filter((event) => formatShortDate(event.occurredAt) === date)
      expect(blocks[index]!.match(/<time /g), date).toHaveLength(thatDay.length)
      for (const event of thatDay) {
        expect(shown, date).toContain(`${formatTime(event.occurredAt)} น.`)
        expect(shown, date).toContain(event.label)
      }
    })
  })

  it('gives every event the whole moment it happened, for machines', () => {
    const html = render(job)
    for (const event of job.timeline) expect(html.includes(`dateTime="${event.occurredAt}"`), event.label).toBe(true)
  })

  it('holds a day back on phones only when all its events are', () => {
    const blocks = days(render(job))
    const heldBack = (html: string) => html.includes('max-sm:hidden')
    let seen = 0
    dates.forEach((date, index) => {
      const events = newestFirst.filter((event) => formatShortDate(event.occurredAt) === date).length
      // The day's own row is the <li> that closes just before its heading opens.
      const before = index === 0 ? render(job).split('<h3')[0]! : blocks[index - 1]!
      const dayRow = before.slice(before.lastIndexOf('<li'))
      expect(heldBack(dayRow), date).toBe(seen >= 5)
      seen += events
    })
    expect(seen).toBe(newestFirst.length)
  })
})

describe("the heading's row", () => {
  const job = getDemoJobFixture('listed')
  const head = (html: string) => html.slice(0, html.indexOf('id="history-events"'))
  const withActions = renderToStaticMarkup(
    <JobTimeline job={job} busy={false} openingId={null} onOpenEvidence={() => {}} actions={<button type="button">ถามเรื่องงานนี้</button>} />,
  )

  it('says how many events there are, with or without actions', () => {
    for (const html of [render(job), withActions]) expect(visibleText(head(html))).toContain(`${job.timeline.length} รายการ`)
  })

  it('has nothing but the heading and the number when it is given no actions', () => {
    expect(head(render(job))).not.toContain('<button')
  })

  it('puts the actions it is given after the heading and before the events', () => {
    const at = withActions.indexOf('ถามเรื่องงานนี้')
    expect(at).toBeGreaterThan(withActions.indexOf('</h2>'))
    expect(at).toBeLessThan(withActions.indexOf('id="history-events"'))
  })

  it('renders nothing for actions that are switched off', () => {
    const html = renderToStaticMarkup(<JobTimeline job={job} busy={false} openingId={null} onOpenEvidence={() => {}} actions={false} />)
    expect(html).toBe(render(job))
  })
})
