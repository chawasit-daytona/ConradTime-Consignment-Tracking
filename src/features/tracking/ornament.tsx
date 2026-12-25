import { cn } from '@/lib/utils'

/** A short gold rule, a diamond and a hairline: the divider under the tracking page's headings. Bronze on the satin, pale gold in a navy panel. */
export function Ornament({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('flex items-center gap-3', className)}>
      <span className="h-px w-14 shrink-0 bg-accent-foreground" />
      <span className="size-[7px] shrink-0 rotate-45 bg-accent-foreground" />
      <span className="h-px flex-1 bg-accent-foreground/25" />
    </div>
  )
}
