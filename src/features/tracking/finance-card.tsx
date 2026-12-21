import { Banknote, Clock3 } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatAmount } from '@/lib/format'
import type { TrackingFinance, TrackingJob } from '@/types/tracking'

/**
 * Per-watch finance summary, combining the headline and pending status badge of
 * blocks.so `stats-14` with the divided rows of `stats-15` (MIT). A null cash
 * or WHT amount is "not specified", never zero. It spans the page, so from lg
 * the headline amount sits beside the breakdown.
 */
export function FinanceCard({ job, finance }: { job: TrackingJob; finance: TrackingFinance }) {
  // Paid as part of a settlement that may cover several watches, with no share set for this one.
  const paidAsWhole = finance.liabilityStatus === 'CLOSED' && finance.allocationStatus === 'UNALLOCATED'

  return (
    <Card className="gap-5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Banknote className="size-[18px] text-gold" aria-hidden="true" /> สรุปยอดของเรือนนี้
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-x-12 lg:space-y-0">
        <div className="lg:row-span-2">
          <p className="text-xs text-muted-foreground">ยอดสุทธิที่อนุมัติ</p>
          <p className="mt-1 flex items-baseline gap-1.5 font-heading text-4xl tracking-tight text-bronze tabular-nums">
            <span className="font-sans text-xl font-normal">฿</span>
            {formatAmount(finance.approvedNetAmount)}
          </p>
          {finance.liabilityStatus !== 'CLOSED' && (
            <Badge variant="accent" className="mt-3">
              <Clock3 aria-hidden="true" />
              {finance.liabilityStatus === null ? 'รอตรวจสอบยอดจ่าย' : 'อยู่ระหว่างดำเนินการจ่าย'}
            </Badge>
          )}
        </div>

        <ul role="list" className="divide-y border-y text-sm">
          <li className="flex items-center justify-between gap-4 py-3">
            <span className="text-muted-foreground">ยอดโอนที่จัดสรรให้เรือนนี้</span>
            <span className="text-right font-medium text-foreground tabular-nums">
              {finance.cashTransferredAmount !== null ? `฿${formatAmount(finance.cashTransferredAmount)}`
                : paidAsWhole ? 'จ่ายรวมทั้งใบสรุปยอด' : 'ยังไม่ได้แยกยอด'}
            </span>
          </li>
          {finance.withholdingTaxAmount !== null && (
            <li className="flex items-center justify-between gap-4 py-3">
              <span className="text-muted-foreground">ภาษีหัก ณ ที่จ่าย</span>
              <span className="text-right font-medium text-foreground tabular-nums">฿{formatAmount(finance.withholdingTaxAmount)}</span>
            </li>
          )}
        </ul>

        <div className="space-y-1.5 text-xs text-muted-foreground lg:col-start-2 lg:mt-4">
          {job.statusReason && <p className="text-accent-foreground">อยู่ระหว่างตรวจสอบยอดจ่ายหลังปรับปรุงรายการ</p>}
          {paidAsWhole && <p>ร้านโอนยอดรวมตามใบสรุปยอดที่อาจรวมหลายเรือน จึงไม่แสดงยอดโอนแยกของเรือนนี้</p>}
          {job.isDemo && <p>ยอดเงินและรายการทั้งหมดเป็นข้อมูลตัวอย่าง</p>}
        </div>
      </CardContent>
    </Card>
  )
}
