/** Reserve the tracking layout on reload so the footer stays below the fold while the job loads. */
export function TrackingSkeleton() {
  return (
    <div role="status" className="theme-night min-h-dvh pt-6 pb-20 md:pt-8">
      <span className="sr-only">กำลังเปิดงานฝากขายของคุณ</span>
      <div aria-hidden="true" className="container-page space-y-6 md:space-y-8">
        <div className="flex h-9 items-center justify-between gap-4 motion-safe:animate-pulse">
          <div className="h-3 w-40 rounded-full bg-white/10 sm:w-64" />
          <div className="h-3 w-28 rounded-full bg-white/10" />
        </div>

        {/* The watch: its picture, with its name and facts beside it (under it on phones). */}
        <div className="flex flex-col gap-7 motion-safe:animate-pulse sm:flex-row sm:items-center sm:gap-8 lg:gap-15">
          <div className="aspect-[4/3] shrink-0 rounded-3xl bg-white/8 sm:aspect-[4/5] sm:w-56 sm:rounded-[28px] lg:w-80" />
          <div className="min-w-0 flex-1 space-y-5">
            <div className="h-3 w-16 rounded-full bg-gold-light/35" />
            <div className="h-11 w-3/5 rounded-md bg-white/15 lg:h-16" />
            <div className="h-px bg-gold-light/20" />
            <div className="grid grid-cols-2 gap-x-4 gap-y-5 lg:grid-cols-3 xl:grid-cols-5">
              {[0, 1, 2, 3, 4].map((fact) => (
                <div key={fact} className="space-y-2.5">
                  <div className="h-3 w-3/5 rounded-full bg-white/10" />
                  <div className="h-4 w-4/5 rounded-full bg-white/15" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Progress: the status in words, then the line of six stages. */}
        <div className="panel-night px-5 py-6 sm:px-8 sm:py-7">
          <div className="motion-safe:animate-pulse xl:flex xl:items-center xl:gap-11">
            <div className="space-y-3.5 xl:w-[23rem] xl:shrink-0">
              <div className="h-5 w-32 rounded-md bg-white/15" />
              <div className="h-3 w-24 rounded-full bg-gold-light/35" />
              <div className="h-8 w-4/5 rounded-md bg-white/15 sm:w-64" />
              <div className="h-3 w-48 rounded-full bg-white/10" />
            </div>
            <div className="mt-7 grid grid-cols-6 max-md:hidden xl:mt-0 xl:flex-1">
              {[0, 1, 2, 3, 4, 5].map((stage) => (
                <div key={stage} className="flex flex-col items-center gap-3">
                  <div className="size-[22px] rounded-full bg-white/15" />
                  <div className="h-3 w-3/5 rounded-full bg-white/10" />
                </div>
              ))}
            </div>
            <div className="mt-6 space-y-5 md:hidden">
              {[0, 1, 2, 3, 4, 5].map((stage) => (
                <div key={stage} className="flex items-center gap-4">
                  <div className="size-[22px] shrink-0 rounded-full bg-white/15" />
                  <div className="h-3 w-2/5 rounded-full bg-white/10" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:gap-8 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
          <div className="panel-night px-5 py-6 sm:px-8 sm:py-7">
            <div className="space-y-7 motion-safe:animate-pulse">
              <div className="h-5 w-40 rounded-md bg-white/15" />
              {[0, 1, 2, 3, 4].map((row) => (
                <div key={row} className="flex gap-5">
                  <div className="mt-1 h-3 w-28 shrink-0 rounded-full bg-white/10 max-sm:hidden" />
                  <div className="flex-1 space-y-3">
                    <div className="h-4 w-1/2 rounded-full bg-white/15 sm:w-48" />
                    <div className="h-3 w-5/6 rounded-full bg-white/10" />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="panel-night px-5 py-6 max-lg:hidden sm:px-7 sm:py-7">
            <div className="space-y-4 motion-safe:animate-pulse">
              <div className="h-5 w-44 rounded-md bg-white/15" />
              {[0, 1, 2].map((row) => (
                <div key={row} className="h-[78px] rounded-[12px] bg-white/6" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
