import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Scrolls to `#id` after every navigation, or to the top. It runs on each
 * click, not only when the URL changes, so pressing the same menu link again
 * (say after scrolling away from that section) still takes you back to it.
 * On the same page it glides; a new page starts at its top straight away.
 */
export function useScrollToHash() {
  const { pathname, hash, key } = useLocation()
  const previousPath = useRef<string | null>(null)

  useEffect(() => {
    const samePage = previousPath.current === pathname
    previousPath.current = pathname
    const glide = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'

    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: glide })
    else window.scrollTo({ top: 0, behavior: samePage ? glide : 'instant' })
  }, [pathname, hash, key])
}
