import { BadgeCheck, FileText, ImageIcon, Link2, ReceiptText, ShieldCheck, Wrench, type LucideIcon } from 'lucide-react'

import type { AttachmentDemoType, AttachmentKind, TrackingAttachment } from '@/types/tracking'

/** Dialog and download title for each demo evidence type. */
export const evidenceTitles: Record<AttachmentDemoType, string> = {
  intake: 'ภาพรับฝากและบันทึกสภาพ',
  contract: 'เอกสารข้อตกลงยอดสุทธิผู้ฝาก',
  service: 'ภาพหลังซ่อมบำรุง',
  listing: 'ประกาศวางจำหน่าย',
  sale: 'รายละเอียดการขาย',
  settlement: 'ใบสรุปยอดผู้ฝากขาย',
  payout: 'รายละเอียดการจ่ายเงิน',
}

/** Timeline button label that opens each evidence type. */
export const evidenceActionLabels: Record<AttachmentDemoType, string> = {
  intake: 'ดูภาพรับฝาก',
  contract: 'ดูเอกสารข้อตกลง',
  service: 'ดูภาพหลังซ่อมบำรุง',
  listing: 'ดูข้อมูลประกาศ',
  sale: 'ดูรายละเอียดการขาย',
  settlement: 'ดูใบสรุปยอด',
  payout: 'ดูหลักฐานการจ่าย',
}

export const evidenceIcons: Record<AttachmentDemoType, LucideIcon> = {
  intake: ImageIcon,
  contract: FileText,
  service: Wrench,
  listing: Link2,
  sale: FileText,
  settlement: FileText,
  payout: ReceiptText,
}

/** Title, button label and icon for a real file, by the ERP's attachment Kind. */
const kindMeta: Record<AttachmentKind, { title: string; action: string; Icon: LucideIcon }> = {
  INTAKE: { title: 'ภาพรับฝากและบันทึกสภาพ', action: 'ดูภาพรับฝาก', Icon: ImageIcon },
  INSPECTION: { title: 'ผลตรวจสภาพ', action: 'ดูผลตรวจสภาพ', Icon: ShieldCheck },
  REPAIR: { title: 'บันทึกการซ่อมบำรุง', action: 'ดูบันทึกการซ่อม', Icon: Wrench },
  QC: { title: 'ผลตรวจคุณภาพ', action: 'ดูผลตรวจคุณภาพ', Icon: BadgeCheck },
  CONTRACT: { title: 'เอกสารข้อตกลง', action: 'ดูเอกสารข้อตกลง', Icon: FileText },
  OTHER: { title: 'เอกสารประกอบ', action: 'ดูเอกสาร', Icon: FileText },
}

/** A demo attachment, drawn from a built-in sample instead of a file. */
export type DemoAttachment = TrackingAttachment & { demoType: AttachmentDemoType }

export const isDemoAttachment = (attachment: TrackingAttachment): attachment is DemoAttachment => attachment.demoType !== undefined

export const evidenceTitle = (attachment: TrackingAttachment) =>
  attachment.demoType ? evidenceTitles[attachment.demoType] : kindMeta[attachment.kind].title

export const evidenceActionLabel = (attachment: TrackingAttachment) =>
  attachment.demoType ? evidenceActionLabels[attachment.demoType] : kindMeta[attachment.kind].action

export const evidenceIcon = (attachment: TrackingAttachment) =>
  attachment.demoType ? evidenceIcons[attachment.demoType] : kindMeta[attachment.kind].Icon
