import { useState } from 'react'
import type { CSSProperties, MouseEvent } from 'react'
import { X } from 'lucide-react'

import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

interface Place {
  /** Degrees the print is turned. */
  turn: number
  /** How far it is pushed off the middle, as a share of its own width and height. */
  x: number
  y: number
}

/**
 * Where each print lies, the one on top first: `pile` at rest, loosely
 * stacked, and `spread` while the pointer is over the pile or the keyboard is
 * in it, pushed apart so every print shows. Uneven on purpose, like prints
 * dropped on a table and then slid apart by hand. They go less far to the
 * left than to the right: on a tablet the pile sits near the screen's edge.
 */
const PLACES: { pile: Place; spread: Place }[] = [
  { pile: { turn: -2, x: 0, y: 0 }, spread: { turn: 4, x: 40, y: 17 } },
  { pile: { turn: 6, x: 10, y: -3 }, spread: { turn: -6, x: -25, y: 12 } },
  { pile: { turn: -8, x: -10, y: 3 }, spread: { turn: 7, x: 29, y: -21 } },
  { pile: { turn: 11, x: 6, y: 6 }, spread: { turn: -9, x: -17, y: -18 } },
  { pile: { turn: -5, x: -5, y: -6 }, spread: { turn: 2, x: 7, y: -30 } },
]

const at = ({ turn, x, y }: Place) => `translate(calc(-50% + ${x}%), calc(-50% + ${y}%)) rotate(${turn}deg)`

interface WatchPhotosProps {
  images: string[]
  /** What the pictures show. */
  alt: string
  className?: string
}

/**
 * The watch's pictures as a loose pile of prints. With a pointer over the
 * pile (or the keyboard on it) the prints slide apart, so each one shows.
 * Pressing the pile, on any print, lays every picture out large at once, on
 * a dark table over the page; a touch screen has no hover, so there a tap
 * does it. The pile is one button: every print does the same thing. No more
 * prints are laid out than the pile has places.
 */
export function WatchPhotos({ images, alt, className }: WatchPhotosProps) {
  const photos = images.slice(0, PLACES.length)
  const count = photos.length
  const [open, setOpen] = useState(false)

  return (
    <figure
      className={cn(
        // The pad around the pile keeps the pointer "over" it at the very edge, where a print slides away from under it.
        "group relative mx-auto aspect-[1/1.14] w-full max-w-[12.5rem] before:absolute before:-inset-3 before:content-[''] sm:max-w-none",
        // Above what is beside it while the prints are apart.
        'hover:z-20 has-[:focus-visible]:z-20',
        className,
      )}
    >
      {/* Only the prints take the pointer, not the gaps between them. */}
      <button type="button" aria-haspopup="dialog" className="group/pile pointer-events-none absolute inset-0 block outline-none" onClick={() => setOpen(true)}>
        {photos.map((src, index) => {
          const place = PLACES[index]!
          return (
            <span
              key={`${index}:${src}`}
              className={cn(
                'pointer-events-auto absolute top-1/2 left-1/2 z-(--layer) block aspect-[4/5] w-[76%] cursor-pointer rounded-[16px] border-[4px] border-white bg-white shadow-[0_0_0_1px_rgb(15_28_50/0.07),0_22px_44px_-14px_rgb(15_28_50/0.42)] [transform:var(--pile)]',
                'transition-[transform,scale] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-focus-visible/pile:ring-[3px] group-focus-visible/pile:ring-ring/60 motion-reduce:transition-none',
                // The print under the pointer comes forward, so all of it shows.
                count > 1 && 'group-hover:[transform:var(--spread)] group-has-[:focus-visible]:[transform:var(--spread)] hover:z-10 hover:scale-[1.04]',
              )}
              style={{
                '--layer': count - index,
                '--pile': at(place.pile),
                '--spread': at(place.spread),
                // The prints leave one after another, the top one first.
                transitionDelay: `${index * 30}ms`,
              } as CSSProperties}
            >
              <img src={src} alt={index === 0 ? alt : ''} draggable={false} className="size-full rounded-[12px] object-cover" />
            </span>
          )
        })}
        <span className="sr-only">{count > 1 ? `ดูรูปทั้ง ${count} รูป` : 'ดูรูปขนาดใหญ่'}</span>
      </button>
      <figcaption
        className={cn(
          'pointer-events-none absolute bottom-0 left-1/2 z-10 -translate-x-1/2 rounded-full bg-navy-deep/70 px-3 py-0.5 text-xs whitespace-nowrap text-white/90 tabular-nums transition-opacity duration-200',
          // Out of the way while the prints are apart.
          count > 1 && 'group-hover:opacity-0 group-has-[:focus-visible]:opacity-0',
        )}
      >
        ภาพประกอบ{count > 1 && ` · ${count} รูป`}
      </figcaption>

      <Dialog open={open} onOpenChange={setOpen}>
        {open && <PhotoTable photos={photos} alt={alt} onClose={() => setOpen(false)} />}
      </Dialog>
    </figure>
  )
}

/** A print's place on the table: its left and top edges and its width as shares of the table's own, and its turn in degrees. */
export interface TablePlace {
  left: number
  top: number
  width: number
  turn: number
}

/** A table for some prints: its shape (width over height) and where each print lies on it. */
export interface Table {
  shape: number
  places: TablePlace[]
}

