import { Fragment } from 'react'
import { Star } from 'lucide-react'

import type { SessionNotice } from '@/hooks/use-tracking-session'
import { defineCopy, StableText } from '@/lib/i18n'
import type { CodeRequest } from '@/types/tracking'
import { BrandStrip } from './brand-strip'
import { ConsignmentBenefits } from './consignment-benefits'
import { HowItWorks } from './how-it-works'
import { StarBackdrop } from './star-backdrop'
import { TrackingLoginForm } from './tracking-login-form'
import { WatchShowcase } from './watch-showcase'

const copy = defineCopy({
  th: {
    // Lines break only between these parts; "\u200b" is an invisible break opportunity.
    title: ['ตรวจสอบสถานะ', 'ฝากขายนาฬิกา'],
    titleBreak: '\u200b',
    // The last part never breaks, so it never leaves one word alone on a line.
    subtitle: ['ติดตามทุกความเคลื่อนไหวของฝากขายได้ง่าย', 'ผ่านหมายเลข Tracking'],
    rating: 'คะแนน 4.9 จากกลุ่มลูกค้า',
  },
  en: {
    // Short words, so English never needs a third line where Thai has two.
    title: ['Track', 'your', 'consignment'],
    titleBreak: ' ',
    subtitle: ['Follow every update on your consignment', 'by Tracking ID'],
    rating: 'Rated 4.9/5 by our clients',
  },
})

interface SearchPageProps {
  requestCode: (trackingCode: string) => Promise<CodeRequest>
  signIn: (trackingCode: string, code: string) => Promise<void>
  notice: SessionNotice | null
  onHelp: () => void
}

export function SearchPage({ requestCode, signIn, notice, onHelp }: SearchPageProps) {
  return (
    <div className="relative isolate space-y-16 pb-20 md:space-y-24 md:pb-28">
      {/* Covers the whole page body, from behind the navbar down to the footer. */}
      <StarBackdrop />

      <div className="space-y-12 pt-8 md:space-y-16 md:pt-12 lg:pt-16">
        {/*
          The pill has a row of its own; below it the heading and form share the left half
          and the watch the right, starting level with the heading. On phones the watch comes last.
          The tracking page's breadcrumb links here; scroll-mt keeps the pill clear of the fixed navbar.
        */}
        <section id="tracking-form" aria-labelledby="page-title" className="container-page grid scroll-mt-24 lg:grid-cols-2 lg:gap-x-12">
          {/* Google reviews in a glass pill; the text says the score, the stars are decoration. */}
          <p className="glass mb-4 inline-flex max-w-full items-center gap-1.5 justify-self-start rounded-full border border-black/10 bg-white/50 px-3 py-1.5 text-xs text-muted-foreground shadow-[inset_0_4px_4px_0_rgb(255_255_255/0.25)] sm:gap-2.5 sm:pe-3.5 sm:text-sm md:mb-5">
            <img src="/brand/google-g.svg" alt="Google" width={18} height={18} className="size-4 shrink-0 sm:size-[18px]" />
            <span className="flex shrink-0 gap-0.5 text-star" aria-hidden="true">
              {Array.from({ length: 5 }, (_, index) => <Star key={index} className="size-3.5 fill-current" strokeWidth={0} />)}
            </span>
            <StableText inline className="min-w-0" copy={copy} pick={(c) => c.rating} />
          </p>

          <div className="space-y-7 md:space-y-9 lg:col-start-1">
            <div className="space-y-4 md:space-y-5">
              {/* Thai needs more line-height than Latin display type, and no negative tracking. */}
              <h1 id="page-title" className="text-4xl leading-[1.2] font-normal text-foreground md:text-5xl xl:text-[56px]">
                <StableText
                  copy={copy}
                  pick={(c) => c.title.map((line, index) => (
                    <Fragment key={line}>
                      {index > 0 && c.titleBreak}
                      <span className="whitespace-nowrap">{line}</span>
                    </Fragment>
                  ))}
                />
              </h1>
              <StableText
                copy={copy}
                className="text-lg leading-relaxed text-muted-foreground md:text-xl"
                pick={({ subtitle: [lead, tail] }) => <>{lead} <span className="whitespace-nowrap">{tail}</span></>}
              />
            </div>

            <TrackingLoginForm requestCode={requestCode} signIn={signIn} notice={notice} onHelp={onHelp} />
          </div>

          <WatchShowcase className="mt-10 lg:col-start-2 lg:row-start-2 lg:mt-0" />
        </section>

        <BrandStrip />
      </div>

      <ConsignmentBenefits />
      <HowItWorks />
    </div>
  )
}
