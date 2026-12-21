import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { Pause, Play } from 'lucide-react'

import { defineCopy, StableText, useCopy } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const copy = defineCopy({
  th: {
    heading: 'วิธีติดตามงาน 3 ขั้นตอน',
    steps: [
      { title: 'กรอกเลข Tracking', description: 'ดูเลข Tracking จากใบรับฝาก แล้วกรอกเพื่อค้นหางานของคุณ' },
      { title: 'ยืนยันด้วยรหัส OTP', description: 'กรอกรหัส OTP 6 ตัวที่ส่งไปยังอีเมลของคุณ' },
      { title: 'ติดตามได้อย่างสบายใจ', description: 'ดูสถานะ Timeline และหลักฐานในแต่ละขั้นตอน' },
    ],
    video: 'วิดีโอสาธิต: กรอกเลข Tracking กดติดตามสถานะ กรอกรหัส OTP แล้วดูสถานะงานฝากขาย Timeline และหลักฐาน',
    play: 'เล่นวิดีโอสาธิต',
    pause: 'หยุดวิดีโอสาธิต',
    choose: 'เลือกขั้นตอน',
    step: 'ขั้นตอนที่',
  },
  en: {
    heading: 'Track your consignment in 3 steps',
    steps: [
      { title: 'Enter your Tracking ID', description: 'Enter the Tracking ID from your consignment receipt' },
      { title: 'Confirm with a code', description: 'Enter the code we sent to your email' },
      { title: 'Follow along with peace of mind', description: 'See status, timeline and evidence' },
    ],
    video: 'Demo video: enter a Tracking ID, press Track status, enter the emailed code, then view the status, timeline and evidence',
    play: 'Play demo video',
    pause: 'Pause demo video',
    choose: 'Choose a step',
    step: 'Step',
  },
})

/** The second in the demo video where each step begins (set in the video's storyboard). */
const STEP_STARTS = [0, 5, 9.6]

const stepAt = (time: number) => STEP_STARTS.reduce((found, start, index) => (time >= start ? index : found), 0)

/**
 * Where a step card sits in the phone deck: 0 is the card in front, 1 and 2
 * are behind it, each a little higher, smaller and fainter, so their top edges
 * peek out above the front card. Only the front card shows its words; the
 * others are blank sheets. On a swap the leaving card's words go quickly and
 * the arriving card's words come in just after, so while the arriving card is
 * still see-through, the words behind it are already gone.
 */
const DECK = [
  { y: 0, scale: 1, opacity: 1, words: 1, z: 3 },
  { y: -12, scale: 0.95, opacity: 0.55, words: 0, z: 2 },
  { y: -24, scale: 0.9, opacity: 0.3, words: 0, z: 1 },
]

/**
 * How-to video beside the three steps: it walks through the real sign-in
 * (tracking code, one-time code, status page and evidence) and the step it is showing lights up.
 * Pressing a step plays that part of the video. Video and steps share the row
 * equally; on phones the video comes first and the steps become a deck that
 * shows one card at a time: as the video moves on, the next card comes
 * forward and down from behind and the last one drops to the back. Dashes
 * under the deck show the step and switch it. Step list adapted from blocks.so
 * `onboarding-03` (MIT).
 */
