import { describe, expect, it } from 'vitest'

import { findWatchBrand, logoHeight } from './watch-brands'

describe('the brands with a logo', () => {
  it('finds a brand however the ERP writes its name', () => {
    expect(findWatchBrand('ROLEX')?.file).toBe('rolex')
    expect(findWatchBrand('Patek Philippe')?.file).toBe('patek-philippe')
    expect(findWatchBrand('audemars-piguet')?.file).toBe('audemars-piguet')
    expect(findWatchBrand(' Richard  Mille ')?.file).toBe('richard-mille')
  })

  it('has nothing for a brand the shop gave no logo for', () => {
    expect(findWatchBrand('Seiko')).toBeUndefined()
    expect(findWatchBrand('')).toBeUndefined()
  })

  it('gives a long wordmark less height than a stacked mark, for the same area', () => {
    const rolex = findWatchBrand('Rolex')!
    const panerai = findWatchBrand('Panerai')!
    expect(logoHeight(panerai, 2000)).toBeLessThan(logoHeight(rolex, 2000))
    // Height times width comes back to about the area asked for.
    expect(logoHeight(rolex, 2000) ** 2 * (rolex.width / rolex.height)).toBeCloseTo(2000, -3)
  })
})
