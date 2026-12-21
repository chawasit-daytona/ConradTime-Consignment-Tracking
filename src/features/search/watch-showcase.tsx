import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

import { defineCopy, useCopy, useLanguage, type Language } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const copy = defineCopy({
  th: {
    label: 'นาฬิกาที่ดูแลโดย Conrad Time',
    instructions: 'เลื่อนซ้ายหรือขวา หรือกดปุ่มลูกศร เพื่อดูนาฬิกาเรือนอื่น',
  },
  en: {
    label: 'Watches cared for by Conrad Time',
    instructions: 'Swipe left or right, or use the arrow keys, to see other watches',
  },
})

const ROTATE_INTERVAL_MS = 10_000
/** Every watch is scaled so its opaque area fills this fraction of the frame height. */
const TARGET_HEIGHT = 0.8
/**
 * Neighbouring watches wait this far to the side (in % of the image width), so
 * a change reads as a fade that drifts in the swipe direction, not a full slide.
 */
const SLIDE_OFFSET_PCT = 30
/** A swipe longer than this (or 20% of the frame) changes the watch. */
const SWIPE_THRESHOLD_PX = 80
/** Dragging this fraction of the frame width fully cross-fades to the next watch. */
const FADE_DRAG_FRACTION = 0.4

interface ShowcaseWatch {
  src: string
  model: string
  alt: Record<Language, string>
  /**
   * Where the watch sits inside its transparent image, measured from pixels
   * with alpha > 230 so the soft studio shadow is ignored: centre offset from
   * the image centre in % (x, y) and height as a fraction of the image.
   */
  content: { x: number; y: number; height: number }
}

const watches: ShowcaseWatch[] = [
  {
    src: '/images/showcase/gmt-master-ii-blue-red.webp',
    model: 'GMT-Master II',
    alt: { th: 'Rolex GMT-Master II หน้าปัดสีน้ำเงิน ขอบสีน้ำเงินแดง สายโลหะ', en: 'Rolex GMT-Master II with a blue dial, blue and red bezel and steel bracelet' },
    content: { x: 2.92, y: -0.59, height: 0.79 },
  },
  {
    src: '/images/showcase/pearlmaster-39-everose-aubergine-diamond.webp',
    model: 'Pearlmaster 39',
    alt: { th: 'Rolex Pearlmaster 39 ตัวเรือนเอเวอโรสโกลด์ ขอบประดับเพชร หน้าปัดสีม่วงประดับเพชร', en: 'Rolex Pearlmaster 39 in Everose gold with a diamond-set bezel and diamond-set aubergine dial' },
    content: { x: 1.74, y: -0.68, height: 0.792 },
  },
  {
    src: '/images/showcase/sea-dweller.webp',
    model: 'Sea-Dweller',
    alt: { th: 'Rolex Sea-Dweller หน้าปัดสีดำ ขอบเซรามิกสีดำ สายโลหะ', en: 'Rolex Sea-Dweller with a black dial, black ceramic bezel and steel bracelet' },
    content: { x: 2.78, y: -0.77, height: 0.794 },
  },
  {
    src: '/images/showcase/date-steel-blue.png',
    model: 'Oyster Perpetual Date',
    alt: { th: 'Rolex Oyster Perpetual Date หน้าปัดสีน้ำเงิน สายโลหะ', en: 'Rolex Oyster Perpetual Date with a blue dial and steel bracelet' },
    content: { x: 1.81, y: 0.55, height: 0.767 },
  },
  {
    src: '/images/showcase/lady-datejust-steel-dark-grey.png',
    model: 'Lady-Datejust',
    alt: { th: 'Rolex Lady-Datejust หน้าปัดสีเทาเข้ม สาย Jubilee', en: 'Rolex Lady-Datejust with a dark grey dial on a Jubilee bracelet' },
    content: { x: 2.08, y: 2.05, height: 0.737 },
  },
  {
    src: '/images/showcase/datejust-31-steel-black-diamond.png',
    model: 'Datejust 31',
    alt: { th: 'Rolex Datejust 31 หน้าปัดสีดำประดับเพชร ขอบหยัก สาย Jubilee', en: 'Rolex Datejust 31 with a diamond-set black dial, fluted bezel and Jubilee bracelet' },
    content: { x: 1.72, y: 3.27, height: 0.712 },
  },
  {
    src: '/images/showcase/cosmograph-daytona-steel-black.webp',
    model: 'Cosmograph Daytona',
    alt: { th: 'Rolex Cosmograph Daytona หน้าปัดสีดำ ขอบเซรามิกสีดำ สายโลหะ', en: 'Rolex Cosmograph Daytona with a black dial, black ceramic bezel and steel bracelet' },
    content: { x: 3.33, y: -1.5, height: 0.808 },
  },
]

const count = watches.length
const wrap = (index: number) => (index + count) % count

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

interface Drag {
  pointerId: number
  startX: number
  width: number
}

/**
 * Hero showcase: one watch at a time floating on the page background. It moves
 * to the next watch every 10 seconds and can be swiped or dragged left/right,
 * or stepped with the arrow keys when focused. Rotation pauses while hovered,
 * keyboard-focused or dragged, and stays off for people who ask for reduced motion.
 * Images load only once they are the current watch or one of its neighbours.
 */
