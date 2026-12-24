import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { TrackingAdapterError, trackingAdapter } from '@/data'
import type { TrackingSessionState } from '@/hooks/use-tracking-session'
import type { DemoScenario, TrackingAttachment, TrackingEvent } from '@/types/tracking'

export const REFRESH_FAILED_MESSAGE = 'โหลดข้อมูลล่าสุดไม่สำเร็จ ขณะนี้แสดงข้อมูลรอบก่อน กรุณาลองอีกครั้ง'
const TOAST_DURATION_MS = 3200

export interface SelectedEvidence {
  attachment: TrackingAttachment
  /** The event the file belongs to; null for one no event points at. */
  event: TrackingEvent | null
  /** The documents panel button that opened the evidence; focus returns to it. */
  opener: HTMLElement
}

type PageSession = Pick<TrackingSessionState, 'job' | 'setJob' | 'openDemo' | 'signOut'>

/**
 * State and actions for the tracking page. Refresh, opening evidence and
 * switching scenario share one lock so only one adapter call runs at a time,
 * and results that arrive after the page unmounts are ignored.
 */
export function useTrackingPage({ job, setJob, openDemo, signOut }: PageSession) {
  const [refreshing, setRefreshing] = useState(false)
  const [openingId, setOpeningId] = useState<string | null>(null)
  const [switchingScenario, setSwitchingScenario] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [evidence, setEvidence] = useState<SelectedEvidence | null>(null)
  const [evidenceOpen, setEvidenceOpen] = useState(false)
  const locked = useRef(false)
  const mounted = useRef(true)
  const navigate = useNavigate()

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  // A reload on /tracking has no job in memory: load it again from the tab's session. With no session at all,
  // as when the address is typed before signing in, go to the search form without an "expired" notice.
  useEffect(() => {
    if (job) return
    if (!trackingAdapter.currentSession()) {
      navigate('/#tracking-form', { replace: true })
      return
    }
    let active = true
    void trackingAdapter.getJob()
      .then((next) => { if (active) setJob(next) })
      .catch(() => { if (active) signOut(true) })
    return () => { active = false }
  }, [job, setJob, signOut, navigate])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), TOAST_DURATION_MS)
    return () => clearTimeout(timer)
  }, [toast])

  const runLocked = async (setPending: (pending: boolean) => void, task: () => Promise<void>, onError: (err: unknown) => void) => {
    if (locked.current) return
    locked.current = true
    setPending(true)
    setError('')
    try {
      await task()
    } catch (err) {
      if (mounted.current) onError(err)
    } finally {
      locked.current = false
      if (mounted.current) setPending(false)
    }
  }

  const failOrSignOut = (message: string) => (err: unknown) => {
    if (err instanceof TrackingAdapterError && err.code === 'SESSION_EXPIRED') signOut(true)
    else setError(message)
  }

  const refresh = () => runLocked(setRefreshing, async () => {
    const next = await trackingAdapter.getJob()
    if (!mounted.current) return
    setJob(next)
    setToast(next.isDemo ? 'แสดงข้อมูลตัวอย่างล่าสุดแล้ว' : 'แสดงข้อมูลล่าสุดแล้ว')
  }, failOrSignOut(REFRESH_FAILED_MESSAGE))

  const openEvidence = (attachment: TrackingAttachment, event: TrackingEvent | null, opener: HTMLElement) => runLocked(
    (pending) => setOpeningId(pending ? attachment.attachmentId : null),
    async () => {
      // Re-check access on every open, even though the job metadata is already loaded.
      const allowed = await trackingAdapter.getAttachment(attachment.attachmentId)
      if (!mounted.current) return
      setEvidence({ attachment: allowed, event, opener })
      setEvidenceOpen(true)
    },
    failOrSignOut('ไม่สามารถเปิดหลักฐานนี้ได้ กรุณาลองอีกครั้ง'),
  )

  const chooseScenario = (scenario: DemoScenario) => runLocked(
    setSwitchingScenario,
    () => openDemo(scenario.key),
    () => setError('เปิดงานตัวอย่างไม่สำเร็จ กรุณาลองอีกครั้ง'),
  )

  return {
    busy: refreshing || openingId !== null || switchingScenario,
    refreshing,
    openingId,
    error,
    toast,
    evidence,
    evidenceOpen,
    setEvidenceOpen,
    refresh,
    openEvidence,
    chooseScenario,
    simulateRefreshFailure: () => setError(REFRESH_FAILED_MESSAGE),
  }
}
