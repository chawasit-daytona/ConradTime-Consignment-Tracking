import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Check, Info, Search } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { demoScenarios, isDemoMode } from '@/data'
import type { SessionNotice } from '@/hooks/use-tracking-session'
import { defineCopy, StableText } from '@/lib/i18n'
import { readOtpLink } from '@/lib/otp-email'
import { readTrackLink, TRACKING_CODE_FORMAT } from '@/lib/tracking-code'
import type { CodeRequest, DemoScenario } from '@/types/tracking'
import { OtpDialog } from './otp-dialog'
import { SampleInfo } from './sample-info'

const copy = defineCopy({
  th: {
    notices: { expired: 'หมดเวลาการทดลอง กรุณากรอกเลข Tracking และรหัส OTP อีกครั้ง' },
    hint: 'กรอกเลข Tracking แล้วยืนยันด้วยรหัส OTP ทางอีเมล',
    formatError: 'กรอกเลข Tracking ในรูปแบบ CT-XXXX-XXXX หรือ',
    contact: 'ติดต่อ Conrad Time',
    submit: 'ติดตามสถานะ',
    features: ['เพียง 6 ขั้นตอนง่ายๆ', 'ตรวจสอบได้ทุกขั้นตอน', 'ป้องกันด้วยรหัส OTP'],
  },
  en: {
    notices: { expired: 'Your demo session has ended. Please enter your Tracking ID and code again.' },
    hint: 'Enter your ID, then the code we email',
    formatError: 'Use the format CT-XXXX-XXXX or',
    contact: 'contact Conrad Time',
    submit: 'Track status',
    features: ['Just 6 easy steps', 'Check every step', 'Protected by OTP'],
  },
})

interface TrackingLoginFormProps {
  requestCode: (trackingCode: string) => Promise<CodeRequest>
  signIn: (trackingCode: string, code: string) => Promise<void>
  notice: SessionNotice | null
  onHelp: () => void
}

/**
 * First sign-in step, under the page's heading: the tracking code field with
 * an "i" that offers a sample job, the button beside it as pills, and badges
 * for what the customer gets. A code in the wrong format is cleared, with a
 * warning that also offers the contact dialog. A well-formed code opens the
 * one-time code dialog, which emails a code to the job's owner. Asking for a code answers
 * alike whether or not the job exists, so codes cannot be probed; only
 * code + OTP together sign in. The email's button links here with both codes
 * after "#": the dialog opens with them filled in, and they leave the address
 * bar at once. The QR on the consignment agreement links here with the
 * tracking code alone (#track=): it is filled in and leaves the address bar
 * the same way, and nothing is sent until the button is pressed.
 */
export function TrackingLoginForm({ requestCode, signIn, notice, onHelp }: TrackingLoginFormProps) {
  const [code, setCode] = useState('')
  const [invalid, setInvalid] = useState(false)
  const [codeFor, setCodeFor] = useState<string | null>(null)
  const [linkedCode, setLinkedCode] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    const linked = readOtpLink(location.hash)
    const trackingCode = linked?.trackingCode ?? readTrackLink(location.hash)
    if (!trackingCode) return
    // Out of the address bar and this history entry before anything else.
    navigate({ pathname: location.pathname, hash: '' }, { replace: true })
    setCode(trackingCode)
    setInvalid(false)
    // The tracking code alone (the agreement's QR) only fills the field in.
    if (!linked) return
    setLinkedCode(linked.code)
    setCodeFor(linked.trackingCode)
  }, [location.hash, location.pathname, navigate])

  const askForCode = (trackingCode: string) => {
    setInvalid(false)
    setLinkedCode(null)
    setCodeFor(trackingCode)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const trackingCode = code.trim().toUpperCase()
    if (!TRACKING_CODE_FORMAT.test(trackingCode)) {
      // The wrong code goes, so the next try starts empty; the warning stays until typing starts.
      setCode('')
      setInvalid(true)
      // Back in the field, a screen reader reads the warning as its description.
      inputRef.current?.focus()
      return
    }
    askForCode(trackingCode)
  }

  const openDemo = (scenario: DemoScenario) => {
    setCode(scenario.trackingCode)
    askForCode(scenario.trackingCode)
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-2.5">
        {/* The sample job exists only in the demo. */}
        <div className="relative flex items-center gap-1.5">
          <Label htmlFor="tracking-code">Tracking ID</Label>
          {isDemoMode && <SampleInfo onOpenSample={() => openDemo(demoScenarios[0]!)} />}
        </div>
        {/* Field and button side by side as pills, the hint under both; on phones the button goes under the hint. */}
        <div className="grid gap-x-3 gap-y-2.5 sm:grid-cols-[1fr_auto]">
          <div className="relative">
            <Input
              ref={inputRef}
              id="tracking-code"
              className="h-12 rounded-full border-black/10 bg-white/70 ps-11 tracking-wide"
              value={code}
              onChange={(event) => { setCode(event.target.value.toUpperCase()); setInvalid(false) }}
              placeholder="CT-XXXX-XXXX"
              autoCapitalize="characters"
              spellCheck={false}
              autoComplete="off"
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? 'tracking-code-error' : 'tracking-code-hint'}
            />
            <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-4 text-muted-foreground/80">
              <Search size={18} aria-hidden="true" />
            </div>
          </div>
          <div className="ps-4 text-sm sm:col-span-2 sm:row-start-2">
            <p id="tracking-code-hint" className="text-muted-foreground">
              <StableText copy={copy} pick={(c) => c.hint} />
            </p>
          </div>
          <Button type="submit" className="h-12 rounded-full px-7 sm:col-start-2 sm:row-start-1">
            {/* Label and arrow move together, so a shorter label has no gap before the arrow. */}
            <StableText inline copy={copy} pick={(c) => <span className="inline-flex items-center gap-2">{c.submit} <ArrowRight aria-hidden="true" /></span>} />
          </Button>
        </div>
      </form>

      <StableText
        copy={copy}
        pick={(c) => (
          <ul className="flex flex-wrap gap-2">
            {c.features.map((feature) => (
              <li key={feature}>
                <Badge variant="outline" className="gap-1.5 rounded-full border-black/10 bg-white/60 px-3 py-1 font-normal">
                  <Check className="text-bronze" strokeWidth={3} aria-hidden="true" /> {feature}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      />

      {/* Keep form notifications together below the feature badges. */}
      {(notice || invalid) && (
        <div className="space-y-3">
          {notice && (
            <p className="flex items-start gap-2 rounded-lg bg-accent px-3 py-2.5 text-sm text-accent-foreground" role="status">
              <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> <StableText copy={copy} pick={(c) => c.notices[notice]} />
            </p>
          )}
          {invalid && (
            <p id="tracking-code-error" className="flex items-start gap-2 rounded-lg bg-destructive/5 px-3 py-2.5 text-sm text-destructive" role="alert">
              <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <StableText
                copy={copy}
                pick={(c) => (
                  <span>
                    {c.formatError}{' '}
                    <button type="button" className="cursor-pointer font-medium underline underline-offset-2" onClick={onHelp}>
                      {c.contact}
                    </button>
                  </span>
                )}
              />
            </p>
          )}
        </div>
      )}

      <OtpDialog
        trackingCode={codeFor ?? ''}
        open={codeFor !== null}
        onOpenChange={(open) => { if (!open) { setCodeFor(null); setLinkedCode(null) } }}
        requestCode={requestCode}
        onVerify={(otp) => signIn(codeFor ?? '', otp)}
        onHelp={onHelp}
        initialCode={linkedCode ?? undefined}
      />
    </div>
  )
}
