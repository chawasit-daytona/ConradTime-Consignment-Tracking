import { useEffect, useRef, useSyncExternalStore, type CSSProperties, type RefObject } from 'react'

import { createStarField, type FoldBox, type StarField } from './star-field'

/** One fold of the fabric and how it moves. */
interface Fold {
  /** Seconds to cross the page, from outside the top-left corner to outside the bottom-right. */
  fall: number
  /** How far along that path it is on load (0–1), so the folds start spread out instead of all at the corner. */
  start: number
  /** Vertical stretch; varies how deep each fold looks. */
  depth: number
  opacity: number
}

/**
 * Each fold moves on its own: different speeds, depths and starting points, so
 * they arrive one after another and the fabric never moves as a single sheet.
 * A fold is a long level plane with soft ends; it slides from the top-left
 * corner down to the bottom-right while staying horizontal, so it is first
 * seen entering at the top-left and last seen leaving at the bottom-right.
 * Durations share no near-equal pairs, so folds do not drift into lockstep.
 */
const folds: Fold[] = [
  { fall: 50, start: 0.1, depth: 1, opacity: 1 },
  { fall: 59, start: 0.24, depth: 1.25, opacity: 0.85 },
  { fall: 46, start: 0.38, depth: 0.85, opacity: 1 },
  { fall: 70, start: 0.52, depth: 1.15, opacity: 0.8 },
  { fall: 54, start: 0.66, depth: 1.05, opacity: 0.95 },
  { fall: 76, start: 0.8, depth: 1.3, opacity: 0.75 },
  { fall: 64, start: 0.94, depth: 0.8, opacity: 0.9 },
]

/**
 * The fold bitmap (public/brand/silk-fold.png), cropped to its visible rows.
 * `top` and `height` place the crop within the full fold box, as fractions of
 * its height.
 */
const fabric = { src: '/brand/silk-fold.png', top: 0.1969, height: 0.7156 }

/**
 * Every fold drawn with one artwork. The moving element is the page-sized
 * outer div, so the 100% end of its translate is the page's far edge, and it
 * animates transform only. The bitmap is the only thing painted in each fold
 * and is its own layer, so the browser keeps it at the bitmap's resolution
 * and lets the GPU scale it, instead of re-rasterising the fold as it moves.
 */
