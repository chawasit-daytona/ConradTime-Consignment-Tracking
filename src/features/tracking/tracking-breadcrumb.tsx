import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'

/**
 * Where you are: home, the search, then this job by its Tracking code. Phones
 * keep only the last crumb, so the row still fits beside the button for
 * another job: the logo leads home and the menu to the search.
 */
export function TrackingBreadcrumb({ trackingCode, className }: { trackingCode: string; className?: string }) {
  return (
    <nav aria-label="breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground sm:text-sm">
        <li className="max-sm:hidden"><Link to="/" className="hover:text-foreground">หน้าแรก</Link></li>
        <li aria-hidden="true" className="max-sm:hidden"><ChevronRight size={14} /></li>
        <li className="max-sm:hidden"><Link to="/#tracking-form" className="hover:text-foreground">ค้นหาฝากขาย</Link></li>
        <li aria-hidden="true" className="max-sm:hidden"><ChevronRight size={14} /></li>
        <li aria-current="page" className="text-foreground">
          ติดตามฝากขาย <span className="ms-0.5 font-semibold tracking-[0.04em] whitespace-nowrap tabular-nums">{trackingCode}</span>
        </li>
      </ol>
    </nav>
  )
}
