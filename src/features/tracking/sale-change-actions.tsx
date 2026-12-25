import { useId, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Banknote, Check, Clock3, Info, Tag, TrendingDown } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { isDemoMode, trackingAdapter } from '@/data'
import { tabSessionStorage } from '@/data/mock-tracking-adapter'
import { formatAmount, formatShortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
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

/** The same requests in the few words the capsule has room for. */
const shortLabels: Record<SaleChangeKind, string> = {
  BUYOUT: 'ขอขายขาด',
  REDUCE_PRICE: 'ขอปรับราคา',
}

/** One half of the navy capsule. */
const half = 'flex h-full flex-1 cursor-pointer items-center justify-center gap-2 px-5 text-sm font-semibold whitespace-nowrap outline-none transition-colors hover:bg-white/10 focus-visible:ring-[3px] focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent'

/**
 * Whether a job's two requests can be made: the demo only, and only while
 * its sale can still be changed. The live API has no request endpoint or
 * asking-price field yet. Where they cannot be made the capsule still
 * shows, with both halves switched off.
 */
export function saleChangeAvailable(job: TrackingJob): boolean {
  return isDemoMode && canRequestDemoSaleChange(job)
}

interface SaleChangeActionsProps {
  job: TrackingJob
  onSessionExpired: () => void
}

/**
 * The two requests an owner can make about the sale, for the head of the
 * history: one navy capsule in two halves, a new price and an outright sale.
 * Either opens the form for it. Once a request is in, the capsule turns pale
 * and says which request is waiting, with the way to read it again. It is as
 * wide as its row until md, where it takes the width of its words; the waiting
 * capsule says its two facts on two lines until then, so neither is cut short.
 *
 * The capsule is on every job, so the head of the history is the same for
 * all of them. Where the requests cannot be made (saleChangeAvailable) both
 * halves are switched off and the capsule lies flat and paler: it says what
 * an owner may ask for while the sale is open, and opens nothing.
 *
 * Demo requests are separate from the ERP snapshot: no price, status or
 * financial data is changed, and nothing here may claim it reached staff.
 */
export function SaleChangeActions({ job, onSessionExpired }: SaleChangeActionsProps) {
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
  const available = saleChangeAvailable(job)
  const askingPrice = getDemoAskingPrice(job)
  const priceId = `${id}-price`
  const priceHintId = `${id}-price-hint`
  const noteId = `${id}-note`
  const errorId = `${id}-error`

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
      {pending ? (
        <div
          role="group"
          aria-label="คำขอปรับแผนการขาย"
          className="flex h-[46px] w-full items-center rounded-full border border-gold/40 bg-gold/10 text-bronze md:h-10 md:w-auto"
        >
          {/* Two short lines until md, where the row has room for them as one. */}
          <p className="flex min-w-0 flex-1 items-center gap-2 ps-3.5 pe-2 text-[13px] leading-tight font-medium md:pe-3 md:text-[13.5px]">
            <Clock3 size={16} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 md:truncate">
              <span className="block truncate md:inline">{shortLabels[pending.kind]} (ตัวอย่าง)</span>
              <span aria-hidden="true" className="max-md:hidden"> · </span>
              <span className="block truncate text-xs font-normal md:inline md:text-[13.5px] md:font-medium">รอตรวจสอบ</span>
            </span>
          </p>
          <span aria-hidden="true" className="h-[18px] w-px shrink-0 bg-gold/40" />
          <button
            ref={pendingButtonRef}
            type="button"
            className="h-full shrink-0 cursor-pointer rounded-r-full ps-2.5 pe-4 text-[13.5px] font-semibold whitespace-nowrap outline-none transition-colors hover:bg-gold/10 focus-visible:ring-[3px] focus-visible:ring-ring/40 md:ps-3.5 md:pe-[18px] md:text-sm"
            onClick={(event) => openRequest(pending.kind, event.currentTarget)}
          >
            ดูคำขอ
          </button>
        </div>
      ) : (
        <div
          role="group"
          aria-label="ปรับแผนการขาย"
          className={cn(
            'flex h-[46px] w-full items-center rounded-full text-white md:h-10 md:w-auto',
            available ? 'bg-navy shadow-[0_10px_20px_-12px_rgb(15_28_50/0.7)]' : 'bg-navy/55',
          )}
        >
          <button type="button" className={cn(half, 'rounded-l-full')} disabled={!available || askingPrice === null} onClick={(event) => openRequest('REDUCE_PRICE', event.currentTarget)}>
            <Tag size={16} className="shrink-0 text-gold-light" aria-hidden="true" /> ปรับราคา
          </button>
          <span aria-hidden="true" className="h-[18px] w-px shrink-0 bg-white/25" />
          <button type="button" className={cn(half, 'rounded-r-full')} disabled={!available} onClick={(event) => openRequest('BUYOUT', event.currentTarget)}>
            <Banknote size={16} className="shrink-0 text-gold-light" aria-hidden="true" /> ขายขาด
          </button>
        </div>
      )}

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
