import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

import { defineCopy, StableText, useCopy } from '@/lib/i18n'
import { CONRAD_TIME_URL } from '@/lib/links'
import { cn } from '@/lib/utils'
import { BrandLockup } from './brand'
import { LanguageSwitcher } from './language-switcher'

const copy = defineCopy({
  th: {
    home: 'Conrad Time หน้าแรก',
    menu: 'เมนูหลัก',
    openMenu: 'เปิดเมนู',
    closeMenu: 'ปิดเมนู',
    conradTime: 'คอนราดไทม์',
    newTab: '(เปิดในแท็บใหม่)',
    search: 'ค้นหาฝากขาย',
    track: 'ติดตามฝากขาย',
    howItWorks: 'วิธีติดตามฝากขาย',
  },
  en: {
    home: 'Conrad Time home',
    menu: 'Main menu',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    conradTime: 'Conrad Time',
    newTab: '(opens in a new tab)',
    search: 'Search',
    track: 'Tracking',
    howItWorks: 'How to track',
  },
})

type Section = 'search' | 'track' | 'how'

/** The menu item that cannot be pressed yet, dimmed against the navy navbar. */
const lockedItem = 'cursor-not-allowed text-white/35'

/**
 * The in-site menu, named like the tracking page's breadcrumb: the search
 * form on the homepage, the tracking page, and how it works. The tracking
 * page stays dimmed and cannot be pressed until a code has been confirmed and a
 * session is open, because there is nothing to show before that.
 */
const sections: Array<{ key: Section; to: string; label: (c: typeof copy.th) => string }> = [
  { key: 'search', to: '/#tracking-form', label: (c) => c.search },
  { key: 'track', to: '/tracking', label: (c) => c.track },
  { key: 'how', to: '/#how-it-works', label: (c) => c.howItWorks },
]

/**
 * Which menu item to underline: "track" on the tracking page; on the
 * homepage "how it works" while that section is in the top half of the
 * screen (or the page is scrolled to the bottom with it in view), "search"
 * otherwise.
 */
function useCurrentSection(): Section {
  const { pathname } = useLocation()
  const [howInView, setHowInView] = useState(false)

  useEffect(() => {
    const section = pathname === '/' ? document.getElementById('how-it-works') : null
    if (!section) return

    // Scroll events already arrive at most once a frame, and one rect read per event is cheap.
    const update = () => {
      const { top, bottom } = section.getBoundingClientRect()
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      setHowInView(bottom > 0 && (top < window.innerHeight * 0.5 || atBottom))
    }

    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [pathname])

  if (pathname === '/tracking') return 'track'
  return pathname === '/' && howInView ? 'how' : 'search'
}

/**
 * Solid brand navy throughout scrolling.
 * Below lg the links move into a menu, since four labels and the logo do not
 * fit a tablet's width on one line.
 */
export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const t = useCopy(copy)
  const current = useCurrentSection()

  return (
    <header className="sticky top-0 z-40 border-b border-transparent bg-navy text-white">
      <div className="container-page flex h-16 items-center justify-between gap-4 md:h-[72px] md:gap-6">
        <Link to="/" aria-label={t.home} className="rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-gold-light/70">
          <BrandLockup tone="light" />
        </Link>

        <nav aria-label={t.menu} className="hidden items-center gap-6 text-sm whitespace-nowrap lg:flex xl:gap-8">
          {/* Conrad Time's main site, where the contact channels are. */}
          <a
            href={CONRAD_TIME_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="py-1.5 text-white/75 transition-colors hover:text-white"
          >
            {/* The arrow follows each language's label, so a shorter label has no gap before it. */}
            <StableText
              inline
              copy={copy}
              pick={(c) => (
                <span className="inline-flex items-center gap-1">
                  {c.conradTime} <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </span>
              )}
            />
            <span className="sr-only">{t.newTab}</span>
          </a>
          <SectionLinks current={current} signedIn={signedIn} />
        </nav>

        <div className="flex shrink-0 items-center gap-1">
          <LanguageSwitcher className="hover:bg-white/10 focus-visible:ring-gold-light/70" />
          <MobileMenu current={current} signedIn={signedIn} />
        </div>
      </div>
    </header>
  )
}

/**
 * The in-site desktop links with one gold underline that glides from one to
 * another and stretches to the new label's width. It moves with a
 * transform only (a 1px bar scaled to the width), so the slide stays smooth,
 * and it is re-measured whenever a label or the bar changes size.
 */
function SectionLinks({ current, signedIn }: { current: Section; signedIn: boolean }) {
  const groupRef = useRef<HTMLSpanElement>(null)
  const linkRefs = useRef<Partial<Record<Section, HTMLAnchorElement | null>>>({})
  const [bar, setBar] = useState<{ x: number; width: number } | null>(null)
  // The first placement is not animated, so the bar does not slide in from the edge on load.
  const [gliding, setGliding] = useState(false)

  useLayoutEffect(() => {
    const group = groupRef.current
    const target = linkRefs.current[current]
    if (!group || !target) return

    const measure = () => {
      const from = group.getBoundingClientRect()
      const to = target.getBoundingClientRect()
      setBar({ x: to.left - from.left, width: to.width })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(group)
    observer.observe(target)
    return () => observer.disconnect()
  }, [current])

  useEffect(() => {
    if (!bar || gliding) return
    const frame = requestAnimationFrame(() => setGliding(true))
    return () => cancelAnimationFrame(frame)
  }, [bar, gliding])

  const link = 'py-1.5 transition-colors duration-300'

  return (
    <span ref={groupRef} className="relative flex items-center gap-6 xl:gap-8">
      {sections.map(({ key, to, label }) => (
        key === 'track' && !signedIn ? (
          <span key={key} role="link" aria-disabled="true" className={cn(link, lockedItem)}>
            <StableText inline copy={copy} pick={label} />
          </span>
        ) : (
          <Link
            key={key}
            ref={(element) => { linkRefs.current[key] = element }}
            to={to}
            aria-current={current === key ? 'true' : undefined}
            className={cn(link, current === key ? 'text-white' : 'text-white/75 hover:text-white')}
          >
            <StableText inline copy={copy} pick={label} />
          </Link>
        )
      ))}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute bottom-0 left-0 h-px w-px origin-left bg-gold',
          gliding && 'transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
          !bar && 'opacity-0',
        )}
        style={bar ? { transform: `translateX(${bar.x}px) scaleX(${bar.width})` } : undefined}
      />
    </span>
  )
}

