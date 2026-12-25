import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { getDemoJobFixture } from '@/data/fixtures'
import { LanguageProvider } from '@/lib/i18n'
import type { TrackingJob } from '@/types/tracking'

import { SaleChangeActions, saleChangeAvailable } from './sale-change-actions'
import { visibleText } from './test-markup'

// The closed form still reads the page's language.
const render = (job: TrackingJob) =>
  renderToStaticMarkup(<LanguageProvider><SaleChangeActions job={job} onSessionExpired={() => {}} /></LanguageProvider>)
const buttons = (html: string) => html.match(/<button[^>]*>.*?<\/button>/g) ?? []
/** The attribute itself: the class names speak of the disabled state too. */
const SWITCHED_OFF = ' disabled=""'

describe('the two requests about the sale', () => {
  it('are offered while the sale can still be changed', () => {
    for (const key of ['listed', 'servicing'] as const) expect(saleChangeAvailable(getDemoJobFixture(key)), key).toBe(true)
  })

  it('are not offered once a buyer has reserved the watch, or after', () => {
    for (const key of ['selling', 'settled', 'paid', 'returned', 'reversed'] as const) {
      const job = getDemoJobFixture(key)
      expect(saleChangeAvailable(job), key).toBe(false)
      expect(render(job), key).toBe('')
    }
  })

  it('are one group of two buttons: a new price, then an outright sale', () => {
    const html = render(getDemoJobFixture('listed'))
    expect(html).toContain('role="group"')
    expect(html).toContain('aria-label="ปรับแผนการขาย"')
    expect(buttons(html).map((button) => visibleText(button).trim())).toEqual(['ปรับราคา', 'ขายขาด'])
    expect(html).not.toContain(SWITCHED_OFF)
  })

  it('keep the price button but switch it off when the job has no asking price to lower', () => {
    // A job whose sale can still be changed, from a sample that has no asking price.
    const job: TrackingJob = { ...getDemoJobFixture('listed'), demoScenario: 'selling' }
    expect(saleChangeAvailable(job)).toBe(true)
    const [price, buyout] = buttons(render(job))
    expect(visibleText(price!).trim()).toBe('ปรับราคา')
    expect(price).toContain(SWITCHED_OFF)
    expect(buyout).not.toContain(SWITCHED_OFF)
  })
})
