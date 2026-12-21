import { useId } from 'react'
import { Banknote, Handshake, Megaphone, Radar } from 'lucide-react'

import { defineCopy, useCopy } from '@/lib/i18n'

const copy = defineCopy({
  th: {
    whyTitle: 'ทำไมต้องคอนราดไทม์',
    whyIntro: [
      'ให้การฝากขายนาฬิกาเรือนสำคัญเป็นเรื่องง่าย',
      'พร้อมทีมงานดูแลทุกขั้นตอน',
    ],
    benefits: [
      {
        title: 'ให้ราคาสูง',
        description: 'ทีมงานมืออาชีพประเมินราคานาฬิกาฝากขาย เพื่อให้คุณได้ราคาใกล้เคียงราคาตลาด พร้อมรับสิทธิ์พิเศษสำหรับบริการต่าง ๆ',
      },
      {
        title: 'ขายได้รวดเร็ว',
        description: 'ทีมช่วยทำผ่านคอนเทนต์นาฬิกาผ่านช่องทางต่างๆ รวมถึงการโปรโทมของค่าโฆษณา เพื่อเพิ่มโอกาสเข้าถึงผู้ที่กำลังมองหานาฬิกา',
      },
      {
        title: 'ดูแลจบทุกขั้นตอน',
        description: 'ทีมงานช่วยดูแลตั้งแต่รับฝาก ตรวจสภาพ จัดทำข้อตกลงเป็นลายลักษณ์อักษร ไปจนถึงการขายและจ่ายเงิน มีการจัดเก็บปลอดภัยระดับธนาคาร',
      },
      {
        title: 'ติดตามได้ทุกขั้นตอน',
        description: 'ดูสถานะ ความคืบหน้า และหลักฐานได้ง่าย ๆ บนเว็บไซต์ เพียงกรอกเลข Tracking และ ยืนยันด้วยรหัสที่ส่งทางอีเมล',
      },
    ],
  },
  en: {
    whyTitle: 'Why Conrad Time',
    whyIntro: [
      'We make it easy to consign your watch',
      'Full support from our team at every step.',
    ],
    benefits: [
      {
        title: 'Competitive prices',
        description: 'Our specialists appraise your watch and help set a consignment price in line with the market. You also get exclusive benefits when you use our services.',
      },
      {
        title: 'Faster sales',
        description: 'Our team creates content to showcase your watch across multiple channels and uses paid advertising to reach potential buyers.',
      },
      {
        title: 'We handle every step',
        description: 'We receive and inspect your watch, prepare a written agreement, and handle the sale and payout. We store your watch with bank-grade security.',
      },
      {
        title: 'Track every step',
        description: 'Enter your Tracking ID and the one-time code sent to your email to view your consignment status, updates, and supporting records online.',
      },
    ],
  },
})

const benefitIcons = [Banknote, Megaphone, Handshake, Radar]

/** The shop's four consignment benefits. */
export function ConsignmentBenefits() {
  const t = useCopy(copy)
  const id = useId()

  return (
    <section id="why-conrad-time" aria-labelledby={`${id}-why`} className="container-page scroll-mt-28">
      <div className="py-4 md:py-6">
        <h2 id={`${id}-why`} className="text-center font-sans text-xs tracking-[0.2em] text-muted-foreground uppercase">
          {t.whyTitle}
        </h2>
        <p className="mx-auto mt-4 max-w-lg text-center text-base leading-7 text-balance text-foreground">
          {t.whyIntro[0]}{' '}
          <span className="sm:block">{t.whyIntro[1]}</span>
        </p>
        <ul className="mt-8 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 sm:gap-x-8 lg:mt-9 lg:grid-cols-4">
          {t.benefits.map((benefit, index) => {
            const Icon = benefitIcons[index]!
            return (
              <li key={index} className="mx-auto row-span-3 mb-6 grid w-full min-w-0 max-w-xs grid-rows-subgrid justify-items-center text-center lg:mb-0">
                <span className="flex size-11 items-center justify-center rounded-lg bg-navy text-white shadow-sm">
                  <Icon className="size-5" strokeWidth={1.5} aria-hidden="true" />
                </span>
                <h3 className="w-full min-w-0 font-sans text-lg leading-7 font-medium text-balance">{benefit.title}</h3>
                <p className="w-full min-w-0 text-base leading-7 text-pretty text-muted-foreground">{benefit.description}</p>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
