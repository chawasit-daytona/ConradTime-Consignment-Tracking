import { useCallback, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import { HelpDialog } from '@/components/layout/help-dialog'
import { LineContactWidget } from '@/components/layout/line-contact-widget'
import { SiteFooter } from '@/components/layout/site-footer'
import { SiteHeader } from '@/components/layout/site-header'
import { ConsignmentFormPage } from '@/features/consignment/consignment-form-page'
import { SearchPage } from '@/features/search/search-page'
import { TrackingPage } from '@/features/tracking/tracking-page'
import { useScrollToHash } from '@/hooks/use-scroll-to-hash'
import { useTrackingSession } from '@/hooks/use-tracking-session'
import { defineCopy, useCopy } from '@/lib/i18n'

const copy = defineCopy({
  th: { title: 'ติดตามงานฝากขาย | Conrad Time', skip: 'ข้ามไปยังเนื้อหา' },
  en: { title: 'Consignment Tracking | Conrad Time', skip: 'Skip to content' },
})

export default function App() {
  return (
    <Routes>
      <Route path="/line/consignment" element={<ConsignmentFormPage />} />
      <Route path="/*" element={<TrackingSite />} />
    </Routes>
  )
}

/** The LIFF preparation page has its own compact layout and no tracking-session timer. */
function TrackingSite() {
  const t = useCopy(copy)
  const [helpOpen, setHelpOpen] = useState(false)
  const openHelp = useCallback(() => setHelpOpen(true), [])
  const closeHelp = useCallback(() => setHelpOpen(false), [])
  const { job, signedIn, setJob, notice, requestCode, signIn, openDemo, switchJob, signOut } = useTrackingSession(closeHelp)
  useScrollToHash()

  useEffect(() => {
    document.title = t.title
  }, [t.title])

  return (
    <>
      <a
        href="#main"
        className="absolute -top-24 left-4 z-[100] rounded-md bg-primary px-5 py-3 text-primary-foreground focus:top-3"
      >
        {t.skip}
      </a>
      <SiteHeader signedIn={signedIn} />

      <main id="main">
        <Routes>
          <Route path="/" element={<SearchPage requestCode={requestCode} signIn={signIn} notice={notice} onHelp={openHelp} />} />
          <Route
            path="/tracking"
            element={
              <TrackingPage
                // Remount per job so page-level state (errors, open evidence) never leaks between scenarios.
                key={job?.trackingCode ?? 'no-session'}
                job={job}
                setJob={setJob}
                requestCode={requestCode}
                signIn={signIn}
                openDemo={openDemo}
                switchJob={switchJob}
                signOut={signOut}
                onHelp={openHelp}
              />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <LineContactWidget />
      <SiteFooter />
      <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
    </>
  )
}
