import { describe, expect, it } from 'vitest'

import { formatDayMonth, formatLongDateTime, formatShortDate, formatTime, shortDateParts } from './format'

// 13:45 on 15 October 2026 in Bangkok.
const AFTERNOON = '2026-10-15T06:45:00Z'

describe('dates as the page writes them', () => {
  it('are told in Bangkok time, in the Buddhist year', () => {
    expect(formatShortDate(AFTERNOON)).toBe('15 ต.ค. 2569')
    expect(formatDayMonth(AFTERNOON)).toBe('15 ต.ค.')
    expect(formatTime(AFTERNOON)).toBe('13:45')
    expect(formatShortDate(AFTERNOON, true)).toContain('13:45')
  })

  it('move to the next day once it is past midnight in Bangkok', () => {
    expect(formatShortDate('2026-10-15T17:30:00Z')).toBe('16 ต.ค. 2569')
  })

  it('split the short date into the day and the rest, which together are the date', () => {
    const parts = shortDateParts(AFTERNOON)
    expect(parts).toEqual({ day: '15', rest: 'ต.ค. 2569' })
    expect(`${parts!.day} ${parts!.rest}`).toBe(formatShortDate(AFTERNOON))
  })

  it('say so when a date cannot be read, and give no parts for it', () => {
    for (const format of [formatShortDate, formatDayMonth, formatTime]) expect(format('soon')).toBe('ยังไม่ระบุ')
    expect(formatLongDateTime('soon')).toBe('ยังไม่ระบุวันเวลา')
    expect(shortDateParts('soon')).toBeNull()
  })
})
