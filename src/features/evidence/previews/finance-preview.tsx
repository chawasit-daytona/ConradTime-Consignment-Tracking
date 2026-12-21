import { CircleAlert } from 'lucide-react'

import { formatCurrency, formatLongDateTime } from '@/lib/format'
import type { TrackingJob } from '@/types/tracking'
import { demoDocumentNumber, DocumentPaper, InfoList, InfoRow } from './document-paper'

interface FinancePreviewProps {
  job: TrackingJob
  occurredAt: string
  /** `payout` evidence when true, otherwise the settlement statement. */
  isPayout: boolean
}

/**
 * Shows the job's current finance snapshot, not a per-transfer record. Cash
 * transferred and withholding tax stay separate, and missing values are never
 * presented as zero.
 */
export function FinancePreview({ job, occurredAt, isPayout }: FinancePreviewProps) {
  const { finance } = job
  const currency = finance?.currency
  const isAllocated = finance?.allocationStatus === 'ALLOCATED'
  // Paid as part of a settlement that may cover several watches, with no share set for this one.
  const paidAsWhole = finance?.liabilityStatus === 'CLOSED' && finance.allocationStatus === 'UNALLOCATED'

  return (
    <DocumentPaper
      title={isPayout ? 'สรุปข้อมูลการจ่ายเงิน' : 'ใบสรุปยอดผู้ฝากขาย'}
      subtitle={isPayout ? 'ตัวอย่าง HTML สำหรับดูรายละเอียดการจ่าย' : 'ยอดที่อนุมัติและข้อมูลปัจจุบันของงานตัวอย่าง'}
    >
      <InfoList>
        <InfoRow label="เลขที่เอกสารตัวอย่าง">{demoDocumentNumber(isPayout ? 'PAY' : 'CSS', job)}</InfoRow>
        <InfoRow label="เลขติดตาม">{job.trackingCode}</InfoRow>
        <InfoRow label="วันเวลาของเหตุการณ์">{formatLongDateTime(occurredAt)}</InfoRow>
        <InfoRow label="ขอบเขตยอด">เฉพาะงานฝากขายเรือนนี้</InfoRow>
      </InfoList>

      <div className="frame-inset mt-5 rounded-xl bg-primary p-6 text-primary-foreground">
        <p className="text-xs text-white/70">ยอดสุทธิที่อนุมัติรายเรือน · ตัวอย่าง</p>
        <p className="mt-2 font-heading text-3xl leading-tight tabular-nums text-gold-gradient">{formatCurrency(finance?.approvedNetAmount, currency)}</p>
      </div>

      <InfoList className="mt-2">
        <InfoRow label="เงินโอนจริงรายเรือน">{formatCurrency(finance?.cashTransferredAmount, currency)}</InfoRow>
        <InfoRow label="ภาษีหัก ณ ที่จ่าย (WHT)">{formatCurrency(finance?.withholdingTaxAmount, currency)}</InfoRow>
        <InfoRow label="การจัดสรรยอดรายเรือน">
          {isAllocated ? 'แยกยอดแล้ว' : paidAsWhole ? 'จ่ายรวมทั้งใบสรุปยอด ไม่แยกรายเรือน' : 'ยังไม่ได้แยกยอดโอนรายเรือน'}
        </InfoRow>
      </InfoList>

      <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-accent/70 p-4 text-xs leading-6 text-accent-foreground">
        <CircleAlert className="mt-1 size-4 shrink-0" aria-hidden="true" />
        <div className="space-y-2">
          <p>ยอดข้างต้นเป็นข้อมูลปัจจุบันของงาน ไม่ใช่รายการโอนแต่ละครั้ง ภาษีหัก ณ ที่จ่ายแสดงแยกจากเงินโอนจริง</p>
          {!isAllocated && (
            <p>ยังไม่ระบุยอดโอนที่ยืนยันได้รายเรือน จึงไม่แสดงยอดรวมใบสรุปแทน และไม่ตีความข้อมูลที่ยังไม่ระบุเป็นศูนย์</p>
          )}
          {job.statusReason && <p className="font-medium">{job.statusReason}</p>}
        </div>
      </div>
    </DocumentPaper>
  )
}
