import { Button } from '@/components/ui/button'
import { defineCopy, StableText, useCopy } from '@/lib/i18n'
import { LINE_OFFICIAL_ACCOUNT } from '@/lib/links'
import { ChannelIcon } from './channel-icons'

const copy = defineCopy({
  th: { label: 'แชทผ่าน LINE', newTab: '(เปิดในแท็บใหม่)' },
  en: { label: 'Chat on LINE', newTab: '(opens in a new tab)' },
})

function supportsLineChatLink() {
  // LINE supports native chat links on iOS and Android. iPadOS can present a desktop user agent.
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export function LineContactWidget() {
  const t = useCopy(copy)
  const mobileChat = supportsLineChatLink()

  return (
    <Button
      asChild
      variant="outline"
      className="fixed right-[calc(1rem+env(safe-area-inset-right,0px))] bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] z-30 h-14 w-14 rounded-full border-[#06c755] bg-[#06c755] p-0 shadow-lg hover:bg-[#02b94d] sm:right-[calc(1.5rem+env(safe-area-inset-right,0px))] sm:bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:w-auto sm:border-border sm:bg-background sm:py-2 sm:pr-4 sm:pl-2 sm:hover:bg-muted"
    >
      <a
        href={mobileChat ? LINE_OFFICIAL_ACCOUNT.chatUrl : LINE_OFFICIAL_ACCOUNT.profileUrl}
        target={mobileChat ? undefined : '_blank'}
        rel={mobileChat ? undefined : 'noopener noreferrer'}
        aria-label={mobileChat ? t.label : `${t.label} ${t.newTab}`}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full sm:bg-[#06c755]">
          <ChannelIcon name="line" className="size-7 text-white" />
        </span>
        <StableText inline copy={copy} pick={(c) => c.label} className="max-sm:hidden" />
      </a>
    </Button>
  )
}
