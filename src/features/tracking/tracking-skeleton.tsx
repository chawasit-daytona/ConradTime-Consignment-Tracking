import { StarBackdrop } from '@/features/search/star-backdrop'

/** Reserve the tracking layout on reload so the footer stays below the fold while the job loads. */
export function TrackingSkeleton() {
  return (
    <div role="status" className="relative isolate min-h-dvh pt-6 pb-20 md:pt-8">
      <StarBackdrop />
      <span className="sr-only">กำลังเปิดงานฝากขายของคุณ</span>
      <div aria-hidden="true" className="container-page space-y-6 md:space-y-8">
        <div className="flex h-9 items-center justify-between gap-4 motion-safe:animate-pulse">
          <div className="h-3 w-40 rounded-full bg-navy/10 sm:w-64" />
          <div className="h-3 w-28 rounded-full bg-navy/10" />
        </div>

        {/* The watch: one print where the pile will be; beside it (under it on phones) the brand's tag with the model, and the card of details and progress. */}
        <div className="flex flex-col gap-3.5 motion-safe:animate-pulse sm:flex-row sm:items-center sm:gap-8 lg:gap-11">
          <div className="mx-auto flex aspect-[1/1.14] w-full max-w-[12.5rem] shrink-0 items-center justify-center sm:w-52 sm:max-w-none lg:w-64">
            <div className="aspect-[4/5] w-[76%] -rotate-2 rounded-[16px] bg-navy/10" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-3 lg:gap-4">
              <div className="h-10 w-[72px] shrink-0 rounded-[12px] bg-gold/25 sm:h-11 lg:h-[54px] lg:w-[88px]" />
              <div className="h-8 w-1/2 rounded-md bg-navy/15 sm:h-9 lg:h-12" />
            </div>
            <div className="panel-glass mt-3.5 overflow-hidden rounded-[16px]">
              <div className="grid grid-cols-2 gap-x-6 gap-y-4 px-4 py-4 sm:px-[18px] xl:grid-cols-4">
                {[0, 1, 2, 3].map((detail) => (
                  <div key={detail} className="h-9 w-24 rounded-md bg-navy/8" />
                ))}
              </div>
              <div className="border-t border-black/8 px-4 pt-4 pb-5 sm:px-[18px]">
                <div className="flex items-center gap-4">
                  <div className="size-14 shrink-0 rounded-full border-[7px] border-navy/10 sm:size-16" />
                  <div className="h-5 w-3/5 rounded-md bg-navy/15 sm:w-64" />
                </div>
                <div className="mt-4 flex gap-1">
                  {[0, 1, 2, 3, 4, 5].map((stage) => (
                    <div key={stage} className="h-[5px] flex-1 rounded-full bg-navy/10" />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* The history, across the whole row. */}
        <div className="panel-glass px-5 py-6 sm:px-8 sm:py-7">
          <div className="space-y-7 motion-safe:animate-pulse">
            {/* The heading and, at the end of its row from md and under it before, the capsule of the two requests. */}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
              <div className="h-5 w-40 rounded-md bg-navy/15" />
              <div className="h-[46px] w-full rounded-full bg-navy/10 md:h-10 md:w-56" />
            </div>
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="flex gap-5">
                <div className="mt-1 h-3 w-28 shrink-0 rounded-full bg-navy/10 max-sm:hidden" />
                <div className="flex-1 space-y-3">
                  <div className="h-4 w-1/2 rounded-full bg-navy/15 sm:w-48" />
                  <div className="h-3 w-5/6 rounded-full bg-navy/10 sm:w-96" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
