import { useState } from 'react'

import { cn } from '@/lib/utils'

/**
 * Where each photograph of the pile lies, the one on top first: how far it is
 * turned, and how far it is pushed off the middle (a share of its own size).
 * Uneven on purpose, like prints dropped on a table.
 */
const PILE = [
  { turn: -2, x: 0, y: 0 },
  { turn: 6, x: 10, y: -3 },
  { turn: -8, x: -10, y: 3 },
  { turn: 11, x: 6, y: 6 },
  { turn: -5, x: -5, y: -6 },
]

interface WatchPhotosProps {
  images: string[]
  /** What the photograph on top shows. */
  alt: string
  className?: string
}

/**
 * The watch's pictures as a loose pile of prints, fanned out and overlapping.
 * Pressing a print underneath brings it to the top; pressing the top one
 * brings the next. One picture alone is a single print, slightly turned.
 * No more prints are laid out than the pile has places.
 */
export function WatchPhotos({ images, alt, className }: WatchPhotosProps) {
  const photos = images.slice(0, PILE.length)
  const [top, setTop] = useState(0)
  const count = photos.length

  return (
    <figure className={cn('relative mx-auto aspect-[1/1.14] w-full max-w-[12.5rem] sm:max-w-none', className)}>
      {photos.map((src, index) => {
        // 0 for the print on top, then down the pile in order.
        const depth = (index - top + count) % count
        const place = PILE[depth]!
        const print = (
          <img
            src={src}
            alt={depth === 0 ? alt : ''}
            draggable={false}
            className="size-full rounded-[12px] object-cover"
          />
        )
        const frame = cn(
          'absolute top-1/2 left-1/2 block aspect-[4/5] w-[76%] rounded-[16px] border-[4px] border-white bg-white shadow-[0_0_0_1px_rgb(15_28_50/0.07),0_22px_44px_-14px_rgb(15_28_50/0.42)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
          count > 1 && 'cursor-pointer outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60',
        )
        const style = {
          zIndex: count - depth,
          transform: `translate(calc(-50% + ${place.x}%), calc(-50% + ${place.y}%)) rotate(${place.turn}deg)`,
        }
        return count > 1 ? (
          <button
            key={src}
            type="button"
            className={frame}
            style={style}
            aria-label={depth === 0 ? 'ดูรูปถัดไป' : `ดูรูปที่ ${index + 1} จาก ${count}`}
            onClick={() => setTop(depth === 0 ? (top + 1) % count : index)}
          >
            {print}
          </button>
        ) : (
          <div key={src} className={frame} style={style}>{print}</div>
        )
      })}
      <figcaption className="absolute bottom-0 left-1/2 z-10 -translate-x-1/2 rounded-full bg-navy-deep/70 px-3 py-0.5 text-xs whitespace-nowrap text-white/90 tabular-nums">
        ภาพประกอบ{count > 1 && <span aria-live="polite"> {top + 1}/{count}</span>}
      </figcaption>
    </figure>
  )
}
