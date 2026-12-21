import { cn } from '@/lib/utils'

const artwork = {
  logo: { src: '/brand/conrad-time-logo-gold.png', width: 640, height: 274 },
  symbol: { src: '/brand/conrad-time-symbol-gold.png', width: 227, height: 227 },
}

interface BrandProps {
  /** `logo`: primary horizontal logo; `symbol`: the star alone. */
  variant?: keyof typeof artwork
  className?: string
}

/**
 * Brand artwork in its primary color, gold (Brand Manual 2024, p.10/12). Both
 * are cut from the manual's 300 ppi raster with the white background taken
 * out, so they sit on white or on the navy footer. Keep the full logo at least
 * 48px tall (the manual's 1.2 cm minimum).
 */
export function Brand({ variant = 'logo', className }: BrandProps) {
  const { src, width, height } = artwork[variant]

  return (
    <img
      src={src}
      alt="Conrad Time"
      width={width}
      height={height}
      className={cn('h-12 w-auto select-none', className)}
      draggable={false}
    />
  )
}

/** Navbar lockup: the star symbol followed by the CONRAD TIME wordmark as text. */
export function BrandLockup({ className, tone = 'navy' }: { className?: string; tone?: 'navy' | 'light' }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', tone === 'light' ? 'text-white' : 'text-navy', className)}>
      <img
        src={artwork.symbol.src}
        alt=""
        width={artwork.symbol.width}
        height={artwork.symbol.height}
        className="size-8 select-none sm:size-9"
        draggable={false}
      />
      <span>
        <span className="block font-wordmark text-[19px] leading-none font-medium tracking-[0.08em] whitespace-nowrap sm:text-[22px]">
          CONRAD TIME
        </span>
        <span className={cn('mt-1.5 hidden text-[9px] tracking-[0.32em] whitespace-nowrap sm:block', tone === 'light' ? 'text-white/65' : 'text-muted-foreground')}>
          LUXURY WATCH SPECIALIST
        </span>
      </span>
    </span>
  )
}
