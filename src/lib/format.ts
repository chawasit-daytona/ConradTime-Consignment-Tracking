const TIME_ZONE = 'Asia/Bangkok'
const NOT_SPECIFIED = 'ยังไม่ระบุ'

function parseDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/** One formatter for each shape of date, built once: building one costs far more than using it. */
const thaiDate = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('th-TH', { timeZone: TIME_ZONE, ...options })
const SHORT_DATE = thaiDate({ day: 'numeric', month: 'short', year: 'numeric' })
const SHORT_DATE_TIME = thaiDate({ day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const DAY_MONTH = thaiDate({ day: 'numeric', month: 'short' })
const TIME = thaiDate({ hour: '2-digit', minute: '2-digit' })
const LONG_DATE_TIME = thaiDate({ dateStyle: 'long', timeStyle: 'short' })

function formatDate(value: string, formatter: Intl.DateTimeFormat, missing = NOT_SPECIFIED) {
  const date = parseDate(value)
  return date ? formatter.format(date) : missing
}

/** Short Thai date such as "15 ต.ค. 2569", optionally followed by the time. */
export function formatShortDate(value: string, withTime = false) {
  return formatDate(value, withTime ? SHORT_DATE_TIME : SHORT_DATE)
}

/**
 * The short date in two pieces, for a page that sets the day's number apart:
 * "15" and "ต.ค. 2569". Null for a date that cannot be read.
 */
export function shortDateParts(value: string): { day: string; rest: string } | null {
  const date = parseDate(value)
  if (!date) return null
  const parts = SHORT_DATE.formatToParts(date)
  const day = parts.find((part) => part.type === 'day')
  if (!day) return null
  return { day: day.value, rest: parts.filter((part) => part !== day).map((part) => part.value).join('').trim() }
}

/** Day and month only, such as "15 ต.ค.", where the full date is given nearby. */
export function formatDayMonth(value: string) {
  return formatDate(value, DAY_MONTH)
}

/** The time of day alone, such as "13:45", where the day is given nearby. */
export function formatTime(value: string) {
  return formatDate(value, TIME)
}

/** Long Thai date and time used inside evidence documents. */
export function formatLongDateTime(value: string) {
  return formatDate(value, LONG_DATE_TIME, 'ยังไม่ระบุวันเวลา')
}

function parseAmount(value: string | null | undefined) {
  if (value === null || value === undefined || value.trim() === '') return null
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : null
}

/**
 * Decimal string without a currency symbol. A missing amount reads as
 * "not specified" and is never shown as zero.
 */
export function formatAmount(value: string | null | undefined) {
  const amount = parseAmount(value)
  if (amount === null) return NOT_SPECIFIED
  return new Intl.NumberFormat('th-TH', { maximumFractionDigits: 2 }).format(amount)
}

/** Decimal string with currency, e.g. "฿350,000.00". Missing amounts are never zero. */
export function formatCurrency(value: string | null | undefined, currency = 'THB') {
  const amount = parseAmount(value)
  if (amount === null) return NOT_SPECIFIED
  return new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}