function FoldLayer({ foldRefs }: { foldRefs: RefObject<(HTMLDivElement | null)[]> }) {
  return folds.map((fold, index) => (
    <div
      key={index}
      ref={(el) => { foldRefs.current[index] = el }}
      // With reduced motion the folds stand still, spread along the same path.
      className="absolute inset-0 animate-silk-fall motion-reduce:silk-fold-at motion-reduce:animate-none"
      style={{
        animationDuration: `${fold.fall}s`,
        animationDelay: `-${(fold.start * fold.fall).toFixed(1)}s`,
        '--silk-fold-depth': fold.depth,
        '--silk-fold-t': fold.start,
      } as CSSProperties}
    >
      <div className="absolute top-0 left-0 w-(--silk-fold-w)" style={{ height: `calc(var(--silk-fold-h) * ${fold.depth})` }}>
        <img
          src={fabric.src}
          alt=""
          draggable={false}
          className="absolute left-0 w-full max-w-none will-change-[transform,opacity]"
          style={{ top: `${fabric.top * 100}%`, height: `${fabric.height * 100}%`, opacity: fold.opacity }}
        />
      </div>
    </div>
  ))
}

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
const subscribeReducedMotion = (onChange: () => void) => {
  const query = window.matchMedia(REDUCED_MOTION)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
const prefersReducedMotion = () => window.matchMedia(REDUCED_MOTION).matches

/**
 * Draws the watermark stars on a WebGL canvas that follows the folds. The
 * folds keep their CSS animations; each frame this reads every fold's
 * progress, works out its box on the page, and hands the boxes to the star
 * field, so stars and fabric never drift apart. With reduced motion the folds
 * stand at their resting places and the stars are drawn once, then again only
 * when scrolling, resizing, a change in page height or a restored WebGL
 * context calls for it. The setting is followed live, so switching it while the
 * page is open changes the stars along with the folds. Drawing is paced to 60
 * a second on any screen of 60 Hz or more (a crest moves about a pixel between
 * draws, so more would cost without showing).
 */
function useStarField(
  backdropRef: RefObject<HTMLDivElement | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  foldRefs: RefObject<(HTMLDivElement | null)[]>,
) {
  const still = useSyncExternalStore(subscribeReducedMotion, prefersReducedMotion)

  useEffect(() => {
    const backdrop = backdropRef.current
    const canvas = canvasRef.current
    if (!backdrop || !canvas) return

    let field: StarField | null = null
    let frame = 0
    let next = 0
    let cancelled = false
    let observer: ResizeObserver | null = null

    const boxes = (): (FoldBox | null)[] => {
      const width = backdrop.offsetWidth, height = backdrop.offsetHeight
      return folds.map((fold, index) => {
        const outer = foldRefs.current[index]
        const box = outer?.firstElementChild as HTMLElement | null
        const progress = still ? fold.start : outer?.getAnimations()[0]?.effect?.getComputedTiming().progress
        if (!box || progress == null) return null
        const foldWidth = box.offsetWidth, foldHeight = box.offsetHeight
        // The same path as the silk-fall keyframes: from just outside the top-left corner to the far edges.
        return {
          x: -foldWidth + progress * (width + foldWidth),
          y: -foldHeight + progress * (height + foldHeight),
          width: foldWidth,
          height: foldHeight,
          opacity: fold.opacity,
        }
      })
    }
    const draw = () => field?.draw(boxes())
    // Paced against a deadline rather than the last draw, so 75, 90 or 144 Hz screens still average 60.
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop)
      if (now < next - 2) return
      next = Math.max(next + 1000 / 60, now)
      draw()
    }
    const redraw = () => {
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw() })
    }

    const image = new Image()
    const start = () => {
      if (cancelled || field) return
      field = createStarField(canvas, backdrop, image)
      if (!field) return
      if (still) {
        draw()
        window.addEventListener('scroll', redraw, { passive: true })
        window.addEventListener('resize', redraw)
        // Still folds sit at a share of the page height, so they move when the page grows or shrinks.
        observer = new ResizeObserver(redraw)
        observer.observe(backdrop)
        // The animated loop recovers by itself; a still page must draw again once the context is back.
        canvas.addEventListener('webglcontextrestored', redraw)
      } else {
        frame = requestAnimationFrame(loop)
      }
    }
    image.onload = start
    image.src = '/brand/conrad-time-symbol-gold.png'
    if (image.complete && image.naturalWidth) start()

    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', redraw)
      window.removeEventListener('resize', redraw)
      observer?.disconnect()
      canvas.removeEventListener('webglcontextrestored', redraw)
      field?.destroy()
    }
  }, [backdropRef, canvasRef, foldRefs, still])
}

/**
 * Decorative page background, like white satin: long horizontal folds with a
 * white highlight on each crest and a soft grey shadow beneath, each sliding
 * on its own from the top-left corner down to the bottom-right, under a faint
 * gold watermark of the Conrad Time star (star-field.ts). As a crest sweeps
 * across a star, the part under it bulges and is lit gold, rolling from the
 * edge the wave reaches first to the far edge; in the shadow below, it dims.
 *
 * --silk-tile is one ripple period: the fold is two periods wide, and tying it
 * to the viewport keeps most of a period on screen, so a fold reads as a level
 * wave on a phone too. People who ask for reduced motion see the folds and
 * stars standing still, the folds spread along their path.
 *
 * Place inside a `relative isolate` wrapper that holds the whole page body, so
 * it runs down to the footer; it also extends up behind the navbar so the
 * glass bar blurs the same pattern.
 */
export function StarBackdrop() {
  const backdropRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const foldRefs = useRef<(HTMLDivElement | null)[]>([])
  useStarField(backdropRef, canvasRef, foldRefs)

  return (
    // m-0 keeps a parent's space-y margin from pulling the bottom edge up off the footer.
    <div
      ref={backdropRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 -top-16 bottom-0 -z-10 m-0 overflow-hidden bg-[linear-gradient(115deg,#ffffff_0%,#fbfbfa_28%,#ffffff_50%,#f9f9f8_76%,#ffffff_100%)] [--silk-fold-h:calc(var(--silk-tile)*0.6)] [--silk-fold-w:calc(var(--silk-tile)*2)] [--silk-tile:min(110vw,1600px)] md:-top-[72px] md:[--silk-fold-h:calc(var(--silk-tile)*0.4)]"
    >
      <FoldLayer foldRefs={foldRefs} />

      {/* Above the folds, so a star on a crest shows over the white highlight. Sized and placed by the star field. */}
      <canvas ref={canvasRef} className="absolute top-0 left-0 w-full" />
    </div>
  )
}
