import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Info, LoaderCircle, MailCheck } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { PinInput } from '@/components/ui/pin-input'
import { TrackingAdapterError, type TrackingAdapterErrorCode } from '@/data'
import { defineCopy, useCopy } from '@/lib/i18n'
import type { CodeRequest } from '@/types/tracking'
import { OtpEmailPreview } from './otp-email-preview'

const CODE_LENGTH = 6

const copy = defineCopy<{
  title: string
  description: string
  sending: string
  label: string
  expiresIn: (time: string) => string
  expired: string
  resend: string
  resent: string
  /** Asked again within the minute: the code already sent stands. */
  recent: string
  /** Opened from the email's link, with its code filled in. */
  fromLink: string
  incomplete: string
  errors: Record<TrackingAdapterErrorCode, string>
  failed: string
  previewEmail: string
  cancel: string
  verifying: string
  confirm: string
  noCode: string
  contact: string
}>({
  th: {
    title: 'กรอกรหัส OTP',
    description: 'ส่งรหัส OTP 6 ตัวไปที่อีเมลที่ลงทะเบียนกับเลข',
    sending: 'กำลังส่งรหัส',
    label: 'รหัส OTP 6 ตัว (อักษรอังกฤษและตัวเลข)',
    expiresIn: (time) => `รหัสหมดอายุใน ${time}`,
    expired: 'รหัสหมดอายุแล้ว กรุณาขอรหัสใหม่',
    resend: 'ส่งรหัสอีกครั้ง',
    resent: 'ส่งรหัสใหม่แล้ว รหัสก่อนหน้าใช้ไม่ได้',
    recent: 'เพิ่งส่งรหัสไป ตรวจอีเมลอีกครั้ง หรือรอสักครู่แล้วกดใหม่',
    fromLink: 'ใส่รหัสจากอีเมลไว้ให้แล้ว กดยืนยันเพื่อดูข้อมูล',
    incomplete: 'กรุณากรอกรหัสให้ครบ 6 ตัว',
    errors: {
      AUTH_FAILED: 'รหัส OTP ไม่ถูกต้องหรือหมดอายุ กรุณาตรวจรหัส หรือขอรหัสใหม่',
      SESSION_EXPIRED: 'กรุณายืนยันเลข Tracking และรหัส OTP อีกครั้ง',
      NOT_FOUND: 'ไม่พบข้อมูลของงานนี้',
      OTP_REQUIRED: 'กรุณายืนยันด้วยรหัส OTP ที่ส่งไปยังอีเมลเจ้าของเลขนี้',
      RATE_LIMITED: 'ขอรหัสบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่',
    },
    failed: 'ยืนยันไม่สำเร็จ กรุณาลองอีกครั้ง',
    previewEmail: 'ดูตัวอย่างอีเมล',
    cancel: 'ยกเลิก',
    verifying: 'กำลังตรวจสอบ',
    confirm: 'ยืนยันและดูข้อมูล',
    noCode: 'ไม่ได้รับรหัส?',
    contact: 'ติดต่อ Conrad Time',
  },
  en: {
    title: 'Enter your code',
    description: 'We sent a 6-character code to the email registered to',
    sending: 'Sending your code',
    label: '6-character code (letters and digits)',
    expiresIn: (time) => `Code expires in ${time}`,
    expired: 'This code has expired. Please ask for a new one.',
    resend: 'Send a new code',
    resent: 'New code sent. The last one no longer works.',
    recent: 'A code was just sent. Check your email, or try again in a moment.',
    fromLink: 'The code from your email is filled in. Confirm to view.',
    incomplete: 'Please enter all 6 characters of your code',
    errors: {
      AUTH_FAILED: "That code didn't work or has expired. Please check it or ask for a new one.",
      SESSION_EXPIRED: 'Please confirm your Tracking ID and code again.',
      NOT_FOUND: "We couldn't find this consignment.",
      OTP_REQUIRED: "Please confirm with the code sent to this number's email.",
      RATE_LIMITED: 'Too many codes asked for. Please wait a moment and try again.',
    },
    failed: "Verification didn't go through. Please try again.",
    previewEmail: 'Preview the email',
    cancel: 'Cancel',
    verifying: 'Verifying',
    confirm: 'Confirm and view',
    noCode: "Didn't get a code?",
    contact: 'Contact Conrad Time',
  },
})

