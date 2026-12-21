import { formatCurrency, formatLongDateTime } from '@/lib/format'
import type { TrackingEvent, TrackingJob } from '@/types/tracking'
import { evidenceTitles, type DemoAttachment } from './evidence-meta'

function buildSampleText(attachment: DemoAttachment, event: TrackingEvent | null, job: TrackingJob) {
  const { finance, watch } = job
  return [
    'CONRAD TIME — ข้อมูลหลักฐานตัวอย่าง',
    'SAMPLE / DEMO DATA — ไฟล์ข้อความสำหรับทดลองหน้าเว็บ',
    '',
    `ประเภท: ${evidenceTitles[attachment.demoType]}`,
    `เลขติดตาม: ${job.trackingCode}`,
    `นาฬิกา: ${watch.brand} ${watch.model}`,
    `Reference: ${watch.reference}`,
    `Serial (ปิดบางส่วน): ${watch.serialMasked}`,
    `เหตุการณ์: ${event?.label ?? 'หลักฐานตัวอย่าง'}`,
    `วันเวลา: ${formatLongDateTime(event?.occurredAt ?? job.sourceUpdatedAt)}`,
    event?.description ? `รายละเอียด: ${event.description}` : '',
    '',
    'ยอดปัจจุบันของงาน (ข้อมูลตัวอย่าง ไม่ใช่ยอดรายธุรกรรม):',
    `ยอดสุทธิที่อนุมัติ: ${formatCurrency(finance?.approvedNetAmount, finance?.currency)}`,
    `เงินโอนจริงรายเรือน: ${formatCurrency(finance?.cashTransferredAmount, finance?.currency)}`,
    `ภาษีหัก ณ ที่จ่าย: ${formatCurrency(finance?.withholdingTaxAmount, finance?.currency)}`,
    'ยอดที่ยังไม่ระบุไม่ถือเป็นศูนย์ และไม่ใช้ยอดรวมหลายเรือนเป็นยอดของเรือนนี้',
    '',
    'ข้อมูลทั้งหมดเป็นข้อมูลสมมติ ไม่มีข้อมูลผู้ซื้อหรือบัญชีธนาคารจริง',
    'ไฟล์นี้เป็น .txt ที่สร้างใน browser ไม่ใช่ PDF สัญญาจริงหรือสลิปธนาคาร',
  ].filter(Boolean).join('\n')
}

/** Saves a UTF-8 `.txt` summary of the demo evidence through a Blob download. */
export function downloadTextSample(attachment: DemoAttachment, event: TrackingEvent | null, job: TrackingJob) {
  const blob = new Blob(['﻿', buildSampleText(attachment, event, job)], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${job.trackingCode.replace(/[^a-zA-Z0-9-]/g, '-')}-${attachment.demoType}-sample.txt`
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
