import { defineCopy, useCopy, useLanguage } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const copy = defineCopy({
  th: { flag: '/flags/th.svg', label: 'ภาษาไทย (เปลี่ยนเป็น English)' },
  en: { flag: '/flags/us.svg', label: 'English (switch to ภาษาไทย)' },
})

/**
 * One flag that shows the current language (Thai first on every visit) and
 * switches to the other language when pressed.
 */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { language, setLanguage } = useLanguage()
  const t = useCopy(copy)

  return (
    <button
      type="button"
      onClick={() => setLanguage(language === 'th' ? 'en' : 'th')}
      aria-label={t.label}
      title={t.label}
      className={cn(
        'flex size-12 cursor-pointer items-center justify-center rounded-full transition-[background-color,transform] duration-200 outline-none hover:scale-105 hover:bg-white/60 focus-visible:ring-[3px] focus-visible:ring-ring/40 motion-reduce:hover:scale-100',
        className,
      )}
    >
      <img src={t.flag} alt="" className="h-6 w-9 rounded-[4px] object-cover shadow-xs ring-1 ring-black/10" />
    </button>
  )
}
