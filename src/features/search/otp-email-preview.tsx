import { useMemo } from 'react'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { defineCopy, useCopy } from '@/lib/i18n'
import { CONRAD_TIME_URL } from '@/lib/links'
import { OTP_EMAIL_SENDER, renderOtpEmail } from '@/lib/otp-email'

const copy = defineCopy({
  th: {
    title: 'ตัวอย่างอีเมลที่ลูกค้าได้รับ',
    from: 'จาก',
    subject: 'หัวเรื่อง',
    note: 'เว็บตัวอย่างไม่ได้ส่งอีเมลจริง เมือง IP และอุปกรณ์เป็นข้อมูลสมมติ และปุ่มยังไม่ลิงก์ไปหน้าเว็บ',
    frame: 'ตัวอย่างอีเมลรหัส OTP',
  },
  en: {
    title: 'The email the customer gets',
    from: 'From',
    subject: 'Subject',
    note: "This demo sends no email; place, IP and device are made up, and the button doesn't link yet.",
    frame: 'Sample one-time code email',
  },
})

interface OtpEmailPreviewProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  code: string
  trackingCode: string
}

/**
 * Demo only: the one-time code email as the customer would receive it, with
 * this round's code and made-up request details, shown in a sandboxed frame
 * so the email's own styles stay apart from the page's. Its button is not
 * linked to the site yet; its other links open in a new tab, as in a mail app.
 */
export function OtpEmailPreview({ open, onOpenChange, code, trackingCode }: OtpEmailPreviewProps) {
  const t = useCopy(copy)
  const email = useMemo(() => renderOtpEmail({
    code,
    trackingCode,
    requestedAt: new Date().toISOString(),
    location: 'กรุงเทพมหานคร, TH',
    // An address from the range kept for documentation, so it belongs to no one.
    ip: '203.0.113.24',
    device: 'Chrome บน macOS',
    expiresInMinutes: 10,
    logoUrl: `${window.location.origin}/brand/conrad-time-logo-gold.png`,
    contactUrl: CONRAD_TIME_URL,
    // Not linked yet: the button shows as it will look, but opens nothing.
    siteUrl: null,
  }), [code, trackingCode])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-4 sm:max-w-[680px]">
        <DialogHeader>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription className="space-y-0.5 text-xs leading-5">
            <span className="block"><span className="text-muted-foreground">{t.from}:</span> <span className="text-foreground">{OTP_EMAIL_SENDER}</span></span>
            <span className="block"><span className="text-muted-foreground">{t.subject}:</span> <span className="text-foreground">{email.subject}</span></span>
            <span className="block">{t.note}</span>
          </DialogDescription>
        </DialogHeader>
        <iframe
          title={t.frame}
          srcDoc={email.html.replace('<head>', '<head>\n<base target="_blank">')}
          sandbox="allow-popups allow-popups-to-escape-sandbox"
          className="h-[60vh] w-full rounded-lg border bg-muted"
        />
      </DialogContent>
    </Dialog>
  )
}