/** "9:41" for 581 seconds. */
function clock(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

interface OtpDialogProps {
  /** Normalized tracking code the code is sent for and checked against. */
  trackingCode: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Asks for a code to be emailed; asked again within a minute, the one already sent stands. */
  requestCode: (trackingCode: string) => Promise<CodeRequest>
  /** Resolves once signed in; rejects with the adapter error otherwise. */
  onVerify: (code: string) => Promise<void>
  onHelp: () => void
  /** Replaces the usual line under the title, such as why a code is needed again. */
  description?: string
  /** A code from the email's link: filled in as is, and no new one is asked for, which would replace it. */
  initialCode?: string
}

/**
 * Second sign-in step: a one-time code (OTP) emailed to the job's owner each
 * time. Opening the dialog asks for the code and counts down to its expiry.
 * "Send a new code" is always there: a new code replaces the last, and asked
 * again within a minute the code already sent stands, which it says. Adapted from blocks.so `dialog-05` and the icon header
 * of `dialog-02` (MIT). The dialog cannot be dismissed while a check is
 * running, so a late success never navigates away from a closed dialog.
 *
 * The demo sends no email, so it fills in the code it would have sent, and
 * shows the email itself on request.
 */
export function OtpDialog({ trackingCode, open, onOpenChange, requestCode, onVerify, onHelp, description, initialCode }: OtpDialogProps) {
  const [verifying, setVerifying] = useState(false)

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!verifying) onOpenChange(next) }}>
      <DialogContent className="sm:max-w-md">
        <OtpForm
          trackingCode={trackingCode}
          description={description}
          initialCode={initialCode}
          verifying={verifying}
          setVerifying={setVerifying}
          requestCode={requestCode}
          onVerify={onVerify}
          onCancel={() => onOpenChange(false)}
          onHelp={() => { onOpenChange(false); onHelp() }}
        />
      </DialogContent>
    </Dialog>
  )
}

interface OtpFormProps {
  trackingCode: string
  description?: string
  initialCode?: string
  verifying: boolean
  setVerifying: (verifying: boolean) => void
  requestCode: (trackingCode: string) => Promise<CodeRequest>
  onVerify: (code: string) => Promise<void>
  onCancel: () => void
  onHelp: () => void
}

