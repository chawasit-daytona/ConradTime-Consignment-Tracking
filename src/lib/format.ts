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

/** Day and month only, such as "15 ต.ค.", where the full date is given nearby. */
export function formatDayMonth(value: string) {
  const date = parseDate(value)
  if (!date) return NOT_SPECIFIED
  return new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', timeZone: TIME_ZONE }).format(date)
}

/** The time of day alone, such as "13:45", where the day is given nearby. */
export function formatTime(value: string) {
  const date = parseDate(value)
  if (!date) return NOT_SPECIFIED
  return new Intl.DateTimeFormat('th-TH', { hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE }).format(date)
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
