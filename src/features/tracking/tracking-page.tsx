import { useState } from 'react'
import { Check, Info, LogOut } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { EvidenceDialog } from '@/features/evidence/evidence-dialog'
import { StarBackdrop } from '@/features/search/star-backdrop'
import { trackingAdapter } from '@/data'
import type { TrackingSessionState } from '@/hooks/use-tracking-session'
import { cn } from '@/lib/utils'
import { DemoControls } from './demo-controls'
import { JobTimeline } from './job-timeline'
import { SaleChangeActions, saleChangeAvailable } from './sale-change-actions'
import { SwitchJob } from './switch-job'
import { TrackingBreadcrumb } from './tracking-breadcrumb'
import { TrackingSkeleton } from './tracking-skeleton'
import { useTrackingPage } from './use-tracking-page'
import { WatchSummary } from './watch-summary'

type TrackingPageProps = Pick<TrackingSessionState, 'job' | 'setJob' | 'requestCode' | 'signIn' | 'openDemo' | 'switchJob' | 'signOut'> & {
  /** Opens the contact dialog, from the code step of opening another job. */
  onHelp: () => void
}

export function TrackingPage({ job, setJob, requestCode, signIn, openDemo, switchJob, signOut, onHelp }: TrackingPageProps) {
  const page = useTrackingPage({ job, setJob, openDemo, signOut })
  const [switching, setSwitching] = useState(false)

  if (!job) return <TrackingSkeleton />

  return (
    <div className="relative isolate pt-6 pb-20 md:pt-8">
      {/* The homepage's white satin and watermark stars, down to the footer; the panels on it look like its glass cards. */}
      <StarBackdrop />
      <div className="container-page space-y-6 md:space-y-8">
        {/*
          One row: where you are, ending in this job's Tracking code, and the way to another job. While the
          tracking code field is open it covers the row below lg, and the breadcrumb fades out under it.
        */}
        <header className="relative flex items-center justify-between gap-x-3 sm:gap-x-4">
          {/* No visible title: the breadcrumb and the watch's name say where you are; screen readers still get one. */}
          <h1 className="sr-only">ติดตามฝากขาย {job.trackingCode}</h1>
          <TrackingBreadcrumb
            trackingCode={job.trackingCode}
            // Timed like the switch button: out fast as the field opens, back after it has folded.
            className={cn(
              switching ? 'transition-[opacity,visibility] duration-100 max-lg:invisible max-lg:opacity-0' : 'transition-opacity delay-200 duration-200',
            )}
          />
          <SwitchJob
            currentCode={job.trackingCode}
            ownerEmail={job.ownerEmailMasked}
            open={switching}
            onOpenChange={setSwitching}
            switchJob={switchJob}
            requestCode={requestCode}
            signIn={signIn}
            onHelp={onHelp}
          />
        </header>

        {page.error && (
          <div className="flex items-start gap-3 rounded-[12px] border border-bronze/25 bg-accent px-4 py-3 text-sm text-accent-foreground" role="alert">
            <Info size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span className="flex-1">{page.error}</span>
            <button type="button" className="shrink-0 font-medium underline underline-offset-4 disabled:opacity-50" disabled={page.busy} onClick={() => void page.refresh()}>
              ลองอีกครั้ง
            </button>
          </div>
        )}

        <WatchSummary job={job} busy={page.busy} refreshing={page.refreshing} onRefresh={() => void page.refresh()} />

        {/*
          The history takes the whole row; each step carries its own documents. In its head, demo only and only
          while the sample can still ask for a change to its sale, are the two requests about the sale.
        */}
        <JobTimeline
          job={job}
          busy={page.busy}
          openingId={page.openingId}
          onOpenEvidence={(attachment, event, opener) => void page.openEvidence(attachment, event, opener)}
          actions={saleChangeAvailable(job) && (
            <SaleChangeActions
              // Opening the same demo again starts a fresh session, even though its tracking code stays the same.
              key={`${job.trackingCode}:${trackingAdapter.currentSession()?.expiresAt ?? ''}`}
              job={job}
              onSessionExpired={() => signOut(true)}
            />
          )}
        />

        {job.demoScenario && (
          <DemoControls
            current={job.demoScenario}
            busy={page.busy}
            onChooseScenario={(scenario) => void page.chooseScenario(scenario)}
            onSimulateRefreshFailure={page.simulateRefreshFailure}
            onSimulateExpiry={() => signOut(true)}
          />
        )}

        <Button variant="ghost" className="-ms-5 text-muted-foreground hover:text-foreground" onClick={() => signOut()}>
          <LogOut aria-hidden="true" /> ออกจากระบบ
        </Button>
      </div>

      {page.toast && (
        <div
          className="fixed left-1/2 z-50 flex max-w-[90vw] -translate-x-1/2 items-center gap-2.5 rounded-xl bg-primary px-5 py-3.5 text-sm text-primary-foreground shadow-xl max-sm:top-20 sm:bottom-6"
          role="status"
        >
          <Check size={16} aria-hidden="true" /> {page.toast}
        </div>
      )}

      <EvidenceDialog
        open={page.evidenceOpen}
        onOpenChange={page.setEvidenceOpen}
        attachment={page.evidence?.attachment ?? null}
        event={page.evidence?.event ?? null}
        job={job}
        returnFocusTo={page.evidence?.opener}
      />
    </div>
  )
}
