import { describe, expect, it } from 'vitest'
import { buildMime, GmailMailer, MailerError, type MailMessage } from './mailer'

const message: MailMessage = { to: 'owner@example.com', subject: 'K7Q2MX คือรหัส OTP ของคุณ', html: '<p>รหัส K7Q2MX</p>', text: 'รหัส K7Q2MX' }
const FROM = 'Conrad Time <conradtime@daytona-group.com>'

const fromBase64 = (value: string) => new TextDecoder().decode(Uint8Array.from(atob(value), (character) => character.charCodeAt(0)))
const fromBase64Url = (value: string) => fromBase64(value.replace(/-/g, '+').replace(/_/g, '/'))

describe('the email message', () => {
  it('is UTF-8 multipart with the Thai subject encoded and both parts in base64', () => {
    const mime = buildMime(message, FROM, 'b1')
    expect(mime).toContain(`From: ${FROM}\r\nTo: owner@example.com\r\n`)
    const subject = /Subject: =\?UTF-8\?B\?([^?]+)\?=/.exec(mime)![1]!
    expect(fromBase64(subject)).toBe(message.subject)
    const parts = mime.split('--b1').slice(1, 3).map((part) => fromBase64(part.split('\r\n\r\n')[1]!.replace(/\r\n/g, '')))
    expect(parts).toEqual([message.text, message.html])
  })

  it('refuses a header with a line break', () => {
    expect(() => buildMime({ ...message, to: 'owner@example.com\r\nBcc: someone@example.com' }, FROM, 'b1')).toThrow(MailerError)
  })
})

describe('sending through Gmail', () => {
  function setup(tokenAnswer: () => Response) {
    let time = 0
    const calls: { url: string; init: RequestInit }[] = []
    const fetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, init })
      return url.includes('oauth2') ? tokenAnswer() : Response.json({ id: 'sent' })
    }) as unknown as typeof globalThis.fetch
    const mailer = new GmailMailer({ clientId: 'id', clientSecret: 'secret', refreshToken: 'refresh', from: FROM, fetch, now: () => time })
    return { mailer, calls, advance: (ms: number) => { time += ms } }
  }

  it('trades the refresh token for an access token, reuses it, and sends the raw message as the granting account', async () => {
    const { mailer, calls, advance } = setup(() => Response.json({ access_token: 'access-1', expires_in: 3600 }))
    await mailer.send(message)
    advance(10 * 60_000)
    await mailer.send(message)
    expect(calls.map(({ url }) => url)).toEqual([
      'https://oauth2.googleapis.com/token',
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    ])
    const form = new URLSearchParams(calls[0]!.init.body as URLSearchParams)
    expect(Object.fromEntries(form)).toEqual({ grant_type: 'refresh_token', client_id: 'id', client_secret: 'secret', refresh_token: 'refresh' })
    expect((calls[1]!.init.headers as Record<string, string>).Authorization).toBe('Bearer access-1')
    const { raw } = JSON.parse(calls[1]!.init.body as string) as { raw: string }
    expect(raw).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(fromBase64Url(raw)).toContain('To: owner@example.com')
  })

  it('says when the grant no longer works, so staff can authorize again', async () => {
    const { mailer } = setup(() => Response.json({ error: 'invalid_grant' }, { status: 400 }))
    await expect(mailer.send(message)).rejects.toMatchObject({ code: 'TOKEN_REVOKED' })
  })
})
