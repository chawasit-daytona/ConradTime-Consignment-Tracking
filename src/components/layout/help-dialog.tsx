import { ArrowUpRight, MessageCircle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { defineCopy, useCopy } from '@/lib/i18n'
import { CONRAD_TIME_URL } from '@/lib/links'

const copy = defineCopy({
  th: {
    title: 'ให้เราช่วยดูแลคุณ',
    description:
      'หากมีคำถามเกี่ยวกับการฝากขาย ไม่พบเลข Tracking หรือไม่ได้รับรหัส OTP ทางอีเมล สามารถดูช่องทางติดต่อทีม Conrad Time ได้ที่เว็บไซต์ของเรา',
    website: 'เว็บไซต์ Conrad Time',
    close: 'ปิด',
    newTab: 'จะเปิดเว็บไซต์หลักในแท็บใหม่',
  },
  en: {
    title: "We're here to help",
    description:
      "If you have a question about your consignment, can't find your Tracking ID or didn't receive your code by email, you'll find all the ways to reach the Conrad Time team on our website.",
    website: 'Conrad Time website',
    close: 'Close',
    newTab: 'Opens our main website in a new tab',
  },
})

/** Centered icon dialog adapted from blocks.so `dialog-02` (MIT). */
export function HelpDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useCopy(copy)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <div className="flex justify-center pt-2">
          <span className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <MessageCircle className="size-6" aria-hidden="true" />
          </span>
        </div>

        <DialogHeader className="gap-0 text-center">
          <DialogTitle className="text-center text-balance">{t.title}</DialogTitle>
          <DialogDescription className="mx-auto mt-2 text-center text-pretty sm:max-w-[90%]">
            {t.description}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="flex-col gap-2 sm:flex-row sm:gap-3">
          <Button asChild className="w-full sm:flex-1">
            <a href={CONRAD_TIME_URL} target="_blank" rel="noopener noreferrer">
              {t.website} <ArrowUpRight aria-hidden="true" />
            </a>
          </Button>
          <DialogClose asChild>
            <Button variant="outline" className="w-full sm:flex-1">{t.close}</Button>
          </DialogClose>
        </DialogFooter>
        <p className="-mt-2 text-center text-xs text-muted-foreground">{t.newTab}</p>
      </DialogContent>
    </Dialog>
  )
}
