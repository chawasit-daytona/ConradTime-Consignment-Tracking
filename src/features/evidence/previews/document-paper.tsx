import type { ReactNode } from 'react'
import { FileText } from 'lucide-react'

import { Brand } from '@/components/layout/brand'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { TrackingJob } from '@/types/tracking'

/** Label/value row in the divided-list style of blocks.so `stats-15` (MIT). */
export function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <dt className="shrink-0 text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm leading-relaxed font-medium text-foreground tabular-nums sm:text-right">{children}</dd>
    </div>
  )
}

export function InfoList({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn('divide-y divide-border', className)}>{children}</dl>
}

export function WatchIdentity({ job }: { job: TrackingJob }) {
  return (
    <>
      <InfoRow label="นาฬิกา">{job.watch.brand} {job.watch.model}</InfoRow>
      <InfoRow label="Reference">{job.watch.reference}</InfoRow>
      <InfoRow label="Serial No.">{job.watch.serialMasked}</InfoRow>
    </>
  )
}

/** Short document number such as `CS-DEMO-DEMA-2345`. */
export function demoDocumentNumber(prefix: string, job: TrackingJob) {
  return `${prefix}-DEMO-${job.trackingCode.replace(/^CT-/, '')}`
}

function DemoWatermark() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden select-none">
      <span className="-rotate-[22deg] text-5xl font-semibold tracking-[0.12em] whitespace-nowrap text-navy/[0.045] sm:text-7xl">
        SAMPLE · ตัวอย่าง
      </span>
    </div>
  )
}

/** Paper-style frame shared by the contract, sale and finance previews. */
export function DocumentPaper({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <article className="relative isolate overflow-hidden rounded-2xl border bg-card p-5 shadow-xs sm:p-8">
      <DemoWatermark />
      <div className="relative z-10">
        <div className="flex flex-wrap items-start justify-between gap-5 border-b pb-6">
          <div>
            <Brand />
            <p className="mt-2 text-[10px] tracking-[0.24em] text-bronze">CONSIGNMENT SERVICE</p>
          </div>
          <Badge variant="outline" className="border-bronze/30 tracking-wider text-accent-foreground">SAMPLE</Badge>
        </div>

        <div className="mt-6 mb-4">
          <h3 className="text-lg font-semibold text-foreground">{title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{subtitle}</p>
        </div>

        {children}

        <div className="mt-7 flex items-start gap-2 border-t border-dashed pt-4 text-xs leading-relaxed text-muted-foreground">
          <FileText className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <p>เอกสาร HTML ตัวอย่างสำหรับทดลองหน้าเว็บ ข้อมูลและยอดเงินทั้งหมดเป็นข้อมูลสมมติ</p>
        </div>
      </div>
    </article>
  )
}
