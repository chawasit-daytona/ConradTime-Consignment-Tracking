import * as React from 'react'

import { cn } from '@/lib/utils'

interface PinInputProps extends Omit<React.ComponentProps<'input'>, 'value' | 'onChange' | 'type' | 'maxLength'> {
  value: string
  onValueChange: (value: string) => void
  length?: number
  /** Show bullets instead of digits. */
  masked?: boolean
  /** Digits only (a PIN), or English letters and digits shown as capitals (a one-time code). */
  charset?: 'numeric' | 'alphanumeric'
}

/**
 * Character boxes for a numeric PIN or a one-time code of letters and
 * digits. Like shadcn/ui's InputOTP, one real input sits invisibly over the
 * boxes, so typing, Backspace, paste and screen readers all work on a single
 * field. The caret is pinned to the end so characters are always appended or
 * removed from the right.
 */
export function PinInput({
  value,
  onValueChange,
  length = 6,
  masked = true,
  charset = 'numeric',
  // A one-time code can pass "one-time-code", so phones offer the code from the email or message.
  autoComplete = 'off',
  className,
  onFocus,
  onBlur,
  ...props
}: PinInputProps) {
  const [focused, setFocused] = React.useState(false)
  const activeIndex = Math.min(value.length, length - 1)

  const keepCaretAtEnd = (input: HTMLInputElement) => {
    const end = input.value.length
    if (input.selectionStart !== end || input.selectionEnd !== end) input.setSelectionRange(end, end)
  }

  return (
    <div data-slot="pin-input" className={cn('relative', className)}>
      <input
        {...props}
        type={masked ? 'password' : 'text'}
        inputMode={charset === 'numeric' ? 'numeric' : 'text'}
        autoCapitalize={charset === 'numeric' ? undefined : 'characters'}
        autoCorrect="off"
        spellCheck={false}
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => onValueChange(
          (charset === 'numeric' ? event.target.value.replace(/\D/g, '') : event.target.value.replace(/[^a-z0-9]/gi, '').toUpperCase()).slice(0, length),
        )}
        onSelect={(event) => keepCaretAtEnd(event.currentTarget)}
        onFocus={(event) => { setFocused(true); keepCaretAtEnd(event.currentTarget); onFocus?.(event) }}
        onBlur={(event) => { setFocused(false); onBlur?.(event) }}
        className="absolute inset-0 z-10 size-full cursor-text opacity-0 disabled:cursor-not-allowed"
      />

      <div aria-hidden="true" className="grid gap-1.5 sm:gap-2" style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}>
        {Array.from({ length }, (_, index) => {
          const digit = value[index]
          const active = focused && index === activeIndex

          return (
            <div
              key={index}
              data-active={active || undefined}
              className={cn(
                'flex h-12 items-center justify-center rounded-lg border border-input bg-background text-lg font-medium text-foreground shadow-xs transition-[color,box-shadow,border-color] tabular-nums',
                'data-active:border-ring data-active:ring-[3px] data-active:ring-ring/25',
              )}
            >
              {digit
                ? (masked ? '•' : digit)
                : active && <span className="h-5 w-px animate-pulse bg-foreground" />}
            </div>
          )
        })}
      </div>
    </div>
  )
}