export function HowItWorks() {
  const t = useCopy(copy)
  const [activeStep, setActiveStep] = useState<number | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const front = activeStep ?? 0

  const playStep = (index: number) => {
    setActiveStep(index)
    const video = videoRef.current
    if (!video) return
    video.currentTime = STEP_STARTS[index]!
    video.play().catch(() => {})
  }

  return (
    <section id="how-it-works" aria-labelledby="how-it-works-title" className="container-page grid scroll-mt-24 gap-8 lg:grid-cols-2 lg:gap-10">
      <h2 id="how-it-works-title" className="sr-only">
        {t.heading}
      </h2>

      <DemoVideo videoRef={videoRef} onStep={setActiveStep} label={t.video} playLabel={t.play} pauseLabel={t.pause} />

      <div>
        {/* Phones: all cards share one spot (the deck, with room above for the cards behind); from lg, one row each. */}
        <ol className="grid pt-6 lg:h-full lg:grid-rows-3 lg:gap-4 lg:pt-0">
          {t.steps.map((_, index) => {
            const depth = DECK[(index - front + DECK.length) % DECK.length]!
            const words = cn('transition-opacity max-lg:opacity-(--deck-words)', depth.words ? 'duration-300 max-lg:delay-150' : 'duration-150')
            return (
              <li
                key={index}
                aria-current={activeStep === index ? 'step' : undefined}
                className={cn(
                  'col-start-1 row-start-1 origin-top transition-[translate,scale] duration-500 ease-out motion-reduce:transition-none',
                  'max-lg:z-(--deck-z) max-lg:translate-y-(--deck-y) max-lg:scale-(--deck-scale)',
                  ['lg:row-start-1', 'lg:row-start-2', 'lg:row-start-3'][index],
                )}
                style={{
                  '--deck-y': `${depth.y}px`,
                  '--deck-scale': depth.scale,
                  '--deck-opacity': depth.opacity,
                  '--deck-words': depth.words,
                  '--deck-z': depth.z,
                } as CSSProperties}
              >
                <button
                  type="button"
                  onClick={() => playStep(index)}
                  // Same liquid glass as the tracking form card; the step the video is on gets a gold edge. The deck fades
                  // the card itself, not the list item, because a faded ancestor would cut the glass off from the page it blurs.
                  className={cn(
                    'glass flex size-full cursor-pointer items-center gap-5 rounded-[16px] border border-black/10 bg-white/30 px-6 py-5 text-left shadow-[inset_0_4px_4px_0_rgb(255_255_255/0.25),0_18px_50px_-24px_rgb(12_35_64/0.25)] transition-[border-color,background-color,opacity] duration-500 outline-none hover:border-gold/35 hover:bg-white/45 focus-visible:ring-[3px] focus-visible:ring-ring/40 max-lg:opacity-(--deck-opacity)',
                    activeStep === index && 'border-gold/50 bg-white/55 hover:border-gold/50 hover:bg-white/55',
                  )}
                >
                  <span
                    className={cn('w-9 shrink-0 font-heading text-3xl leading-none text-gold', words)}
                    aria-hidden="true"
                  >
                    0{index + 1}
                  </span>
                  <span className={cn('block', words)}>
                    <span className="block font-medium text-foreground">
                      <StableText copy={copy} pick={(c) => c.steps[index]!.title} />
                    </span>
                    <span className="mt-1 block text-sm leading-6 text-muted-foreground">
                      <StableText copy={copy} pick={(c) => c.steps[index]!.description} />
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>

        {/* Phones only: one dash per step; the current one is longer and gold. */}
        <div role="group" aria-label={t.choose} className="mt-3 flex justify-center gap-1 lg:hidden">
          {t.steps.map((step, index) => (
            <button
              key={index}
              type="button"
              onClick={() => playStep(index)}
              aria-label={`${t.step} ${index + 1}: ${step.title}`}
              aria-pressed={front === index}
              className="cursor-pointer px-1 py-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
            >
              <span
                className={cn(
                  'block h-1 rounded-full transition-[width,background-color] duration-500',
                  front === index ? 'w-10 bg-gold' : 'w-5 bg-black/15',
                )}
              />
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

/**
 * The demo plays muted and looped, only while it is on screen, and never by
 * itself for people who ask for reduced motion (they can press play). Once
 * someone pauses it, scrolling back does not restart it. Its edges fade into
 * the page along a smooth curve instead of ending in a hard frame. The fade
 * lies inside the column, with nothing outside it: no shadow or spill, so the
 * page stays clean up to the frame, which is the same size as the step cards
 * beside it.
 */
interface DemoVideoProps {
  videoRef: RefObject<HTMLVideoElement | null>
  onStep: (index: number | null) => void
  label: string
  playLabel: string
  pauseLabel: string
}

function DemoVideo({ videoRef, onStep, label, playLabel, pauseLabel }: DemoVideoProps) {
  const pausedByUser = useRef(false)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) video.pause()
        else if (!pausedByUser.current) video.play().catch(() => {})
      },
      { threshold: 0.25 },
    )
    observer.observe(video)
    return () => observer.disconnect()
  }, [videoRef])

  const toggle = () => {
    const video = videoRef.current
    if (!video) return
    pausedByUser.current = !video.paused
    if (video.paused) video.play().catch(() => {})
    else video.pause()
  }

  return (
    <div className="relative aspect-[16/10] w-full self-center [--feather:16px] lg:[--feather:28px]">
      <video
        ref={videoRef}
        className="feather-edges absolute inset-0 size-full object-cover"
        src="/media/how-it-works-demo.mp4"
        poster="/media/how-it-works-demo.jpg"
        muted
        loop
        playsInline
        preload="none"
        aria-label={label}
        // Any play, including one started from a step card, means the visitor wants it running.
        onPlay={() => { pausedByUser.current = false; setPlaying(true) }}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => onStep(stepAt(event.currentTarget.currentTime))}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? pauseLabel : playLabel}
        className="glass absolute right-3 bottom-3 flex size-10 items-center justify-center rounded-full border border-black/10 bg-white/60 text-foreground shadow-[inset_0_2px_2px_0_rgb(255_255_255/0.4)] transition-colors outline-none hover:bg-white/80 focus-visible:ring-[3px] focus-visible:ring-ring/40"
      >
        {playing ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4 translate-x-px" aria-hidden="true" />}
      </button>
    </div>
  )
}