// The table is measured in prints: one print is 1 wide.
/** A print is 4:5. */
const PRINT_HEIGHT = 1.25
/** Room round the prints for the corners of one that is turned. */
const EDGE = { x: 0.07, y: 0.06 }
/** From one print to the next along a row, and from one row to the next. */
const STEP = { x: 1.03, y: 1.27 }
/** How far down its row a print may lie. */
const DROP = 0.18
/** With one print to a row, they step to the side by turns and each row comes up over the last. */
const ONE_TO_A_ROW = { sidestep: 0.3, rowStep: 1.12 }

/** How each print lands, the first one first: its turn in degrees and how far down its row it lies (0 to 1). */
const LANDINGS = [
  { turn: -5, drop: 0.8 },
  { turn: 3.5, drop: 0.05 },
  { turn: -3, drop: 1 },
  { turn: 6, drop: 0.2 },
  { turn: -4, drop: 0.55 },
]

/**
 * Lays `count` prints out as if dealt onto a table, `perRow` to a row: each
 * turned a little and no two level, a short last row in the middle. Every
 * measure is a share of the table's own size, so the whole layout scales
 * with whatever room the screen has.
 */
export function tableOf(count: number, perRow: number): Table {
  const rows = Math.ceil(count / perRow)
  const alone = count === 1
  const oneToARow = perRow === 1 && !alone
  const sidestep = oneToARow ? ONE_TO_A_ROW.sidestep : 0
  const rowStep = oneToARow ? ONE_TO_A_ROW.rowStep : STEP.y
  const drop = perRow === 1 ? 0 : DROP
  const width = 2 * EDGE.x + (perRow - 1) * STEP.x + 1 + sidestep
  const height = 2 * EDGE.y + (rows - 1) * rowStep + PRINT_HEIGHT + drop
  const places = Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / perRow)
    const column = index - row * perRow
    const inRow = Math.min(perRow, count - row * perRow)
    const landing = LANDINGS[index % LANDINGS.length]!
    return {
      left: (EDGE.x + ((perRow - inRow) * STEP.x) / 2 + column * STEP.x + (index % 2) * sidestep) / width,
      top: (EDGE.y + row * rowStep + landing.drop * drop) / height,
      width: 1 / width,
      // One print alone lies as the top of the pile does.
      turn: alone ? PLACES[0]!.pile.turn : landing.turn,
    }
  })
  return { shape: width / height, places }
}

const percent = (share: number) => `${(share * 100).toFixed(2)}%`

/**
 * Every picture at once, large, dealt onto a dark table over the page: in
 * one row on a screen wider than it is tall, and two to a row on one taller
 * than it is wide (one to a row when there are only two). The table takes
 * the width the screen gives it, or less when the prints would then be
 * taller than the screen. It closes from its button, the Escape key, or a
 * press anywhere that is not a print.
 */
function PhotoTable({ photos, alt, onClose }: { photos: string[]; alt: string; onClose: () => void }) {
  const count = photos.length
  const tall = tableOf(count, count > 2 ? 2 : 1)
  const wide = tableOf(count, count)
  const onBareTable = (event: MouseEvent) => {
    if (event.target === event.currentTarget) onClose()
  }

  return (
    <DialogContent
      showCloseButton={false}
      className="w-[min(calc(100vw-2rem),34rem,calc((100dvh-8rem)*var(--tall-shape)))] max-w-none gap-3 border-0 bg-transparent p-0 shadow-none landscape:w-[min(calc(100vw-4rem),80rem,calc((100dvh-8rem)*var(--wide-shape)))]"
      style={{ '--tall-shape': tall.shape.toFixed(4), '--wide-shape': wide.shape.toFixed(4) } as CSSProperties}
    >
      <div className="flex items-center justify-between gap-4 text-white" onClick={onBareTable}>
        <DialogTitle className="font-sans text-[15px] leading-normal font-semibold">
          ภาพประกอบ{count > 1 && <span className="font-normal text-white/70"> · {count} รูป</span>}
        </DialogTitle>
        <DialogClose className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-white/30 bg-white/10 ps-4 pe-3 text-sm font-medium outline-none hover:bg-white/20 focus-visible:ring-[3px] focus-visible:ring-white/70">
          ปิด <X size={16} aria-hidden="true" />
        </DialogClose>
      </div>
      <DialogDescription className="sr-only">{alt}</DialogDescription>
      <ul className="relative aspect-(--tall-shape) w-full landscape:aspect-(--wide-shape)" onClick={onBareTable}>
        {photos.map((src, index) => {
          const [onTall, onWide] = [tall.places[index]!, wide.places[index]!]
          return (
            <li
              key={`${index}:${src}`}
              className="absolute top-(--tall-top) left-(--tall-left) w-(--tall-width) rotate-(--turn) animate-print-land motion-reduce:animate-none landscape:top-(--wide-top) landscape:left-(--wide-left) landscape:w-(--wide-width)"
              style={{
                '--tall-left': percent(onTall.left),
                '--tall-top': percent(onTall.top),
                '--tall-width': percent(onTall.width),
                '--wide-left': percent(onWide.left),
                '--wide-top': percent(onWide.top),
                '--wide-width': percent(onWide.width),
                '--turn': `${onWide.turn}deg`,
                // Dealt one after another.
                animationDelay: `${index * 60}ms`,
              } as CSSProperties}
            >
              <img
                src={src}
                alt={count > 1 ? `${alt} รูปที่ ${index + 1} จาก ${count}` : alt}
                draggable={false}
                className="block aspect-[4/5] w-full rounded-[18px] border-[5px] border-white bg-white object-cover shadow-[0_0_0_1px_rgb(15_28_50/0.1),0_30px_54px_-18px_rgb(0_0_0/0.7)] select-none sm:border-[6px]"
              />
            </li>
          )
        })}
      </ul>
    </DialogContent>
  )
}
