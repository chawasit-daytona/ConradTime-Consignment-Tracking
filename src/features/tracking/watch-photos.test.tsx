import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { WatchPhotos } from './watch-photos'

const render = (images: string[]) => renderToStaticMarkup(<WatchPhotos images={images} alt="ภาพนาฬิกา" />)
const count = (html: string, pattern: RegExp) => [...html.matchAll(pattern)].length

describe('watch photos', () => {
  it('lays several pictures out as a pile of buttons, with the alt text on the one on top', () => {
    const html = render(['/a.jpg', '/b.jpg', '/c.jpg'])
    expect(count(html, /<button /g)).toBe(3)
    expect(count(html, /alt="ภาพนาฬิกา"/g)).toBe(1)
    expect(count(html, /alt=""/g)).toBe(2)
    expect(html).toContain('ดูรูปที่ 2 จาก 3')
    expect(html).toContain('1/3')
  })

  it('shows one picture alone as a print with nothing to press and no count', () => {
    const html = render(['/a.jpg'])
    expect(count(html, /<img /g)).toBe(1)
    expect(html).not.toContain('<button')
    expect(html).not.toContain('aria-live')
  })

  it('lays out no more pictures than the pile has places', () => {
    const html = render(['/1.jpg', '/2.jpg', '/3.jpg', '/4.jpg', '/5.jpg', '/6.jpg', '/7.jpg'])
    expect(count(html, /<img /g)).toBe(5)
    expect(html).toContain('ดูรูปที่ 5 จาก 5')
  })
})
