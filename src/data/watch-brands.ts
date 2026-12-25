export interface WatchBrand {
  name: string
  file: string
  /** Pixel size of the logo file, used for its aspect ratio. */
  width: number
  height: number
}

/** Logos from the shop's "Accepted Brands" slide (p.3), supplied by the owner; the files are in public/brands. */
export const watchBrands: WatchBrand[] = [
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
 * A logo's height for a given visual area, so tall stacked marks and long
 * wordmarks read with equal weight: height = sqrt(area / aspect ratio).
 */
export const logoHeight = ({ width, height }: WatchBrand, area: number) => Math.round(Math.sqrt(area / (width / height)))

/** Letters and digits only, so "ROLEX", "Rolex" and "Patek-Philippe" all find their brand. */
const key = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')

/** The brand a name stands for, as the ERP writes it, if the shop supplied its logo. */
export function findWatchBrand(name: string): WatchBrand | undefined {
  return watchBrands.find((brand) => key(brand.name) === key(name))
}
