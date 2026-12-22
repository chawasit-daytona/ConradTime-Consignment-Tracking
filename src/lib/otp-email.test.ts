import { describe, expect, it } from 'vitest';
import { otpLink, readOtpLink, renderOtpEmail, type OtpEmailDetails } from './otp-email';

const details: OtpEmailDetails = {
  code: 'K7Q2MX',
  trackingCode: 'CT-DEMA-2345',
  requestedAt: '2026-10-28T10:00:00+07:00',
  location: 'กรุงเทพมหานคร, TH',
  ip: '203.0.113.24',
  device: 'Chrome บน macOS',
  expiresInMinutes: 5,
  logoUrl: 'https://example.com/logo.png',
  contactUrl: 'https://conradtime.com/',
  siteUrl: 'https://track.example.com',
};

describe('one-time code email', () => {
  it('shows the job and the request, the code in a box per character, and a button that fills it in on the site', () => {
    const { html, text } = renderOtpEmail(details);
    expect(html).toContain('ฝากขายเลข <strong>CT-DEMA-2345</strong> จาก กรุงเทพมหานคร, TH (IP 203.0.113.24) ผ่าน Chrome บน macOS เมื่อ');
    for (const character of details.code) expect(html).toContain(`>${character}</td>`);
    // Email runs no script, so the button is a link that opens the site with the code filled in.
    expect(html).toMatch(/<a href="https:\/\/track\.example\.com\/#otp=CT-DEMA-2345\.K7Q2MX"[^>]*>ใส่รหัสในหน้าเว็บ<\/a>/);
    expect(html).toContain(`ถ้าไม่ใช่คุณ<a href="${details.contactUrl}"`);
    expect(text.split('\n')).toContain('K7Q2MX');
    expect(text).toContain('https://track.example.com/#otp=CT-DEMA-2345.K7Q2MX');
  });

  it('shows the button without a link when there is no site to open yet', () => {
    const { html, text } = renderOtpEmail({ ...details, siteUrl: null });
    expect(html).toContain('>ใส่รหัสในหน้าเว็บ</span>');
    expect(html).not.toContain('#otp=');
    expect(text).not.toContain('#otp=');
    expect(text.split('\n')).toContain('K7Q2MX');
  });

  it('starts the subject with the code, and names the job and its expiry in the inbox preview', () => {
    const { subject, html } = renderOtpEmail(details);
    expect(subject).toBe('K7Q2MX คือรหัส OTP ของคุณ');
    const preheader = html.match(/<div style="display:none[^>]*>([^<]*)<\/div>/)?.[1];
    expect(preheader).toBe('ติดตามฝากขาย CT-DEMA-2345 · ใช้ได้ 5 นาที');
    expect(html).toContain('รหัสใช้ได้ 5 นาที');
    expect(renderOtpEmail(details).text).toContain('ใช้ได้ 5 นาที');
  });

  it('reads back its own link, in any case, and nothing else', () => {
    const link = otpLink('https://track.example.com/', 'CT-DEMA-2345', 'K7Q2MX');
    expect(link).toBe('https://track.example.com/#otp=CT-DEMA-2345.K7Q2MX');
    expect(readOtpLink(new URL(link).hash)).toEqual({ trackingCode: 'CT-DEMA-2345', code: 'K7Q2MX' });
    expect(readOtpLink('#otp=ct-dema-2345.k7q2mx')).toEqual({ trackingCode: 'CT-DEMA-2345', code: 'K7Q2MX' });
    expect(readOtpLink('#how-it-works')).toBeNull();
    expect(readOtpLink('#otp=CT-DEMA-2345.K7Q2')).toBeNull();
    expect(readOtpLink('#otp=%E0%A4%A')).toBeNull();
  });

  it('leaves out what is not known about the request', () => {
    const { html } = renderOtpEmail({ ...details, location: null, ip: '198.51.100.7', device: null });
    expect(html).toContain('<strong>CT-DEMA-2345</strong> จาก IP 198.51.100.7 เมื่อ');
    const bare = renderOtpEmail({ ...details, location: null, ip: null, device: null });
    expect(bare.html).toContain('<strong>CT-DEMA-2345</strong> เมื่อ');
  });

  it('escapes every value it is given', () => {
    const { html } = renderOtpEmail({ ...details, device: '<script>alert(1)</script>', logoUrl: 'https://example.com/"><img src=x>' });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('"><img src=x>');
  });
});
