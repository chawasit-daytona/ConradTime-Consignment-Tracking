import { Check, ShieldCheck, Wrench } from 'lucide-react'

import type { TrackingAttachment, TrackingJob } from '@/types/tracking'

/** Caption, heading and notes for each kind of photo evidence; all of it is sample text. */
const photoEvidence = {
  intake: {
    caption: 'ภาพประกอบตัวอย่าง · ไม่ใช่ภาพรับฝากของจริง',
    Icon: ShieldCheck,
    heading: 'บันทึกสภาพตอนรับฝาก',
    notes: [
      'ตัวเรือนและสายมีร่องรอยการใช้งานเล็กน้อยตามภาพประกอบ',
      'หน้าปัดและกระจกอยู่ในสภาพเรียบร้อยสำหรับชุดข้อมูลตัวอย่าง',
      'บันทึกอุปกรณ์และผลตรวจไว้ในงานรับฝากตัวอย่างแล้ว',
    ],
  },
  service: {
    caption: 'ภาพประกอบตัวอย่าง · ไม่ใช่ภาพหลังซ่อมของจริง',
    Icon: Wrench,
    heading: 'งานซ่อมบำรุงที่ทำ',
    notes: [
      'ล้างเครื่อง หยอดน้ำมัน และตั้งความเที่ยงตรงตามมาตรฐานผู้ผลิต',
      'เปลี่ยนซีลกันน้ำและทดสอบแรงดันผ่าน',
      'ขัดเงาตัวเรือนและสายตามสภาพ รายการทั้งหมดเป็นข้อมูลสมมติ',
    ],
  },
} as const

/** A photo of the watch with the notes that go with it: taken in for consignment, or after its service. */
export function PhotoPreview({ job, attachment, kind }: { job: TrackingJob; attachment: TrackingAttachment; kind: keyof typeof photoEvidence }) {
  const watchName = `${job.watch.brand} ${job.watch.model}`
  const { caption, Icon, heading, notes } = photoEvidence[kind]

  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-2xl bg-muted">
        <img
          src={attachment.assetUrl || '/images/watch-editorial.jpg'}
          alt={`ภาพนาฬิกาตัวอย่าง ${watchName} สำหรับทดลองดูหลักฐาน`}
          className="aspect-[16/10] w-full object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-deep/80 to-transparent px-5 pt-14 pb-5 text-white">
          <p className="text-xs tracking-wide text-white/75">{caption}</p>
          <p className="mt-1 text-lg font-medium">{watchName}</p>
        </div>
      </div>

      <div className="rounded-2xl border bg-card p-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Icon className="size-4 text-bronze" aria-hidden="true" /> {heading}
        </h3>
        <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
          {notes.map((note) => (
            <li className="flex items-start gap-2.5" key={note}>
              <Check className="mt-1 size-3.5 shrink-0 text-bronze" aria-hidden="true" /> {note}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
