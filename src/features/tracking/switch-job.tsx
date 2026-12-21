import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { ArrowLeftRight, ArrowRight, Info, LoaderCircle, Search, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TrackingAdapterError } from '@/data'
import { OtpDialog } from '@/features/search/otp-dialog'
import { TRACKING_CODE_FORMAT } from '@/lib/tracking-code'
import { cn } from '@/lib/utils'
import type { CodeRequest } from '@/types/tracking'

const errors = {
  format: 'กรอกเลข Tracking ในรูปแบบ CT-XXXX-XXXX',
  same: 'เลขนี้เปิดดูอยู่แล้ว',
  failed: 'เปิดงานไม่สำเร็จ กรุณาลองอีกครั้ง',
}

/** Why a code is asked for again: the tracking code is not under the open session's email (or does not exist; it does not say which). */
const CODE_AGAIN = 'เลขนี้ไม่ได้อยู่ในอีเมลเดียวกับงานที่เปิดอยู่ ส่งรหัส OTP ไปที่อีเมลเจ้าของเลข'

interface SwitchJobProps {
  currentCode: string
  /** The open session's email, masked; its jobs open at once. */
  ownerEmail: string | null
  /** Whether the tracking code field is open; below lg the page fades the breadcrumb out meanwhile. */
  open: boolean
  onOpenChange: (open: boolean) => void
  switchJob: (trackingCode: string) => Promise<void>
  requestCode: (trackingCode: string) => Promise<CodeRequest>
  signIn: (trackingCode: string, code: string) => Promise<void>
  onHelp: () => void
}

/**
 * "เปลี่ยนเลข Tracking": pressing it opens a tracking code field over the
 * button, unveiled smoothly from the button's edge, so the next job opens
 * without going back to the homepage. The session belongs to the email the
 * one-time code went to: a tracking code under that email opens at once, and
 * any other (or one that does not exist, told apart from nothing) has a new
 * code emailed to its owner and asks for it, in the same dialog as the
 * homepage. Until then the current job stays open. Escape or the
 * close button folds the field away (focus returns to the button), as does
 * starting the code step; what was typed is kept for next time. While the
 * field or the button is hidden it is inert, so it cannot take focus.
 */
export function SwitchJob({ currentCode, ownerEmail, open, onOpenChange, switchJob, requestCode, signIn, onHelp }: SwitchJobProps) {
  const [code, setCode] = useState('')
  const [error, setError] = useState<keyof typeof errors | null>(null)
  const [checking, setChecking] = useState(false)
  const [codeFor, setCodeFor] = useState<string | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const returnFocus = useRef(false)
  const noteId = useId()

  useEffect(() => {
    if (open) inputRef.current?.focus()
    else if (returnFocus.current) buttonRef.current?.focus()
    returnFocus.current = false
  }, [open])

  const close = (refocus: boolean) => {
    returnFocus.current = refocus
    setError(null)
    onOpenChange(false)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (checking) return
    const next = code.trim().toUpperCase()
    const problem = !TRACKING_CODE_FORMAT.test(next) ? 'format' : next === currentCode ? 'same' : null
    if (problem) {
      setError(problem)
      inputRef.current?.focus()
      return
    }
    setChecking(true)
    try {
      // Same email: the job opens and this page is replaced, so there is nothing left to reset.
      await switchJob(next)
    } catch (err) {
      setChecking(false)
      const reason = err instanceof TrackingAdapterError ? err.code : null
      if (reason === 'OTP_REQUIRED' || reason === 'SESSION_EXPIRED') {
        close(false)
        setCodeFor(next)
      } else {
        setError('failed')
        inputRef.current?.focus()
      }
    }
  }

  return (
    <>
      <Button
        ref={buttonRef}
        variant="ghost"
        size="sm"
        inert={open}
        // Gone quickly when the field opens over it, and back only once the field has nearly folded away, so they never
        // overlap. Visibility only eases on the way out; on the way back it turns at once, so focus can return to it.
        className={cn(
          '-me-3 shrink-0 rounded-full',
          open ? 'invisible opacity-0 transition-[opacity,visibility] duration-100' : 'transition-opacity delay-200 duration-200',
        )}
        onClick={() => onOpenChange(true)}
      >
        <ArrowLeftRight aria-hidden="true" /> <span className="max-sm:sr-only">เปลี่ยนเลข Tracking</span>
      </Button>

      {/*
        Laid over the row's right end (the whole row below lg, beside the breadcrumb it would wrap), so opening it
        moves nothing. It is unveiled from the button's edge leftwards while it fades in, and folds back the same
        way; the clip leaves room round the field for its focus ring and below it for a warning.
      */}
      <form
        onSubmit={submit}
        noValidate
        inert={!open}
        // As with the button, visibility eases only while folding away, so the field can take focus the moment it opens.
        className={cn(
          'absolute inset-y-0 -right-3 flex items-center gap-1.5 duration-300 ease-out max-lg:left-0 lg:w-[23rem]',
          open
            ? 'visible opacity-100 transition-[clip-path,opacity] [clip-path:inset(-0.5rem_-0.5rem_-2rem_-0.5rem)]'
            : 'invisible opacity-0 transition-[clip-path,opacity,visibility] [clip-path:inset(-0.5rem_-0.5rem_-2rem_100%)]',
        )}
      >
        {/* Field and button together as pills, like the homepage's; the note under them ends where the button does. */}
        <div className="relative flex min-w-0 flex-1 items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Input
              ref={inputRef}
              className="h-9 rounded-full border-black/10 bg-white/70 ps-9 tracking-wide"
              value={code}
              onChange={(event) => { setCode(event.target.value.toUpperCase()); setError(null) }}
              onKeyDown={(event) => { if (event.key === 'Escape') close(true) }}
              placeholder="CT-XXXX-XXXX"
              aria-label="เลข Tracking ที่ต้องการเปิด"
              autoCapitalize="characters"
              spellCheck={false}
              autoComplete="off"
              aria-invalid={error ? true : undefined}
              aria-describedby={noteId}
            />
            <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-3.5 text-muted-foreground/80">
              <Search size={15} aria-hidden="true" />
            </div>
          </div>
          <Button type="submit" size="sm" className="shrink-0 rounded-full px-4" disabled={checking}>
            <span className="max-sm:sr-only">ถัดไป</span>
            {checking ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
          </Button>
          {/* Under the field, in the gap above the overview card, so the row keeps its height: the email whose jobs open at once, or a warning. */}
          <p
            id={noteId}
            className={cn(
              'absolute top-full right-0 mt-1.5 flex items-center gap-1.5 text-xs whitespace-nowrap max-lg:left-0',
              error ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {error && <Info size={14} className="shrink-0" aria-hidden="true" />}
            {error ? errors[error] : ownerEmail && <>อีเมล <span className="font-medium text-foreground">{ownerEmail}</span></>}
          </p>
        </div>
        <Button type="button" variant="ghost" size="sm" className="shrink-0 rounded-full px-2.5" aria-label="ยกเลิก" onClick={() => close(true)}>
          <X aria-hidden="true" />
        </Button>
      </form>

      <OtpDialog
        trackingCode={codeFor ?? ''}
        open={codeFor !== null}
        onOpenChange={(next) => { if (!next) setCodeFor(null) }}
        requestCode={requestCode}
        onVerify={(otp) => signIn(codeFor ?? '', otp)}
        onHelp={onHelp}
        description={CODE_AGAIN}
      />
    </>
  )
}
