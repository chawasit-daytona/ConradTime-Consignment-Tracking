import { formatLongDateTime } from './format.js'

/** Who the one-time code emails come from. */
export const OTP_EMAIL_SENDER = 'Conrad Time <conradtime@daytona-group.com>'

/**
 * The code comes first in the subject, so a phone's notification shows it at
 * once even when the subject is cut short. Anyone who sees a lock screen sees
 * it too, but it is no use without the tracking code, works once, and lasts
 * minutes.
 */
export const otpEmailSubject = (code: string) => `${code} คือรหัส OTP ของคุณ`

/**
 * Link that opens the site's code dialog with this code filled in. The codes
 * ride after "#", which browsers never send to a server, and the page only
 * fills them in: the customer still presses confirm, so a mail scanner that
 * opens links cannot use the code up.
 */
export const otpLink = (siteUrl: string, trackingCode: string, code: string) =>
  `${siteUrl.replace(/\/?$/, '/')}#otp=${encodeURIComponent(trackingCode)}.${encodeURIComponent(code)}`

/** Reads an otpLink's fragment ("#otp=CT-XXXX-XXXX.CODE"); null for anything else. */
export function readOtpLink(hash: string) {
  let decoded: string
  try {
    decoded = decodeURIComponent(hash)
  } catch {
    return null
  }
  const match = /^#otp=(CT-[A-Z0-9]{4}-[A-Z0-9]{4})\.([A-Z0-9]{6})$/i.exec(decoded)
  return match ? { trackingCode: match[1]!.toUpperCase(), code: match[2]!.toUpperCase() } : null
}

export interface OtpEmailDetails {
  /** The six-character one-time code (letters and digits). */
  code: string
  trackingCode: string
  /** When the code was asked for (ISO 8601). */
  requestedAt: string
  /** Approximate place of the request from its IP, such as "กรุงเทพมหานคร, TH"; null when unknown. */
  location: string | null
  ip: string | null
  /** Browser and system, such as "Chrome บน macOS"; null when unknown. */
  device: string | null
  expiresInMinutes: number
  /** Absolute URL of the gold logo, which sits on the navy band. */
  logoUrl: string
  /** Where the footer sends questions. */
  contactUrl: string
  /**
   * The tracking site, which the button opens with the code filled in; null
   * shows the button without a link (the demo's preview, until it goes live).
   */
  siteUrl: string | null
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!)

/** " จาก กรุงเทพมหานคร, TH (IP 203.0.113.24) ผ่าน Chrome บน macOS", with only what is known. */
function requestedFrom({ location, ip, device }: OtpEmailDetails) {
  const place = location && ip ? `${location} (IP ${ip})` : location ?? (ip ? `IP ${ip}` : null)
  return `${place ? ` จาก ${place}` : ''}${device ? ` ผ่าน ${device}` : ''}`
}

const font = "'Helvetica Neue', Helvetica, Arial, 'Leelawadee UI', Thonburi, Tahoma, sans-serif"
const mono = "'SFMono-Regular', Menlo, Consolas, 'Courier New', monospace"

/**
 * The email that carries a one-time code, laid out after common account
 * protection emails: the brand on a navy band, the job and where the request
 * came from, the code large in a box per character, a button, and whom to
 * tell if it was not you. Email runs no script, so no button can copy; this
 * one opens the site with the code already filled in (otpLink), and Gmail
 * adds its own "Copy code" for such emails. The subject starts with the code
 * and the inbox preview names the job and how long the code lasts, so a
 * phone's notification shows all three. Built from tables with inline styles
 * so Gmail, Outlook and Apple Mail show it the same, and every value is
 * escaped. Sending it (and filling in place, IP and device) is the server's
 * job; the demo only previews it.
 */
