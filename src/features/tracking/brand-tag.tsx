import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'

import { BrandLogo } from '@/components/brand-logo'
import type { WatchBrand } from '@/data/watch-brands'

/** The visual area of the brand's logo in its tag at full size (from lg); smaller screens scale it down. */
const LOGO_AREA_PX = 2000

/** How long the tag stays up after a finger leaves it: a tap would be over before it showed. */
const TOUCH_HOLD_MS = 700

/**
 * The brand's logo in a pale tag, about as tall as the model's letters
 * beside it; the logo keeps its own colours. Under a pointer or a finger the
 * tag lifts off the page and leans toward the point, and a white reflection
 * follows the point across it; it settles back when the pointer leaves, and
 * a moment after a finger does. The look of each state is in styles.css
 * (brand-tag); this sets only where the point is, as shares of the tag. The
 * tag opens nothing, so the keyboard does not stop on it.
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
    tag.style.setProperty('--tag-x', across.toFixed(3))
    tag.style.setProperty('--tag-y', down.toFixed(3))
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
          <BrandLogo brand={brand} area={LOGO_AREA_PX} className="relative" />
        </span>
      </span>
    </span>
  )
}
