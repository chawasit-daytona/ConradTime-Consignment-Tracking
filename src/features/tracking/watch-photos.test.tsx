import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { tableOf, WatchPhotos } from './watch-photos'

const render = (images: string[]) => renderToStaticMarkup(<WatchPhotos images={images} alt="ภาพนาฬิกา" />)
const count = (html: string, pattern: RegExp) => [...html.matchAll(pattern)].length

describe('watch photos', () => {
  it('lays several pictures out as one pile that opens them all, with the alt text on the print on top', () => {
    const html = render(['/a.jpg', '/b.jpg', '/c.jpg'])
    expect(count(html, /<button [^>]*aria-haspopup="dialog"/g)).toBe(1)
    expect(count(html, /<button /g)).toBe(1)
    expect(count(html, /<img /g)).toBe(3)
    expect(count(html, /alt="ภาพนาฬิกา"/g)).toBe(1)
    expect(count(html, /alt=""/g)).toBe(2)
    expect(html).toContain('ดูรูปทั้ง 3 รูป')
    expect(html).toContain('3 รูป</figcaption>')
  })

  it('gives every print a place in the pile and another for when the prints are apart', () => {
    const html = render(['/a.jpg', '/b.jpg', '/c.jpg', '/d.jpg'])
    const piles = [...html.matchAll(/--pile:([^;"]+)/g)].map((match) => match[1])
    const spreads = [...html.matchAll(/--spread:([^;"]+)/g)].map((match) => match[1])
    expect(new Set(piles).size).toBe(4)
    expect(new Set(spreads).size).toBe(4)
    piles.forEach((pile, index) => expect(spreads[index]).not.toBe(pile))
  })

  it('shows one picture alone as a print that still opens large, with no count and nothing to slide apart', () => {
    const html = render(['/a.jpg'])
    expect(count(html, /<img /g)).toBe(1)
    expect(count(html, /<button /g)).toBe(1)
    expect(html).toContain('ดูรูปขนาดใหญ่')
    expect(html).not.toContain('รูป</figcaption>')
    expect(html).not.toContain('group-hover:[transform:var(--spread)]')
  })

  it('lays out no more pictures than the pile has places', () => {
    const html = render(['/1.jpg', '/2.jpg', '/3.jpg', '/4.jpg', '/5.jpg', '/6.jpg', '/7.jpg'])
    expect(count(html, /<img /g)).toBe(5)
    expect(html).toContain('ดูรูปทั้ง 5 รูป')
  })
})

describe('the table the pictures are dealt onto', () => {
  /** Every way the page lays prints out: one row, two to a row, and one to a row. */
  const tables = [1, 2, 3, 4, 5].flatMap((prints) => [1, 2, prints].map((perRow) => [prints, perRow] as const))

  it.each(tables)('%i prints, %i to a row: every print lies whole on the table', (prints, perRow) => {
    const { shape, places } = tableOf(prints, perRow)
    expect(places).toHaveLength(prints)
    for (const { left, top, width } of places) {
      // A print is 4:5, so its height as a share of the table's is its width, by the table's shape, by 5/4.
      const height = width * shape * 1.25
      expect(left).toBeGreaterThan(0)
      expect(top).toBeGreaterThan(0)
      expect(left + width).toBeLessThan(1)
      expect(top + height).toBeLessThan(1)
    }
  })

  it('deals the prints askew: turned different ways, and no two in a row level', () => {
    const { places } = tableOf(4, 4)
    expect(new Set(places.map(({ turn }) => turn)).size).toBe(4)
    expect(new Set(places.map(({ top }) => top)).size).toBe(4)
    expect(places.some(({ turn }) => turn < 0)).toBe(true)
    expect(places.some(({ turn }) => turn > 0)).toBe(true)
  })

  it('puts a short last row in the middle', () => {
    const { places } = tableOf(3, 2)
    const [first, second, last] = places as [typeof places[0], typeof places[0], typeof places[0]]
    expect(last.top).toBeGreaterThan(first.top)
    expect(last.left + last.width / 2).toBeCloseTo((first.left + second.left + second.width) / 2)
  })

  it('makes the prints larger with fewer of them in a row', () => {
    expect(tableOf(4, 2).places[0]!.width).toBeGreaterThan(tableOf(4, 4).places[0]!.width)
    expect(tableOf(2, 1).places[0]!.width).toBeGreaterThan(tableOf(2, 2).places[0]!.width)
  })
})
