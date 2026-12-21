import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import { cn } from './utils'

/**
 * Site language. Every visit starts in Thai; English is offered from the
 * navbar and lasts until the page is reloaded. Copy lives next to the
 * component that shows it, as one object per language made with
 * `defineCopy`, and is picked with `useCopy` or shown with `StableText`.
 */
export type Language = 'th' | 'en'

const languages: Language[] = ['th', 'en']

/** Copy in every language; `en` must have exactly the keys and types of `th`. */
export function defineCopy<T>(copy: { th: T; en: NoInfer<T> }) {
  return copy
}

interface LanguageState {
  language: Language
  setLanguage: (language: Language) => void
}

const LanguageContext = createContext<LanguageState | null>(null)

/** Holds the chosen language and sets `<html lang>` for screen readers and fonts. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>('th')

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  const value = useMemo(() => ({ language, setLanguage }), [language])
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage(): LanguageState {
  const state = useContext(LanguageContext)
  if (!state) throw new Error('useLanguage must be used inside <LanguageProvider>')
  return state
}

/** The copy for the current language. */
export function useCopy<T>(copy: { th: T; en: T }): T {
  return copy[useLanguage().language]
}

interface StableTextProps<T> {
  copy: { th: T; en: T }
  pick: (copy: T) => ReactNode
  /** Sits in a line of text or a button instead of taking its own block. */
  inline?: boolean
  className?: string
}

/**
 * Visible text that keeps the same size in every language: all translations
 * are laid out in one spot and only the current one is visible, so the box
 * is as big as the longest and switching language never moves anything
 * around it. Hidden translations are left out of screen readers and focus.
 */
export function StableText<T>({ copy, pick, inline = false, className }: StableTextProps<T>) {
  const { language } = useLanguage()

  return (
    <span className={cn(inline ? 'inline-grid justify-items-center' : 'grid', className)}>
      {languages.map((option) => (
        <span key={option} lang={option} className={cn('col-start-1 row-start-1', option !== language && 'invisible')}>
          {pick(copy[option])}
        </span>
      ))}
    </span>
  )
}
