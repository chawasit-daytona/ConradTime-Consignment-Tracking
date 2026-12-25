import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'

import { logoHeight } from '@/data/watch-brands'
import type { WatchBrand } from '@/data/watch-brands'

/** The visual area of the brand's logo in its tag at full size (from lg); smaller screens scale it down. */
const LOGO_AREA_PX = 2000

/** How far the tag leans with the point at its edge, in degrees: forward or back, and to a side. */
const LEAN = { pitch: 16, yaw: 15 }

/** How far the shadow is pushed away from the point at the tag's edge, in pixels. */
const SHADOW = { x: 7, y: 6 }

/** How long the tag stays up after a finger leaves it: a tap would be over before it showed. */
const TOUCH_HOLD_MS = 700

/**
 * The brand's logo in a pale tag, about as tall as the model's letters
 * beside it; the logo keeps its own colours. Under a pointer or a finger the
 * tag lifts off the page and leans toward the point, and a white reflection
 * follows the point across it; it settles back when the pointer leaves, and
 * a moment after a finger does. The look of each state is in styles.css
 * (brand-tag); this sets only where the point is. The tag opens nothing, so
 * the keyboard does not stop on it.
 */
export function BrandTag({ brand }: { brand: WatchBrand }) {
  const [lit, setLit] = useState(false)
  const settling = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(settling.current), [])

  const follow = (event: PointerEvent<HTMLSpanElement>) => {
    window.clearTimeout(settling.current)
    const tag = event.currentTarget
    // The outer box stays where it is while the plate inside it lifts and leans.
    const box = tag.getBoundingClientRect()
    const across = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width))
    const down = Math.min(1, Math.max(0, (event.clientY - box.top) / box.height))
    tag.style.setProperty('--tag-rx', `${((0.5 - down) * 2 * LEAN.pitch).toFixed(1)}deg`)
    tag.style.setProperty('--tag-ry', `${((across - 0.5) * 2 * LEAN.yaw).toFixed(1)}deg`)
    tag.style.setProperty('--tag-mx', `${(across * 100).toFixed(1)}%`)
    tag.style.setProperty('--tag-my', `${(down * 100).toFixed(1)}%`)
    tag.style.setProperty('--tag-sx', ((0.5 - across) * 2 * SHADOW.x).toFixed(1))
    tag.style.setProperty('--tag-sy', ((0.5 - down) * 2 * SHADOW.y).toFixed(1))
    setLit(true)
  }

  const release = (event: PointerEvent<HTMLSpanElement>) => {
    window.clearTimeout(settling.current)
    if (event.pointerType === 'mouse') setLit(false)
    else settling.current = window.setTimeout(() => setLit(false), TOUCH_HOLD_MS)
  }

  return (
    <span
      className="brand-tag"
      data-lit={lit ? '' : undefined}
      onPointerEnter={follow}
      onPointerMove={follow}
      onPointerDown={follow}
      onPointerLeave={release}
      onPointerCancel={release}
    >
      <span className="brand-tag-lift">
        <span className="brand-tag-plate h-10 px-3 [--logo-scale:0.8] sm:h-11 sm:[--logo-scale:0.88] lg:h-[54px] lg:px-3.5 lg:[--logo-scale:1]">
          <span aria-hidden="true" className="brand-tag-light" />
          {/* Over the reflection, so the light never blots out the brand's name. */}
          <img
            src={`/brands/${brand.file}.png`}
            alt={brand.name}
            width={brand.width}
            height={brand.height}
            draggable={false}
            style={{ height: `calc(${logoHeight(brand, LOGO_AREA_PX)}px * var(--logo-scale))` }}
            className="relative w-auto select-none"
          />
        </span>
      </span>
    </span>
  )
}