/**
 * Below lg: a menu button that drops the same links down under the bar. It
 * closes when a link is chosen, on Escape (focus goes back to the button),
 * on a tap outside the bar, and when the screen grows to the desktop layout.
 */
function MobileMenu({ current, signedIn }: { current: Section; signedIn: boolean }) {
  const t = useCopy(copy)
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const panelId = useId()
  const location = useLocation()

  useEffect(() => setOpen(false), [location.key])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node
      if (!panelRef.current?.contains(target) && !buttonRef.current?.contains(target)) setOpen(false)
    }
    const desktop = window.matchMedia('(min-width: 64rem)')
    const onDesktop = () => {
      if (desktop.matches) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    desktop.addEventListener('change', onDesktop)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
      desktop.removeEventListener('change', onDesktop)
    }
  }, [open])

  const item = 'flex items-center gap-1.5 border-l-2 px-4 py-3 text-base transition-colors'

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? t.closeMenu : t.openMenu}
        onClick={() => setOpen(!open)}
        className="flex size-11 cursor-pointer items-center justify-center rounded-full text-white transition-colors outline-none hover:bg-white/10 focus-visible:ring-[3px] focus-visible:ring-gold-light/70 lg:hidden"
      >
        {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
      </button>

      {/* The mobile menu shares the navbar's solid navy background. */}
      <nav
        ref={panelRef}
        id={panelId}
        aria-label={t.menu}
        className={cn(
          'absolute inset-x-0 top-full border-b border-white/10 bg-navy py-2 shadow-[0_18px_40px_-24px_rgb(12_35_64/0.35)] transition-[opacity,transform,visibility] duration-200 motion-reduce:transition-none lg:hidden',
          open ? 'visible translate-y-0 opacity-100' : 'invisible -translate-y-1 opacity-0',
        )}
      >
        <a
          href={CONRAD_TIME_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => setOpen(false)}
          className={cn(item, 'border-transparent text-white/75 hover:text-white')}
        >
          {t.conradTime} <ArrowUpRight className="size-4" aria-hidden="true" />
          <span className="sr-only">{t.newTab}</span>
        </a>
        {sections.map(({ key, to, label }) => (
          key === 'track' && !signedIn ? (
            <span key={key} role="link" aria-disabled="true" className={cn(item, 'border-transparent', lockedItem)}>
              {label(t)}
            </span>
          ) : (
            <Link
              key={key}
              to={to}
              onClick={() => setOpen(false)}
              aria-current={current === key ? 'true' : undefined}
              className={cn(item, current === key ? 'border-gold text-white' : 'border-transparent text-white/75 hover:text-white')}
            >
              {label(t)}
            </Link>
          )
        ))}
      </nav>
    </>
  )
}
