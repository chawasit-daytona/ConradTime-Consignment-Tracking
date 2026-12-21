import { FileCheck2 } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { formatLongDateTime } from '@/lib/format'
import type { TrackingJob } from '@/types/tracking'
import { demoDocumentNumber, DocumentPaper, InfoList, InfoRow, WatchIdentity } from './document-paper'

export function SalePreview({ job, occurredAt }: { job: TrackingJob; occurredAt: string }) {
  return (
    <DocumentPaper title="บันทึกการขาย" subtitle="รายละเอียดเหตุการณ์ขายจากชุดข้อมูลตัวอย่าง">
      <Badge variant="success" className="mb-4 rounded-full px-3 py-1.5">
        <FileCheck2 aria-hidden="true" /> บันทึกเหตุการณ์ขายตัวอย่างแล้ว
      </Badge>
      <InfoList>
        <InfoRow label="เลขที่เอกสารตัวอย่าง">{demoDocumentNumber('ARI', job)}</InfoRow>
        <InfoRow label="วันและเวลาขาย">{formatLongDateTime(occurredAt)}</InfoRow>
        <WatchIdentity job={job} />
      </InfoList>
      <p className="mt-5 rounded-xl border border-bronze/25 bg-accent/60 p-4 text-xs leading-6 text-accent-foreground">
        การขาย การรับชำระจากผู้ซื้อ และการจ่ายให้ผู้ฝากขายเป็นคนละเหตุการณ์ ตรวจสถานะปัจจุบันและข้อมูลยอดจ่ายที่หน้าภาพรวมงาน
      </p>
    </DocumentPaper>
  )
}
