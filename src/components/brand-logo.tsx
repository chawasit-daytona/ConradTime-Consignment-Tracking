import type { ComponentProps } from 'react'

import { logoHeight } from '@/data/watch-brands'
import type { WatchBrand } from '@/data/watch-brands'
import { cn } from '@/lib/utils'

interface BrandLogoProps extends Omit<ComponentProps<'img'>, 'src' | 'width' | 'height' | 'style'> {
  brand: WatchBrand
  /** The visual area the logo takes at full size, in square pixels: the same for every brand, whatever its shape. */
  area: number
}

/**
 * A maker's logo (public/brands) in its own colours. Around it, --logo-scale
 * sizes the logo for the screen; without one it is full size.
 */
export function BrandLogo({ brand, area, alt = brand.name, className, ...props }: BrandLogoProps) {
  return (
    <img
      src={`/brands/${brand.file}.png`}
      alt={alt}
      width={brand.width}
      height={brand.height}
      draggable={false}
      style={{ height: `calc(${logoHeight(brand, area)}px * var(--logo-scale, 1))` }}
      className={cn('w-auto select-none', className)}
      {...props}
    />
  )
}
