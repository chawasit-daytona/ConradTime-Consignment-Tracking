import { defineCopy, useCopy } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const copy = defineCopy({
  th: { title: 'แบรนด์ที่เราดูแล' },
  en: { title: 'Brands we handle' },
})

interface WatchBrand {
  name: string
  file: string
  /** Pixel size of the logo file, used for its aspect ratio. */
  width: number
  height: number
}

/** Logos from the shop's "Accepted Brands" slide (p.3), supplied by the owner. */
const brands: WatchBrand[] = [
  { name: 'Rolex', file: 'rolex', width: 400, height: 222 },
  { name: 'Audemars Piguet', file: 'audemars-piguet', width: 400, height: 85 },
  { name: 'Patek Philippe', file: 'patek-philippe', width: 400, height: 212 },
  { name: 'Cartier', file: 'cartier', width: 400, height: 111 },
  { name: 'Omega', file: 'omega', width: 400, height: 198 },
  { name: 'Panerai', file: 'panerai', width: 400, height: 44 },
  { name: 'Tudor', file: 'tudor', width: 400, height: 224 },
  { name: 'Richard Mille', file: 'richard-mille', width: 400, height: 30 },
  { name: 'Hublot', file: 'hublot', width: 400, height: 51 },
  { name: 'Franck Muller', file: 'franck-muller', width: 400, height: 117 },
]

/**
 * Every logo gets roughly the same visual area, so tall stacked marks and long
 * wordmarks read with equal weight: height = sqrt(area / aspect ratio).
 */
const LOGO_AREA_PX = 4200
const logoHeight = ({ width, height }: WatchBrand) => Math.round(Math.sqrt(LOGO_AREA_PX / (width / height)))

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
      {brands.map((brand) => (
        <li key={brand.file} className="flex shrink-0 items-center">
          <img
            src={`/brands/${brand.file}.png`}
            alt={hidden ? '' : brand.name}
            width={brand.width}
            height={brand.height}
            loading="lazy"
            draggable={false}
            style={{ height: `calc(${logoHeight(brand)}px * var(--logo-scale))` }}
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
