import { ArrowUpRight, Link2 } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import type { TrackingJob } from '@/types/tracking'

/** In-app sample listing. No external listing URL is generated for the demo. */
export function ListingPreview({ job }: { job: TrackingJob }) {
  const watchName = `${job.watch.brand} ${job.watch.model}`

  return (
    <article className="overflow-hidden rounded-2xl border bg-card">
      <div className="relative">
        <img
          src="/images/watch-editorial.jpg"
          alt={`ภาพประกอบประกาศตัวอย่าง ${watchName}`}
          className="aspect-video w-full object-cover"
        />
        <Badge variant="outline" className="absolute top-4 left-4 rounded-full border-0 bg-white/95 px-3 py-1.5 shadow-sm">
          <Link2 aria-hidden="true" /> ประกาศตัวอย่าง
        </Badge>
      </div>

      <div className="p-5 sm:p-6">
        <p className="text-[11px] font-medium tracking-[0.18em] text-bronze uppercase">Conrad Time collection</p>
        <h3 className="mt-2 font-heading text-2xl tracking-[0.06em] text-navy uppercase">{watchName}</h3>
        <p className="mt-2 text-sm text-muted-foreground">Reference {job.watch.reference} · {job.watch.serialMasked}</p>
        <div className="mt-5 flex items-start gap-3 rounded-xl bg-muted p-4">
          <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-bronze" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-muted-foreground">
            นี่คือหน้าประกาศสำหรับทดลองดูข้อมูล เมื่อเชื่อมระบบจริง ปุ่มประกาศจะเปิดเฉพาะลิงก์ที่ร้านอนุญาต
          </p>
        </div>
      </div>
    </article>
  )
}