// Rendered inside DialogContent, so its state starts fresh (and a code is asked for) every time the dialog opens.
function OtpForm({ trackingCode, description, initialCode, verifying, setVerifying, requestCode, onVerify, onCancel, onHelp }: OtpFormProps) {
  const t = useCopy(copy)
  const [request, setRequest] = useState<CodeRequest | null>(null)
  const [sending, setSending] = useState(!initialCode)
  const [notice, setNotice] = useState<'resent' | 'recent' | null>(null)
  const [code, setCode] = useState(initialCode ?? '')
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const [previewing, setPreviewing] = useState(false)
  const codeRef = useRef<HTMLInputElement>(null)

  const send = async (again: boolean) => {
    setSending(true)
    setError('')
    try {
      const next = await requestCode(trackingCode)
      // The same expiry means no new code was sent (asked again within the minute).
      setNotice(again ? (next.expiresAt === request?.expiresAt ? 'recent' : 'resent') : null)
      setRequest(next)
      // Demo: the code an email would carry goes straight into the boxes.
      setCode(next.demoCode ?? '')
      setNow(Date.now())
    } catch (err) {
      setError(err instanceof TrackingAdapterError ? t.errors[err.code] : t.failed)
    } finally {
      setSending(false)
      codeRef.current?.focus()
    }
  }

  useEffect(() => {
    if (!initialCode) void send(false)
    // Once per opening; the form is remounted for the next one.
  }, [])

  // The countdowns move once a second while there is a code.
  useEffect(() => {
    if (!request) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [request])

  const expiresIn = request ? Date.parse(request.expiresAt) - now : 0
  const expired = request !== null && expiresIn <= 0
  const busy = verifying || sending
  // A code from the email's link can be confirmed without a request of this page's own.
  const ready = request !== null || Boolean(initialCode)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || !ready || expired) return
    if (code.length !== CODE_LENGTH) {
      setError(t.incomplete)
      codeRef.current?.focus()
      return
    }

    setVerifying(true)
    setError('')
    try {
      await onVerify(code)
    } catch (err) {
      setError(err instanceof TrackingAdapterError ? t.errors[err.code] : t.failed)
      setCode('')
      codeRef.current?.focus()
    } finally {
      setVerifying(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <div className="flex justify-center pt-2">
        <span className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <MailCheck className="size-6" aria-hidden="true" />
        </span>
      </div>

      <DialogHeader className="gap-0 text-center">
        <DialogTitle className="text-center">{t.title}</DialogTitle>
        <DialogDescription className="mx-auto mt-2 text-center text-pretty">
          {description ?? t.description}{' '}
          <span className="font-medium tracking-wide whitespace-nowrap text-foreground">{trackingCode}</span>
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-2.5">
        <Label htmlFor="tracking-otp" className="justify-center">{t.label}</Label>
        <PinInput
          ref={codeRef}
          id="tracking-otp"
          className="mx-auto w-full max-w-72"
          length={CODE_LENGTH}
          value={code}
          onValueChange={(next) => { setCode(next); setError('') }}
          masked={false}
          charset="alphanumeric"
          autoComplete="one-time-code"
          disabled={sending || expired}
          aria-describedby="otp-status"
        />
        {/* The code's state: being sent, counting down, expired, or a warning. */}
        <p id="otp-status" role={error ? 'alert' : undefined} className="flex items-start justify-center gap-2 text-center text-sm" aria-live="polite">
          {error ? (
            <span className="flex items-start gap-2 text-destructive"><Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> {error}</span>
          ) : sending ? (
            <span className="flex items-center gap-2 text-muted-foreground"><LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> {t.sending}</span>
          ) : expired ? (
            <span className="text-destructive">{t.expired}</span>
          ) : request ? (
            <span className="text-muted-foreground tabular-nums">{notice ? `${t[notice]} · ` : ''}{t.expiresIn(clock(expiresIn))}</span>
          ) : initialCode ? (
            <span className="text-muted-foreground">{t.fromLink}</span>
          ) : null}
        </p>
        {/* Email actions on one line: a new code, and in the demo the email that would have carried it. */}
        <p className="flex items-center justify-center gap-2 text-center text-sm">
          <button
            type="button"
            className="font-medium text-accent-foreground underline-offset-4 hover:underline disabled:text-muted-foreground disabled:no-underline"
            disabled={busy}
            onClick={() => void send(true)}
          >
            {t.resend}
          </button>
          {request?.demoCode && (
            <>
              <span aria-hidden="true" className="text-muted-foreground">·</span>
              <button type="button" className="font-medium text-accent-foreground underline-offset-4 hover:underline" onClick={() => setPreviewing(true)}>
                {t.previewEmail}
              </button>
            </>
          )}
        </p>
        {request?.demoCode && (
          <OtpEmailPreview open={previewing} onOpenChange={setPreviewing} code={request.demoCode} trackingCode={trackingCode} />
        )}
      </div>

      <DialogFooter className="sm:gap-3">
        <Button variant="outline" className="sm:flex-1" disabled={verifying} onClick={onCancel}>
          {t.cancel}
        </Button>
        <Button type="submit" className="sm:flex-1" disabled={busy || !ready || expired}>
          {verifying
            ? <><LoaderCircle className="animate-spin" aria-hidden="true" /> {t.verifying}</>
            : <>{t.confirm} <ArrowRight aria-hidden="true" /></>}
        </Button>
      </DialogFooter>

      <p className="-mt-1 text-center text-xs text-muted-foreground">
        {t.noCode}{' '}
        <button type="button" className="font-medium text-accent-foreground underline-offset-4 hover:underline" onClick={onHelp}>
          {t.contact}
        </button>
      </p>
    </form>
  )
}
