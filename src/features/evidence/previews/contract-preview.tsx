import { formatLongDateTime } from '@/lib/format'
import type { TrackingJob } from '@/types/tracking'
import { demoDocumentNumber, DocumentPaper, InfoList, InfoRow, WatchIdentity } from './document-paper'

/**
 * The contract preview never quotes the current finance snapshot: amounts in
 * a signed contract are not reconstructed from later settlement data.
 */
export function ContractPreview({ job, occurredAt }: { job: TrackingJob; occurredAt: string }) {
  return (
    <DocumentPaper title="ข้อตกลงฝากขายนาฬิกา" subtitle="ตัวอย่างสรุปข้อมูลและเงื่อนไขฝากขาย">
      <InfoList>
        <InfoRow label="เลขที่เอกสารตัวอย่าง">{demoDocumentNumber('CS', job)}</InfoRow>
        <InfoRow label="เลขติดตาม">{job.trackingCode}</InfoRow>
        <InfoRow label="วันที่บันทึก">{formatLongDateTime(occurredAt)}</InfoRow>
        <WatchIdentity job={job} />
      </InfoList>

      <div className="mt-5 rounded-xl bg-muted p-4">
        <p className="text-xs text-muted-foreground">เงื่อนไขฝากขาย · ตัวอย่าง</p>
        <p className="mt-2 text-sm leading-relaxed text-foreground">ราคาและเงื่อนไขเป็นรายละเอียดในสัญญาฉบับที่ตกลง</p>
      </div>
      <p className="mt-4 text-xs leading-6 text-muted-foreground">
        เงื่อนไขตัวอย่าง: ร้านดำเนินการตรวจสภาพ เตรียมจำหน่าย และสรุปยอดตามข้อตกลงที่อนุมัติในงานฝากขาย
      </p>
    </DocumentPaper>
  )
}
