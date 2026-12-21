import { useEffect, useId, useRef, useState } from 'react'
import { ArrowUpRight, Info } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { defineCopy, StableText, useCopy } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const copy = defineCopy({
  th: {
    label: 'ดูตัวอย่างก่อนใช้งาน',
    body: 'ต้องการเปิดงานตัวอย่างเพื่อดูหน้าติดตามฝากขายได้เลย และข้อมูลทั้งหมดเป็นข้อมูลสมมติ',
    open: 'เปิดตัวอย่าง',
  },
  en: {
    label: 'See a sample first',
    body: 'Open a sample job to see the tracking page. All its details are made up.',
    open: 'Open sample',
  },
})

/**
 * The "i" after the Tracking ID label: pressing it drops a short note about
 * trying a sample job first, with the button that opens one. The note comes
 * right after the "i" in the page order, so Tab reaches its button; it closes
 * on Escape (focus goes back to the "i"), and when a press or focus lands
 * outside it. It hangs from the nearest positioned ancestor, the label's row.
 */
export function SampleInfo({ onOpenSample }: { onOpenSample: () => void }) {
  const t = useCopy(copy)
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    const closeIfOutside = (event: Event) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', closeIfOutside)
    document.addEventListener('focusin', closeIfOutside)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', closeIfOutside)
      document.removeEventListener('focusin', closeIfOutside)
    }
  }, [open])

  return (
    <div ref={rootRef} className="flex">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t.label}
        onClick={() => setOpen(!open)}
        // The pseudo-element makes the small icon easier to press on a phone.
        className="relative flex size-5 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors outline-none after:absolute after:-inset-2.5 hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40 aria-expanded:text-foreground"
      >
        <Info className="size-4" aria-hidden="true" />
      </button>

      <div
        id={panelId}
        className={cn(
          'absolute top-full left-0 z-20 mt-2 w-full max-w-sm space-y-3 rounded-2xl border border-black/10 bg-white p-4 shadow-[0_18px_40px_-24px_rgb(12_35_64/0.35)] transition-[opacity,transform,visibility] duration-200 motion-reduce:transition-none',
          open ? 'visible translate-y-0 opacity-100' : 'invisible -translate-y-1 opacity-0',
        )}
      >
        <StableText copy={copy} pick={(c) => c.body} className="text-sm leading-relaxed text-muted-foreground" />
        <Button
          variant="outline"
          size="sm"
          className="rounded-full px-4"
          onClick={() => { setOpen(false); onOpenSample() }}
        >
          <StableText inline copy={copy} pick={(c) => <span className="inline-flex items-center gap-1.5">{c.open} <ArrowUpRight aria-hidden="true" /></span>} />
        </Button>
      </div>
    </div>
  )
}
