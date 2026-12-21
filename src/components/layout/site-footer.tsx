import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'

import { defineCopy, useCopy } from '@/lib/i18n'
import { CHANNEL_URLS } from '@/lib/links'
import { Brand } from './brand'
import { ChannelIcon, type ChannelIconName } from './channel-icons'

const copy = defineCopy({
  th: { home: 'Conrad Time หน้าแรก', channels: 'ช่องทางติดตาม Conrad Time', newTab: '(เปิดในแท็บใหม่)' },
  en: { home: 'Conrad Time home', channels: 'Follow Conrad Time', newTab: '(opens in a new tab)' },
})

// In the owner's order.
const channels: { name: ChannelIconName; label: string }[] = [
  { name: 'facebook', label: 'Facebook' },
  { name: 'instagram', label: 'Instagram' },
  { name: 'youtube', label: 'YouTube' },
  { name: 'tiktok', label: 'TikTok' },
  { name: 'lemon8', label: 'Lemon8' },
  { name: 'line', label: 'LINE Official' },
  { name: 'whatsapp', label: 'WhatsApp' },
]

const iconLink =
  'flex size-10 items-center justify-center rounded-full border border-gold/45 bg-navy/30 text-white/85 transition-colors duration-200 outline-none hover:border-gold hover:bg-gold hover:text-navy focus-visible:ring-[3px] focus-visible:ring-gold/60'

/**
 * Two renders of the same marble, each sharp at its screen's pixel density: a
 * wide band for tablets and up, a taller crop for phones. `plain` is the same
 * stone without its cracks.
 */
function Marble({ plain = false, style }: { plain?: boolean; style?: CSSProperties }) {
  const suffix = plain ? '-plain' : ''
  return (
    <picture>
      <source media="(min-width: 48rem)" srcSet={`/brand/footer-marble${suffix}.jpg`} />
      <img
        src={`/brand/footer-marble-phone${suffix}.jpg`}
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute inset-0 -z-10 size-full object-cover"
        style={style}
      />
    </picture>
  )
}

/**
 * Where the cracked marble fades out to show the plain stone beneath: a soft
 * oval around the logo, from the logo's measured position, so no crack runs
 * through it at any screen width.
 */
const clearing =
  'radial-gradient(calc(var(--logo-w) / 2 + 80px) calc(var(--logo-h) / 2 + 44px) at var(--logo-x) var(--logo-y), transparent 50%, rgb(0 0 0 / 0.6) 75%, #000 100%)'

/**
 * Footer on navy marble with natural cracks, many mended in gold
 * (public/brand/footer-marble*.jpg, rendered procedurally), the logo, Conrad
 * Time's channels and the copyright. Its top edge casts a shadow up onto the
 * page and catches a little light, so the footer reads as a raised slab. The
 * marble is loaded lazily, since the footer is always below the fold.
 */
export function SiteFooter() {
  const t = useCopy(copy)
  const footerRef = useRef<HTMLElement>(null)
  const logoRef = useRef<HTMLAnchorElement>(null)

  // Keep the clearing on the logo as the layout changes (stacked on phones, in a row from tablets up).
  useLayoutEffect(() => {
    const footer = footerRef.current
    const logo = logoRef.current
    if (!footer || !logo) return
    const place = () => {
      const box = footer.getBoundingClientRect()
      const mark = logo.getBoundingClientRect()
      footer.style.setProperty('--logo-x', `${mark.left - box.left + mark.width / 2}px`)
      footer.style.setProperty('--logo-y', `${mark.top - box.top + mark.height / 2}px`)
      footer.style.setProperty('--logo-w', `${mark.width}px`)
      footer.style.setProperty('--logo-h', `${mark.height}px`)
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(footer)
    observer.observe(logo)
    return () => observer.disconnect()
  }, [])

  return (
    <footer
      ref={footerRef}
      className="relative isolate overflow-hidden border-t border-gold/50 bg-navy shadow-[0_-18px_36px_-14px_rgb(12_35_64/0.4),0_-4px_10px_-4px_rgb(12_35_64/0.22),inset_0_1px_0_rgb(227_212_176/0.35),inset_0_12px_18px_-14px_rgb(255_255_255/0.18)]"
    >
      <Marble plain />
      <Marble style={{ maskImage: clearing, WebkitMaskImage: clearing }} />
      {/* Deepens the stone a little so the logo and icons stand out wherever a vein runs behind them. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgb(13_24_44/0.15),rgb(13_24_44/0.55))]" />

      <div className="container-page flex flex-col items-center gap-6 py-10 text-center md:flex-row md:justify-between md:text-left">
        <Link ref={logoRef} to="/" aria-label={t.home} className="rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-gold/60">
          <Brand />
        </Link>

        <nav aria-label={t.channels}>
          <ul className="flex flex-wrap items-center justify-center gap-3">
            {channels.map((channel) => (
              <li key={channel.name}>
                <a
                  href={CHANNEL_URLS[channel.name]}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={channel.label}
                  aria-label={`${channel.label} ${t.newTab}`}
                  className={iconLink}
                >
                  <ChannelIcon name={channel.name} className="size-[18px]" />
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <span className="text-xs text-white/70">© {new Date().getFullYear()} Conrad Time</span>
      </div>
    </footer>
  )
}
