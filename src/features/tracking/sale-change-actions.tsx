import { useId, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Banknote, Check, Clock3, Info, TrendingDown } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { isDemoMode, trackingAdapter } from '@/data'
import { tabSessionStorage } from '@/data/mock-tracking-adapter'
import { formatAmount, formatShortDate } from '@/lib/format'
import type { TrackingJob } from '@/types/tracking'
import {
  canRequestDemoSaleChange,
  createDemoSaleChangeStore,
  DemoSaleChangeError,
  getDemoAskingPrice,
} from './sale-change-demo'
import type { DemoSaleChangeRequest, SaleChangeKind } from './sale-change-demo'

const requestLabels: Record<SaleChangeKind, string> = {
  BUYOUT: 'ขอเปลี่ยนเป็นขายขาด',
  REDUCE_PRICE: 'ขอปรับลดราคาฝากขาย',
}

/** Demo requests are separate from the ERP snapshot: no price, status or financial data is changed. */
export function SaleChangeActions({ job, onSessionExpired }: { job: TrackingJob; onSessionExpired: () => void }) {
  const id = useId()
  const store = useMemo(() => createDemoSaleChangeStore(tabSessionStorage(), () => trackingAdapter.currentSession()), [])
  const [pending, setPending] = useState<DemoSaleChangeRequest | null>(() => job.isDemo ? store.get(job.trackingCode) : null)
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<SaleChangeKind>('BUYOUT')
  const [view, setView] = useState<'FORM' | 'SUCCESS' | 'DETAILS'>('FORM')
  const [price, setPrice] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const priceRef = useRef<HTMLInputElement>(null)
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const openerRef = useRef<HTMLButtonElement | null>(null)
  const pendingButtonRef = useRef<HTMLButtonElement>(null)
  const askingPrice = getDemoAskingPrice(job)
  const headingId = `${id}-heading`
  const priceId = `${id}-price`
  const priceHintId = `${id}-price-hint`
  const noteId = `${id}-note`
  const errorId = `${id}-error`

  // The live API has no request endpoint or asking-price field yet; the demo must never claim staff delivery.
  if (!isDemoMode || !canRequestDemoSaleChange(job)) return null

  const openRequest = (nextKind: SaleChangeKind, opener: HTMLButtonElement) => {
    if (!trackingAdapter.currentSession()) {
      onSessionExpired()
      return
    }
    const existing = store.get(job.trackingCode)
    setPending(existing)
    setKind(existing?.kind ?? nextKind)
    setView(existing ? 'DETAILS' : 'FORM')
    setPrice('')
    setNote('')
    setError('')
    openerRef.current = opener
    setOpen(true)
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    try {
      const request = store.submit(job, {
        kind,
        requestedPrice: kind === 'REDUCE_PRICE' ? Number(price) : null,
        note,
      })
      setPending(request)
      setView('SUCCESS')
    } catch (err) {
      if (err instanceof DemoSaleChangeError) {
        if (err.code === 'SESSION_EXPIRED') {
          setOpen(false)
          onSessionExpired()
          return
        }
        if (err.code === 'DUPLICATE') {
          const existing = store.get(job.trackingCode)
          if (existing) {
            setPending(existing)
            setKind(existing.kind)
            setView('DETAILS')
            return
          }
        }
        setError(err.message)
        if (err.code === 'INVALID_PRICE') priceRef.current?.focus()
        if (err.code === 'INVALID_NOTE') noteRef.current?.focus()
      } else {
        setError('บันทึกคำขอตัวอย่างไม่สำเร็จ กรุณาลองอีกครั้ง')
      }
    }
  }

  const RequestIcon = kind === 'BUYOUT' ? Banknote : TrendingDown

  return (
    <>
      <section aria-labelledby={headingId} className="panel-glass p-5 sm:p-7">
        {pending ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 lg:flex-col lg:items-stretch lg:gap-4">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <Clock3 size={19} aria-hidden="true" />
              </span>
              <div>
                <h2 id={headingId} className="font-sans text-base font-medium">{requestLabels[pending.kind]}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  คำขอตัวอย่าง · รอเจ้าหน้าที่ตรวจสอบ
                  {pending.requestedPrice !== null && <span className="mt-1 block tabular-nums">ราคาขายที่เสนอ {formatAmount(String(pending.requestedPrice))} บาท</span>}
                </p>
              </div>
            </div>
            <Button ref={pendingButtonRef} variant="outline" className="w-full sm:w-auto lg:w-full" onClick={(event) => openRequest(pending.kind, event.currentTarget)}>
              ดูคำขอที่ส่ง
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div>
              <h2 id={headingId} className="font-sans text-base font-medium">ต้องการปรับแผนการขาย?</h2>
              <p className="mt-1 text-sm text-muted-foreground">เลือกสิ่งที่ต้องการให้ทีมงานพิจารณา</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
              <Button variant="outline" onClick={(event) => openRequest('BUYOUT', event.currentTarget)}>
                <Banknote aria-hidden="true" /> เปลี่ยนเป็นขายขาด
              </Button>
              <Button variant="outline" disabled={askingPrice === null} onClick={(event) => openRequest('REDUCE_PRICE', event.currentTarget)}>
                <TrendingDown aria-hidden="true" /> ปรับลดราคา
              </Button>
            </div>
          </div>
        )}
      </section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0"
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            const target = pending ? pendingButtonRef.current : openerRef.current
            target?.focus({ preventScroll: true })
          }}
        >
          <DialogHeader className="border-b px-6 pt-6 pb-5 pe-14">
            <DialogTitle>
              {view === 'SUCCESS' ? 'บันทึกคำขอตัวอย่างแล้ว' : view === 'DETAILS' ? 'รายละเอียดคำขอตัวอย่าง' : kind === 'BUYOUT' ? 'เปลี่ยนเป็นขายขาด' : 'ปรับลดราคาฝากขาย'}
            </DialogTitle>
            <DialogDescription>{job.watch.brand} {job.watch.model} · {job.trackingCode}</DialogDescription>
          </DialogHeader>

          {view === 'FORM' ? (
            <form onSubmit={submit} noValidate className="space-y-5 p-6">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-bronze">
                  <RequestIcon size={20} aria-hidden="true" />
                </span>
                <p className="text-sm leading-6 text-muted-foreground">
                  {kind === 'BUYOUT'
                    ? 'ร้านจะประเมินราคารับซื้อ และส่งข้อเสนอให้คุณยืนยันอีกครั้ง'
                    : 'เสนอราคาขายใหม่ที่ต้องการให้ทีมงานพิจารณา'}
                </p>
              </div>

              {kind === 'REDUCE_PRICE' && askingPrice !== null && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/70 px-4 py-3">
                    <span className="text-sm text-muted-foreground">ราคาขายปัจจุบัน <span className="text-xs">(ตัวอย่าง)</span></span>
                    <span className="font-medium tabular-nums">{formatAmount(String(askingPrice))} บาท</span>
                  </div>
                  <div className="space-y-2.5">
                    <Label htmlFor={priceId}>ราคาขายใหม่ที่ต้องการ</Label>
                    <div className="relative">
                      <Input
                        ref={priceRef}
                        id={priceId}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={askingPrice - 1}
                        step={1}
                        value={price}
                        placeholder="เช่น 375000"
                        onChange={(event) => { setPrice(event.target.value); setError('') }}
                        className="h-12 pe-14 text-lg tabular-nums md:text-lg"
                        aria-describedby={`${priceHintId}${error ? ` ${errorId}` : ''}`}
                        aria-invalid={!!error || undefined}
                      />
                      <span className="pointer-events-none absolute inset-y-0 end-4 flex items-center text-sm text-muted-foreground">บาท</span>
                    </div>
                    <p id={priceHintId} className="text-xs leading-5 text-muted-foreground">ทีมงานจะยืนยันยอดสุทธิที่คุณได้รับก่อนปรับประกาศ</p>
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                <Label htmlFor={noteId}>หมายเหตุเพิ่มเติม <span className="font-normal text-muted-foreground">(ไม่บังคับ)</span></Label>
                <textarea
                  ref={noteRef}
                  id={noteId}
                  rows={2}
                  maxLength={500}
                  value={note}
                  onChange={(event) => { setNote(event.target.value); setError('') }}
                  placeholder="เช่น ต้องการขายให้เร็วขึ้น"
                  className="min-h-20 w-full resize-y rounded-lg border border-input bg-background px-3 py-2.5 text-base shadow-xs outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 md:text-sm"
                />
              </div>

              {error && <p id={errorId} role="alert" className="text-sm text-destructive">{error}</p>}

              <DialogFooter className="border-t pt-4 sm:items-center sm:justify-between">
                <span className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <Info size={14} aria-hidden="true" /> ระบบตัวอย่าง ไม่มีการส่งข้อมูลจริง
                </span>
                <Button type="submit">ส่งคำขอตัวอย่าง</Button>
              </DialogFooter>
            </form>
          ) : pending && (
            <div className="space-y-5 p-6">
              <div className="text-center">
                <span className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-accent text-bronze">
                  {view === 'SUCCESS' ? <Check size={25} aria-hidden="true" /> : <Clock3 size={24} aria-hidden="true" />}
                </span>
                <h3 className="font-sans text-lg font-medium">รอเจ้าหน้าที่ตรวจสอบ</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">นี่คือการจำลองคำขอ ยังไม่มีการส่งข้อมูลถึงทีมงาน</p>
              </div>
              <dl className="space-y-3 rounded-lg bg-muted/70 p-4 text-sm">
                <div><dt className="text-xs text-muted-foreground">ประเภทคำขอ</dt><dd className="mt-1 font-medium">{requestLabels[pending.kind]}</dd></div>
                {pending.requestedPrice !== null && <div><dt className="text-xs text-muted-foreground">ราคาขายใหม่ที่เสนอ</dt><dd className="mt-1 font-medium tabular-nums">{formatAmount(String(pending.requestedPrice))} บาท</dd></div>}
                {pending.note && <div><dt className="text-xs text-muted-foreground">หมายเหตุเพิ่มเติม</dt><dd className="mt-1 break-words whitespace-pre-wrap">{pending.note}</dd></div>}
                <div><dt className="text-xs text-muted-foreground">วันที่บันทึกคำขอตัวอย่าง</dt><dd className="mt-1">{formatShortDate(pending.createdAt, true)}</dd></div>
              </dl>
              <p className="text-sm leading-6 text-muted-foreground">เงื่อนไขปัจจุบันยังใช้ตามเดิมจนกว่าจะได้รับการยืนยันจากทีมงาน</p>
              <Button className="w-full" onClick={() => setOpen(false)}>กลับไปติดตามสถานะ</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