export function renderOtpEmail(details: OtpEmailDetails) {
  const trackingCode = escapeHtml(details.trackingCode)
  const when = formatLongDateTime(details.requestedAt)
  const from = requestedFrom(details)
  const minutes = details.expiresInMinutes
  const subject = otpEmailSubject(details.code)
  const preheader = `ติดตามฝากขาย ${details.trackingCode} · ใช้ได้ ${minutes} นาที`
  const link = details.siteUrl ? otpLink(details.siteUrl, details.trackingCode, details.code) : null
  const buttonLabel = 'ใส่รหัสในหน้าเว็บ'
  const buttonStyle = 'display:inline-block;padding:12px 22px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;'

  const boxes = [...details.code]
    .map((character, index) => `${index ? '<td style="width:8px;"></td>' : ''}<td style="width:44px;height:56px;border:1px solid #e4e1dc;border-radius:8px;background:#faf8f5;text-align:center;vertical-align:middle;font-family:${mono};font-size:28px;font-weight:700;color:#0f1c32;">${escapeHtml(character)}</td>`)
    .join('')

  const html = `<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f2f2f1;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f1;">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;font-family:${font};color:#0f1c32;">
<tr><td style="background:#0f1c32;padding:28px 32px;">
<img src="${escapeHtml(details.logoUrl)}" width="168" height="72" alt="Conrad Time" style="display:block;border:0;width:168px;height:auto;">
</td></tr>
<tr><td style="padding:32px 32px 8px;">
<p style="margin:0 0 6px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#846649;">Account protection</p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.4;font-weight:600;">รหัสยืนยันสำหรับติดตามฝากขาย</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.7;">ฝากขายเลข <strong>${trackingCode}</strong>${escapeHtml(from)} เมื่อ ${escapeHtml(when)}</p>
<p style="margin:0 0 12px;font-size:15px;line-height:1.7;">ถ้าเป็นคุณ กรอกรหัสนี้ในหน้าเว็บ รหัสใช้ได้ ${minutes} นาที</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px;"><tr>${boxes}</tr></table>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;"><tr>
<td style="border-radius:8px;background:#0f1c32;">${link ? `<a href="${escapeHtml(link)}" style="${buttonStyle}">${buttonLabel}</a>` : `<span style="${buttonStyle}">${buttonLabel}</span>`}</td>
</tr></table>
<p style="margin:0 0 24px;padding:14px 16px;border-radius:8px;background:#f2f2f1;font-size:14px;line-height:1.7;color:#0f1c32;">ถ้าไม่ใช่คุณ<a href="${escapeHtml(details.contactUrl)}" style="color:#846649;">โปรดแจ้งให้เราทราบ</a> ทาง Conrad Time จะไม่ขอรหัสนี้ทางโทรศัพท์ แชท หรืออีเมล</p>
</td></tr>
<tr><td style="padding:20px 32px 28px;border-top:1px solid #e4e1dc;font-size:12px;line-height:1.7;color:#5b6474;">
อีเมลนี้ส่งอัตโนมัติ ไม่ต้องตอบกลับ มีคำถามติดต่อเราได้ที่ <a href="${escapeHtml(details.contactUrl)}" style="color:#846649;">conradtime.com</a><br>
Conrad Time ในเครือ Daytona Group · ส่งจาก conradtime@daytona-group.com
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`

  const text = [
    subject,
    '',
    `ฝากขายเลข ${details.trackingCode}${from} เมื่อ ${when}`,
    `ถ้าเป็นคุณ กรอกรหัสนี้ในหน้าเว็บ (ใช้ได้ ${minutes} นาที):`,
    '',
    details.code,
    '',
    ...(link ? [`หรือเปิดลิงก์นี้ รหัสจะใส่ไว้ให้: ${link}`, ''] : []),
    `ถ้าไม่ใช่คุณโปรดแจ้งให้เราทราบที่ ${details.contactUrl} ทาง Conrad Time จะไม่ขอรหัสนี้ทางโทรศัพท์ แชท หรืออีเมล`,
    '',
    '--',
    `อีเมลนี้ส่งอัตโนมัติ ไม่ต้องตอบกลับ มีคำถามติดต่อเราได้ที่ ${details.contactUrl}`,
    'Conrad Time ในเครือ Daytona Group · ส่งจาก conradtime@daytona-group.com',
  ].join('\n')

  return { subject, html, text }
}