export function WatchShowcase({ className }: { className?: string }) {
  const t = useCopy(copy)
  const { language } = useLanguage()
  const [index, setIndex] = useState(0)
  const [dragX, setDragX] = useState<number | null>(null)
  const [dragWidth, setDragWidth] = useState(1)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [reducedMotion] = useState(prefersReducedMotion)
  const [loaded, setLoaded] = useState(() => new Set([0, 1, count - 1]))
  const drag = useRef<Drag | null>(null)

  const dragging = dragX !== null
  const autoRotate = !reducedMotion && !hovered && !focused && !dragging
  const step = (direction: 1 | -1) => setIndex((current) => wrap(current + direction))

  // Restarting the timer on every change gives each watch a full interval.
  useEffect(() => {
    if (!autoRotate) return
    const timer = window.setTimeout(() => setIndex((current) => wrap(current + 1)), ROTATE_INTERVAL_MS)
    return () => window.clearTimeout(timer)
  }, [autoRotate, index])

  useEffect(() => {
    setLoaded((current) => {
      const nearby = [index, wrap(index + 1), wrap(index - 1)]
      return nearby.every((watchIndex) => current.has(watchIndex)) ? current : new Set([...current, ...nearby])
    })
  }, [index])

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const width = event.currentTarget.getBoundingClientRect().width
    drag.current = { pointerId: event.pointerId, startX: event.clientX, width }
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragWidth(width)
    setDragX(0)
  }

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return
    setDragX(event.clientX - drag.current.startX)
  }

  const endDrag = (event: PointerEvent<HTMLDivElement>, cancelled = false) => {
    const current = drag.current
    if (current?.pointerId !== event.pointerId) return
    const distance = event.clientX - current.startX
    const threshold = Math.min(SWIPE_THRESHOLD_PX, current.width * 0.2)
    if (!cancelled && distance <= -threshold) step(1)
    else if (!cancelled && distance >= threshold) step(-1)
    drag.current = null
    setDragX(null)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight') step(1)
    else if (event.key === 'ArrowLeft') step(-1)
    else return
    event.preventDefault()
  }

  const dx = dragX ?? 0
  const progress = Math.min(Math.abs(dx) / (dragWidth * FADE_DRAG_FRACTION), 1)

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t.label}
      className={cn('flex flex-col items-center gap-4 sm:gap-6', className)}
    >
      <div
        tabIndex={0}
        aria-label={t.instructions}
        aria-live={autoRotate ? 'off' : 'polite'}
        // The watch fills the middle 80% of the frame's height (TARGET_HEIGHT). From lg the frame rises
        // into the row above by a little less than that top tenth, so the top of the watch meets the
        // top of the heading's letters beside it (they sit below the top of their tall line).
        className="relative h-[300px] w-full cursor-grab touch-pan-y overflow-hidden rounded-2xl outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/40 active:cursor-grabbing sm:h-[440px] lg:-mt-7 xl:h-[480px]"
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={(event) => endDrag(event)}
        onPointerCancel={(event) => endDrag(event, true)}
        onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovered(true) }}
        onPointerLeave={() => setHovered(false)}
        // Only keyboard focus pauses rotation; a click or tap also focuses the frame.
        onFocus={(event) => setFocused(event.currentTarget.matches(':focus-visible'))}
        onBlur={() => setFocused(false)}
        onKeyDown={onKeyDown}
      >
        {/* Absolutely placed so the images never set the frame height; the row and breakpoints do. */}
        <div className="absolute inset-0 grid animate-float grid-cols-1 grid-rows-1 place-items-center">
          {watches.map((watch, watchIndex) => {
            if (!loaded.has(watchIndex)) return null

            const offset = wrap(watchIndex - index)
            // Current watch in the middle, previous on the left, everything else waits on the right.
            const slot = offset === 0 ? 0 : offset === count - 1 ? -1 : 1
            // While dragging, the current watch follows the finger and fades out, and only the
            // immediate neighbour on the side being revealed fades in, drifting toward the centre.
            const incoming = (offset === 1 && dx < 0) || (offset === count - 1 && dx > 0)
            const opacity = slot === 0 ? 1 - progress : incoming ? progress : 0
            const shiftX = slot === 0
              ? `${dx}px`
              : `${slot * SLIDE_OFFSET_PCT * (incoming ? 1 - progress : 1)}%`
            const scale = TARGET_HEIGHT / watch.content.height

            return (
              <img
                key={watch.src}
                src={watch.src}
                alt={slot === 0 ? watch.alt[language] : ''}
                aria-hidden={slot !== 0}
                draggable={false}
                fetchPriority={watchIndex === 0 ? 'high' : 'low'}
                decoding="async"
                style={{
                  opacity,
                  scale: `${slot === 0 ? scale : scale * 0.96}`,
                  translate: `calc(${shiftX} - ${watch.content.x * scale}%) ${-watch.content.y * scale}%`,
                }}
                className={cn(
                  'pointer-events-none col-start-1 row-start-1 h-full min-h-0 w-auto max-w-none object-contain',
                  !dragging && 'transition-[opacity,translate,scale] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]',
                )}
              />
            )
          })}
        </div>
      </div>

      <div className="text-center" aria-hidden="true">
        <p className="text-[11px] tracking-[0.3em] text-bronze">ROLEX</p>
        <p className="mt-1 font-heading text-xl tracking-[0.12em] text-navy uppercase">{watches[index]!.model}</p>
      </div>
    </section>
  )
}
