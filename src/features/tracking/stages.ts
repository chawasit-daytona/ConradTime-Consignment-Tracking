import type { StageKey, StageState, TrackingJob } from '@/types/tracking'

/** Name of each main stage, as the stage track and the timeline show it, in stage order. */
export const stageLabels: Record<StageKey, string> = {
  INSPECTION: 'ตรวจสอบ',
  AGREEMENT: 'เอกสารข้อตกลง',
  SERVICE: 'บริการซ่อมบำรุง',
  LISTING: 'วางจำหน่าย',
  SALE: 'ขาย',
  PAYOUT: 'จ่ายผู้ฝาก',
}

/** Each stage's number as the page writes it, like the indices of a dial. */
export const stageNumerals: Record<StageKey, string> = {
  INSPECTION: 'I',
  AGREEMENT: 'II',
  SERVICE: 'III',
  LISTING: 'IV',
  SALE: 'V',
  PAYOUT: 'VI',
}

/** What the stage track shows in place of a skipped stage's name. */
export const skippedStageLabels: Partial<Record<StageKey, string>> = {
  SERVICE: 'ไม่ต้องซ่อม',
}

/** Wording for a stage still to come, where its name would promise too much: not every watch needs a repair. */
const nextStageLabels: Partial<Record<StageKey, string>> = {
  SERVICE: 'ดูแลให้นาฬิกาพร้อมขาย',
}

/** Each state in words, for screen readers. */
export const stageStateNames: Record<StageState, string> = {
  DONE: 'เสร็จแล้ว',
  CURRENT: 'กำลังดำเนินการ',
  SKIPPED: 'ข้าม ไม่จำเป็นสำหรับงานนี้',
  UPCOMING: 'ยังไม่ถึง',
}

/** The furthest stage the job has reached, and the name of the one after it (null once finished or handed back). */
export function stageProgress({ milestones, currentStatus }: Pick<TrackingJob, 'milestones' | 'currentStatus'>) {
  const upcoming = milestones.findIndex(({ state }) => state === 'UPCOMING')
  const reachedIndex = Math.max(0, upcoming === -1 ? milestones.length - 1 : upcoming - 1)
  const next = currentStatus === 'RETURNED' ? undefined : milestones[upcoming]?.key
  return { reachedIndex, next: next ? nextStageLabels[next] ?? stageLabels[next] : null }
}
