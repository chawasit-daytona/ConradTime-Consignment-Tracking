import { Card, CardContent } from '@/components/ui/card'

/** Reserve the tracking layout on reload so the footer stays below the fold while the job loads. */
export function TrackingSkeleton() {
  return (
    <div role="status" className="min-h-dvh bg-muted/50 pt-8 pb-20 md:pt-10">
      <span className="sr-only">กำลังเปิดงานฝากขายของคุณ</span>
      <div aria-hidden="true" className="container-page space-y-6 md:space-y-8">
        <div className="flex h-9 items-center justify-between gap-4 motion-safe:animate-pulse">
          <div className="h-3 w-48 max-w-2/3 rounded-full bg-primary/10 sm:w-80" />
          <div className="h-4 w-8 rounded-full bg-primary/10 sm:w-36" />
        </div>

        <div className="frame-inset grid overflow-hidden rounded-2xl bg-primary text-white lg:grid-cols-[0.65fr_1.7fr] xl:grid-cols-[0.8fr_1.7fr]">
          <div className="aspect-[16/10] bg-white/10 motion-safe:animate-pulse max-lg:[mask-image:linear-gradient(black_50%,transparent)] sm:aspect-[5/2] lg:aspect-auto lg:[mask-image:linear-gradient(to_right,black_50%,transparent)]" />
          <div className="space-y-6 px-6 pt-1 pb-6 sm:px-8 sm:pb-7 lg:py-7 lg:ps-6">
            <div className="grid gap-6 motion-safe:animate-pulse md:grid-cols-2 md:gap-8 xl:gap-10">
              <div className="space-y-3 pt-1">
                <div className="h-3 w-1/3 rounded-full bg-gold-light/35" />
                <div className="h-7 w-5/6 rounded-md bg-white/20 max-sm:h-12" />
                <div className="h-3 w-2/5 rounded-full bg-white/15" />
              </div>
              <div className="grid grid-cols-2 gap-x-8 gap-y-5 py-1">
                {[0, 1, 2, 3].map((index) => (
                  <div key={index} className="space-y-2">
                    <div className="h-2.5 w-1/2 rounded-full bg-white/10" />
                    <div className="h-4 w-5/6 rounded-full bg-white/20" />
                  </div>
                ))}
                <div className="col-span-2 flex flex-wrap gap-x-6 gap-y-2">
                  <div className="h-4 w-32 rounded-full bg-white/10" />
                  <div className="h-4 w-36 rounded-full bg-white/10" />
                </div>
              </div>
            </div>
            <div className="glass-clear rounded-xl p-5 sm:px-6">
              <div className="space-y-3 motion-safe:animate-pulse">
                <div className="h-3 w-20 rounded-full bg-white/15" />
                <div className="h-6 w-2/5 rounded-md bg-gold-light/30" />
                <div className="grid grid-cols-6 gap-1 pt-2">
                  {[0, 1, 2, 3, 4, 5].map((step) => (
                    <div key={step} className="h-1.5 rounded-full bg-white/20 sm:mb-6" />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <Card>
          <CardContent className="space-y-6 motion-safe:animate-pulse sm:space-y-8">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="flex gap-3 sm:gap-4">
                <div className="mt-1 h-7 w-16 shrink-0 rounded bg-primary/10 sm:hidden" />
                <div className="mt-1.5 size-2.5 shrink-0 rounded-full bg-primary/15 sm:mt-0 sm:size-9" />
                <div className="flex-1 space-y-3 pt-1.5">
                  <div className="h-4 w-1/2 rounded-full bg-primary/15 sm:w-48" />
                  <div className="h-3 w-5/6 rounded-full bg-primary/10 sm:w-2/3" />
                  <div className="h-3 w-1/3 rounded-full bg-primary/10" />
                </div>
                <div className="mt-2 h-3 w-32 rounded-full bg-primary/10 max-sm:hidden" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
