import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { trackingAdapter } from '@/data'
import type { CodeRequest, DemoScenarioKey, TrackingJob, TrackingSession } from '@/types/tracking'

/** Why the customer is back on the search page; the page words it in the current language. */
export type SessionNotice = 'expired'

export interface TrackingSessionState {
  job: TrackingJob | null
  /** Whether this tab holds an open session; the navbar shows the tracking link only then. */
  signedIn: boolean
  setJob: (job: TrackingJob) => void
  /** Message for the search page, e.g. after the session expired. */
  notice: SessionNotice | null
  /** Emails a one-time code for the tracking code (the demo hands it back to show). */
  requestCode: (trackingCode: string) => Promise<CodeRequest>
  /** Signs in with the one-time code from the email. */
  signIn: (trackingCode: string, code: string) => Promise<void>
  /** Demo controls only: opens a scenario's job without a code. */
  openDemo: (key: DemoScenarioKey) => Promise<void>
  /** Opens another job of the same owner under the open session; rejects with OTP_REQUIRED for any other code. */
  switchJob: (trackingCode: string) => Promise<void>
  signOut: (expired?: boolean) => void
}

/**
 * Owns the customer session: signing in, the loaded job, and signing out
 * once the session expires. Expiry is checked by timer and again whenever the
 * tab regains focus, because background timers can be throttled. After a
 * reload the tab may still hold a session, so its expiry is watched from the
 * start; the tracking page loads the job again.
 */
export function useTrackingSession(onSignOut?: () => void): TrackingSessionState {
  const [job, setJob] = useState<TrackingJob | null>(null)
  const [notice, setNotice] = useState<SessionNotice | null>(null)
  const [expiresAt, setExpiresAt] = useState<number | null>(() => {
    const session = trackingAdapter.currentSession()
    return session ? Date.parse(session.expiresAt) : null
  })
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const signOut = useCallback((expired = false) => {
    trackingAdapter.clearSession()
    setExpiresAt(null)
    setJob(null)
    setNotice(expired ? 'expired' : null)
    onSignOut?.()
    navigate('/', { replace: true })
  }, [navigate, onSignOut])

  const requestCode = useCallback((trackingCode: string) => trackingAdapter.requestCode(trackingCode), [])

  // A new session: load its job, watch its expiry and show the tracking page.
  const open = useCallback(async (session: TrackingSession) => {
    const nextJob = await trackingAdapter.getJob()
    setExpiresAt(Date.parse(session.expiresAt))
    setJob(nextJob)
    setNotice(null)
    navigate('/tracking', { replace: pathname === '/tracking' })
  }, [navigate, pathname])

  const signIn = useCallback(
    async (trackingCode: string, code: string) => open(await trackingAdapter.createSession({ trackingCode, code })),
    [open],
  )

  const openDemo = useCallback(async (key: DemoScenarioKey) => {
    if (!trackingAdapter.openDemo) throw new Error('Demo scenarios exist only in demo mode')
    await open(await trackingAdapter.openDemo(key))
  }, [open])

  // The session and its expiry stay as they are; only the job changes.
  const switchJob = useCallback(async (trackingCode: string) => {
    await trackingAdapter.switchJob(trackingCode)
    const nextJob = await trackingAdapter.getJob()
    setJob(nextJob)
    navigate('/tracking', { replace: true })
  }, [navigate])

  useEffect(() => {
    if (expiresAt === null) return

    const checkExpiry = () => {
      if (Date.now() >= expiresAt) signOut(true)
    }
    const checkWhenVisible = () => {
      if (document.visibilityState === 'visible') checkExpiry()
    }

    const timer = window.setTimeout(checkExpiry, Math.max(0, expiresAt - Date.now()))
    document.addEventListener('visibilitychange', checkWhenVisible)
    window.addEventListener('focus', checkExpiry)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', checkWhenVisible)
      window.removeEventListener('focus', checkExpiry)
    }
  }, [expiresAt, signOut])

  return { job, signedIn: expiresAt !== null, setJob, notice, requestCode, signIn, openDemo, switchJob, signOut }
}
