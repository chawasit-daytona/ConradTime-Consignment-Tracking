import { logoHeight, watchBrands } from '@/data/watch-brands'
import { defineCopy, useCopy } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const copy = defineCopy({
  th: { title: 'แบรนด์ที่เราดูแล' },
  en: { title: 'Brands we handle' },
})

/** Every logo in the strip gets roughly this visual area. */
const LOGO_AREA_PX = 4200

function BrandList({ hidden = false }: { hidden?: boolean }) {
  return (
    <ul
      aria-hidden={hidden || undefined}
      className={cn(
        'flex shrink-0 items-center gap-12 pe-12 md:gap-[100px] md:pe-[100px]',
        'motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-y-8 motion-reduce:pe-0',
        hidden && 'motion-reduce:hidden',
      )}
    >
      {watchBrands.map((brand) => (
        <li key={brand.file} className="flex shrink-0 items-center">
          <img
            src={`/brands/${brand.file}.png`}
            alt={hidden ? '' : brand.name}
            width={brand.width}
            height={brand.height}
            loading="lazy"
            draggable={false}
            style={{ height: `calc(${logoHeight(brand, LOGO_AREA_PX)}px * var(--logo-scale))` }}
            className="w-auto select-none"
          />
        </li>
      ))}
    </ul>
  )
}

/**
 * "Brands we look after": the makers' logos in their own colours, scrolling on
 * a continuous loop (after the brand manual's banner, p.37). With reduced
 * motion the row stays still and wraps instead.
 */
export function BrandStrip() {
  const t = useCopy(copy)

  return (
    <section aria-label={t.title} className="container-page">
      <div className="py-4 md:py-6">
        <div className="overflow-hidden [--logo-scale:0.8] [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)] md:[--logo-scale:1] motion-reduce:[mask-image:none]">
          <div className="flex w-max animate-marquee motion-reduce:w-full motion-reduce:animate-none motion-reduce:justify-center">
            <BrandList />
            <BrandList hidden />
          </div>
        </div>
      </div>
    </section>
  )
}
