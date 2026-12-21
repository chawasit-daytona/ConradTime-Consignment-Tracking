import type { StageKey, StageState } from '@/types/tracking'

/** Name of each main stage, as the progress bar shows it, in stage order. */
export const stageLabels: Record<StageKey, string> = {
  INSPECTION: 'ตรวจสอบ',
  AGREEMENT: 'เอกสารข้อตกลง',
  SERVICE: 'บริการซ่อมบำรุง',
  LISTING: 'วางจำหน่าย',
  SALE: 'ขาย',
  PAYOUT: 'จ่ายผู้ฝาก',
}

/** What the progress bar shows in place of a skipped stage's name. */
export const skippedStageLabels: Partial<Record<StageKey, string>> = {
  SERVICE: 'ไม่ต้องซ่อม',
}

/** Each state in words, for screen readers. */
export const stageStateNames: Record<StageState, string> = {
  DONE: 'เสร็จแล้ว',
  CURRENT: 'กำลังดำเนินการ',
  SKIPPED: 'ข้าม ไม่จำเป็นสำหรับงานนี้',
  UPCOMING: 'ยังไม่ถึง',
}
