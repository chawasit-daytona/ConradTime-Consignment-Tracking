const TIME_ZONE = 'Asia/Bangkok'
const NOT_SPECIFIED = 'ยังไม่ระบุ'

function parseDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/** Short Thai date such as "15 ต.ค. 2569", optionally followed by the time. */
export function formatShortDate(value: string, withTime = false) {
  const date = parseDate(value)
  if (!date) return NOT_SPECIFIED
  return new Intl.DateTimeFormat('th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: TIME_ZONE,
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date)
}

/** Date and time for two short lines on narrow screens, such as "28 ต.ค. 69" and "10:00". */
export function formatStackedDate(value: string) {
  const date = parseDate(value)
  if (!date) return { date: NOT_SPECIFIED, time: '' }
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('th-TH', { timeZone: TIME_ZONE, ...options }).format(date)
  return {
    date: format({ day: 'numeric', month: 'short', year: '2-digit' }),
    time: format({ hour: '2-digit', minute: '2-digit' }),
  }
}

/** Thai date joined by dashes, such as "10-ต.ค.-2569". */
export function formatDashedDate(value: string) {
  const date = parseDate(value)
  if (!date) return NOT_SPECIFIED
  return new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TIME_ZONE })
    .formatToParts(date)
    .filter((part) => part.type !== 'literal')
    .map((part) => part.value)
    .join('-')
}

/** Long Thai date and time used inside evidence documents. */
export function formatLongDateTime(value: string) {
  const date = parseDate(value)
  if (!date) return 'ยังไม่ระบุวันเวลา'
  return new Intl.DateTimeFormat('th-TH', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: TIME_ZONE,
  }).format(date)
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
