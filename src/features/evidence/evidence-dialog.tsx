import { useState } from 'react'
import { ArrowDownToLine, CheckCheck, FileText, ShieldCheck } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatLongDateTime } from '@/lib/format'
import type { TrackingAttachment, TrackingEvent, TrackingJob } from '@/types/tracking'
import { downloadTextSample } from './download-text-sample'
import { evidenceIcon, evidenceTitle, isDemoAttachment, type DemoAttachment } from './evidence-meta'
import { ContractPreview } from './previews/contract-preview'
import { FinancePreview } from './previews/finance-preview'
import { ListingPreview } from './previews/listing-preview'
import { PhotoPreview } from './previews/photo-preview'
import { SalePreview } from './previews/sale-preview'

export interface EvidenceDialogProps {
  attachment: TrackingAttachment | null
  event: TrackingEvent | null
  job: TrackingJob
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Element that opened the dialog; focus returns here on close. */
  returnFocusTo?: HTMLElement | null
}

function EvidencePreview({ attachment, job, occurredAt }: { attachment: DemoAttachment; job: TrackingJob; occurredAt: string }) {
  switch (attachment.demoType) {
    case 'intake':
    case 'service':
      return <PhotoPreview job={job} attachment={attachment} kind={attachment.demoType} />
    case 'contract':
      return <ContractPreview job={job} occurredAt={occurredAt} />
    case 'listing':
      return <ListingPreview job={job} />
    case 'sale':
      return <SalePreview job={job} occurredAt={occurredAt} />
    case 'settlement':
    case 'payout':
      return <FinancePreview job={job} occurredAt={occurredAt} isPayout={attachment.demoType === 'payout'} />
  }
}

/** A real file as the server just sent it: images inline, PDFs in the browser's viewer. */
function FilePreview({ attachment }: { attachment: TrackingAttachment }) {
  if (!attachment.assetUrl) return <EvidenceUnavailable />
  if (attachment.mimeType.startsWith('image/')) {
    return <img src={attachment.assetUrl} alt={attachment.name} className="mx-auto max-h-[60vh] rounded-xl bg-card object-contain" />
  }
  if (attachment.mimeType === 'application/pdf') {
    return <iframe src={attachment.assetUrl} title={attachment.name} className="h-[60vh] w-full rounded-xl border-0 bg-card" />
  }
  return <EvidenceUnavailable />
}

/** Saves a real file under its own name, from the bytes already fetched. */
function downloadFile(attachment: TrackingAttachment) {
  if (!attachment.assetUrl) return
  const anchor = document.createElement('a')
  anchor.href = attachment.assetUrl
  anchor.download = attachment.name
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
}

function EvidenceUnavailable() {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
      <span className="mb-4 flex size-14 items-center justify-center rounded-full bg-muted">
        <FileText className="size-6 text-bronze" aria-hidden="true" />
      </span>
      <h3 className="font-medium text-foreground">ยังไม่มีหลักฐานพร้อมให้เปิดดู</h3>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
        เมื่อมีหลักฐานที่อนุญาตจะแสดงในส่วนนี้ สามารถกลับไปดูความคืบหน้าของงานได้
      </p>
    </div>
  )
}

export function EvidenceDialog({ attachment, event, job, open, onOpenChange, returnFocusTo }: EvidenceDialogProps) {
  const [downloaded, setDownloaded] = useState(false)
  const available = attachment?.availability === 'AVAILABLE'
  const occurredAt = event?.occurredAt ?? job.sourceUpdatedAt
  const title = attachment ? evidenceTitle(attachment) : 'รายละเอียดหลักฐาน'
  const Icon = attachment ? evidenceIcon(attachment) : FileText
  const demo = attachment ? isDemoAttachment(attachment) : job.isDemo

  const download = () => {
    if (!attachment || !available) return
    if (isDemoAttachment(attachment)) downloadTextSample(attachment, event, job)
    else downloadFile(attachment)
    setDownloaded(true)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] max-w-[740px] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-3xl border-0 p-0"
        onOpenAutoFocus={() => setDownloaded(false)}
        onCloseAutoFocus={(focusEvent) => {
          // The opening button is disabled while access is checked, so it is no longer
          // focused when the dialog opens; return focus to it explicitly.
          if (!returnFocusTo?.isConnected) return
          focusEvent.preventDefault()
          returnFocusTo.focus({ preventScroll: true })
        }}
      >
        <DialogHeader className="border-b px-5 pt-6 pb-5 sm:px-8 sm:pt-7">
          <div className="mb-2 flex items-center gap-2 pr-10">
            {demo && (
              <Badge variant="accent" className="rounded-full">
                <ShieldCheck aria-hidden="true" /> ข้อมูลตัวอย่าง
              </Badge>
            )}
            <span className="text-xs tracking-wide text-muted-foreground">{job.trackingCode}</span>
          </div>
          <DialogTitle className="flex items-center gap-2.5 pr-7 text-xl sm:text-[21px]">
            <Icon className="size-5 shrink-0 text-bronze" aria-hidden="true" /> {title}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {event ? `${event.label} · ${formatLongDateTime(occurredAt)}` : 'เอกสารและข้อมูลประกอบงานฝากขาย'}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 overflow-y-auto overscroll-contain bg-muted px-4 py-5 sm:px-8 sm:py-6">
          {!attachment || !available
            ? <EvidenceUnavailable />
            : isDemoAttachment(attachment)
              ? <EvidencePreview attachment={attachment} job={job} occurredAt={occurredAt} />
              : <FilePreview attachment={attachment} />}
        </div>

        <DialogFooter className="border-t bg-background px-5 py-4 sm:items-center sm:justify-between sm:px-8">
          <p className="min-h-5 text-xs leading-relaxed text-muted-foreground" aria-live="polite" role="status">
            {downloaded
              ? <span className="inline-flex items-center gap-1.5 text-success"><CheckCheck className="size-3.5" aria-hidden="true" /> {demo ? 'ดาวน์โหลดไฟล์ข้อความตัวอย่างแล้ว' : 'ดาวน์โหลดไฟล์แล้ว'}</span>
              : demo ? 'หลักฐานตัวอย่าง · ดาวน์โหลดเป็นไฟล์ .txt' : attachment?.name}
          </p>
          <div className="flex gap-2">
            <DialogClose asChild>
              <Button variant="outline" className="flex-1 sm:flex-none">ปิด</Button>
            </DialogClose>
            <Button className="flex-1 sm:flex-none" disabled={!attachment || !available} onClick={download}>
              <ArrowDownToLine aria-hidden="true" /> {demo ? 'ดาวน์โหลด .txt' : 'ดาวน์โหลด'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
