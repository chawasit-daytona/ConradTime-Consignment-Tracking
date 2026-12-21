export interface MailMessage {
  to: string
  subject: string
  html: string
  text: string
}

export interface Mailer {
  send(message: MailMessage): Promise<void>
}

export class MailerError extends Error {
  /** TOKEN_REVOKED: conradtime@ must authorize again (password changed, account suspended or the grant withdrawn). */
  readonly code: 'TOKEN_REVOKED' | 'SEND_FAILED'

  constructor(code: 'TOKEN_REVOKED' | 'SEND_FAILED', message: string) {
    super(message)
    this.name = 'MailerError'
    this.code = code
  }
}

export interface GmailMailerOptions {
  clientId: string
  clientSecret: string
  /** Granted once by the sending account (scope gmail.send); it can send only as that account. */
  refreshToken: string
  /** The From header, such as "Conrad Time <conradtime@daytona-group.com>". */
  from: string
  fetch?: typeof fetch
  now?: () => number
}

const utf8Base64 = (value: string) => {
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

/** Base64 wrapped at 76 characters, as MIME bodies are. */
const wrap = (value: string) => value.replace(/.{1,76}/g, '$&\r\n')

/** No header may carry a line break, so a crafted address or subject cannot add headers. */
const headerValue = (value: string) => {
  if (/[\r\n]/.test(value)) throw new MailerError('SEND_FAILED', 'Header value contains a line break')
  return value
}

/** A UTF-8 multipart/alternative message (plain text first, then HTML), with the subject encoded for Thai. */
export function buildMime(message: MailMessage, from: string, boundary: string) {
  return [
    `From: ${headerValue(from)}`,
    `To: ${headerValue(message.to)}`,
    `Subject: =?UTF-8?B?${utf8Base64(headerValue(message.subject))}?=`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrap(utf8Base64(message.text)),
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrap(utf8Base64(message.html)),
    `--${boundary}--`,
    '',
  ].join('\r\n')
}

const base64Url = (value: string) => utf8Base64(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/**
 * Sends through the Gmail API as the account that granted the refresh token
 * (conradtime@), trading the token for an access token when the last one is
 * near its end. Nothing here logs the message, which carries the code.
 */
export class GmailMailer implements Mailer {
  private readonly options: GmailMailerOptions
  private readonly fetch: typeof fetch
  private readonly now: () => number
  private accessToken: { value: string; expiresAt: number } | null = null

  constructor(options: GmailMailerOptions) {
    this.options = options
    this.fetch = options.fetch ?? fetch
    this.now = options.now ?? Date.now
  }

  private async token() {
    if (this.accessToken && this.accessToken.expiresAt - 60_000 > this.now()) return this.accessToken.value
    const response = await this.fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: this.options.clientId,
        client_secret: this.options.clientSecret,
        refresh_token: this.options.refreshToken,
      }),
    })
    const body = (await response.json().catch(() => ({}))) as { access_token?: unknown; expires_in?: unknown; error?: unknown }
    if (!response.ok || typeof body.access_token !== 'string') {
      this.accessToken = null
      if (body.error === 'invalid_grant') throw new MailerError('TOKEN_REVOKED', 'Gmail refresh token no longer works')
      throw new MailerError('SEND_FAILED', `Gmail token request failed with HTTP ${response.status}`)
    }
    const seconds = typeof body.expires_in === 'number' ? body.expires_in : 3600
    this.accessToken = { value: body.access_token, expiresAt: this.now() + seconds * 1000 }
    return body.access_token
  }

  async send(message: MailMessage) {
    const raw = base64Url(buildMime(message, this.options.from, `ct-${crypto.randomUUID()}`))
    const response = await this.fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${await this.token()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw }),
    })
    if (response.status === 401) this.accessToken = null
    if (!response.ok) throw new MailerError('SEND_FAILED', `Gmail send failed with HTTP ${response.status}`)
  }
}

/** Keeps messages instead of sending them: for tests and the local dev server. */
export class FakeMailer implements Mailer {
  readonly sent: MailMessage[] = []

  async send(message: MailMessage) {
    this.sent.push(message)
  }
}
