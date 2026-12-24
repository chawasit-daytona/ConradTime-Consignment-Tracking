import { cn } from '@/lib/utils'

/** A short gold rule, a diamond and a hairline: the divider under the tracking page's headings. */
export function Ornament({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('flex items-center gap-3', className)}>
      <span className="h-px w-14 shrink-0 bg-gold-light" />
      <span className="size-[7px] shrink-0 rotate-45 bg-gold-light" />
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}
