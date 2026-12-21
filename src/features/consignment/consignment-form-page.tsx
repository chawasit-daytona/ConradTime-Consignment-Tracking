import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { Check, ChevronDown, FileCheck2, ImagePlus, Info, Package, Watch, X } from 'lucide-react'
import { Link } from 'react-router-dom'

import { BrandLockup } from '@/components/layout/brand'
import { LanguageSwitcher } from '@/components/layout/language-switcher'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { defineCopy, useCopy } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import {
  CONSIGNMENT_PHOTO_TYPES,
  emptyConsignmentDraft,
  firstMissingConsignmentField,
  MAX_CONSIGNMENT_PHOTOS,
  validateConsignmentPhotos,
} from './consignment-form-model'
import type { ConsignmentDraft, ConsignmentField, ConsignmentPhotoError, ConsignmentStep } from './consignment-form-model'

const copy = defineCopy({
  th: {
    pageTitle: 'แบบฟอร์มฝากขายตัวอย่าง | Conrad Time',
    home: 'กลับหน้าเว็บไซต์ Conrad Time',
    prototype: 'แบบฟอร์มตัวอย่าง · ยังไม่ส่งข้อมูลหรือรูปถึงทีมงานและ LINE',
    title: 'ส่งข้อมูลนาฬิกาเพื่อประเมินราคา',
    steps: ['ข้อมูลลูกค้า', 'ข้อมูลนาฬิกา', 'เพิ่มรูป'],
    descriptions: ['ข้อมูลสำหรับให้ทีมงานติดต่อกลับ', 'รายละเอียดสำหรับประเมินเบื้องต้น', 'แนบอย่างน้อย 1 ภาพ สูงสุด 4 ภาพ'],
    stepLabel: 'ขั้นตอนกรอกข้อมูล',
    fields: { name: 'ชื่อผู้ติดต่อ', phone: 'เบอร์ติดต่อ', brand: 'ยี่ห้อ', model: 'รุ่น', year: 'ปี', used: 'เคยใช้งานหรือไม่' },
    placeholders: { name: 'ชื่อของคุณ', phone: 'เบอร์ที่ติดต่อได้', brand: 'เช่น Rolex', model: 'เช่น Datejust 41', year: 'เช่น 2022' },
    yearUnknown: 'ไม่ทราบปี',
    unknown: 'ไม่ทราบ',
    chooseUsage: 'เลือกสภาพการใช้งาน',
    unused: 'ไม่เคยใช้งาน',
    used: 'เคยใช้งาน',
    accessories: 'อุปกรณ์ที่มี',
    box: 'กล่อง',
    warranty: 'ใบประกัน',
    accessoriesHint: 'เลือกเฉพาะรายการที่มี หากไม่มีไม่ต้องเลือก',
    has: 'มี',
    hasNot: 'ไม่มี',
    photos: 'รูปนาฬิกาและอุปกรณ์',
    choosePhotos: 'เลือกภาพ',
    photoHint: 'JPG, PNG หรือ WebP ไม่เกิน 8 MB ต่อภาพ',
    photoLocal: 'ใช้แสดงตัวอย่างในหน้านี้เท่านั้น ไม่มีการอัปโหลด',
    photoLabels: ['หน้าปัด', 'ด้านข้าง', 'ฝาหลัง', 'อุปกรณ์ / ภาพเพิ่มเติม'],
    photoAlt: 'ภาพนาฬิกาที่เลือก',
    removePhoto: 'ลบภาพที่',
    back: 'ย้อนกลับ',
    next: 'ถัดไป',
    review: 'ตรวจสอบข้อมูล',
    reviewDescription: 'ข้อมูลลูกค้า นาฬิกา และรูปที่เตรียมไว้',
    reviewNotice: 'นี่คือตัวอย่างข้อมูลเท่านั้น ยังไม่มีการบันทึกหรือส่งคำขอถึงทีมงานและ LINE',
    editPhotos: 'แก้ไขรูป',
    editCustomer: 'แก้ไขข้อมูลลูกค้า',
    editWatch: 'แก้ไขข้อมูลนาฬิกา',
    footer: 'ข้อมูลและรูปจะหายเมื่อรีเฟรชหรือออกจากหน้านี้',
    errors: {
      CUSTOMER_REQUIRED: 'กรุณากรอกชื่อและเบอร์ติดต่อให้ครบ',
      WATCH_REQUIRED: 'กรุณากรอกยี่ห้อ รุ่น ปี และเลือกการใช้งานให้ครบ หรือเลือกไม่ทราบปี',
      PHOTOS_REQUIRED: 'กรุณาเพิ่มรูปอย่างน้อย 1 ภาพ สูงสุด 4 ภาพ',
      PHOTO_LIMIT: 'เพิ่มได้สูงสุด 4 ภาพ กรุณาลบภาพเดิมก่อนเพิ่ม',
      PHOTO_TYPE: 'เลือกภาพ JPG, PNG หรือ WebP เท่านั้น',
      PHOTO_SIZE: 'เลือกภาพที่มีขนาดมากกว่า 0 และไม่เกิน 8 MB ต่อภาพ',
      PHOTO_PREVIEW: 'เปิดภาพตัวอย่างไม่สำเร็จ กรุณาเลือกภาพใหม่อีกครั้ง',
    },
  },
  en: {
    pageTitle: 'Consignment Form Preview | Conrad Time',
    home: 'Back to the Conrad Time website',
    prototype: 'Form prototype · No information or photos are sent to the team or LINE',
    title: 'Tell us about your watch for an appraisal',
    steps: ['Your details', 'Watch details', 'Photos'],
    descriptions: ['Your contact information', 'Details for an initial appraisal', 'Choose 1–4 photos'],
    stepLabel: 'Form steps',
    fields: { name: 'Contact name', phone: 'Phone number', brand: 'Brand', model: 'Model', year: 'Year', used: 'Has it been worn?' },
    placeholders: { name: 'Your name', phone: 'A number we can contact', brand: 'e.g. Rolex', model: 'e.g. Datejust 41', year: 'e.g. 2022' },
    yearUnknown: 'Year unknown',
    unknown: 'Unknown',
    chooseUsage: 'Choose condition',
    unused: 'Unworn',
    used: 'Worn',
    accessories: 'Accessories you have',
    box: 'Box',
    warranty: 'Warranty papers',
    accessoriesHint: 'Select the items you have. Leave both unchecked if you have neither.',
    has: 'Included',
    hasNot: 'Not included',
    photos: 'Watch and accessory photos',
    choosePhotos: 'Choose photos',
    photoHint: 'JPG, PNG or WebP, up to 8 MB per photo',
    photoLocal: 'Photos are previewed on this page only. Nothing is uploaded.',
    photoLabels: ['Dial', 'Side', 'Caseback', 'Accessories / extra view'],
    photoAlt: 'Selected watch photo',
    removePhoto: 'Remove photo',
    back: 'Back',
    next: 'Next',
    review: 'Review details',
    reviewDescription: 'Your contact details, watch and selected photos',
    reviewNotice: 'This is a preview only. No inquiry has been saved or sent to the team or LINE.',
    editPhotos: 'Edit photos',
    editCustomer: 'Edit contact details',
    editWatch: 'Edit watch details',
    footer: 'Your information and photos clear when you refresh or leave this page.',
    errors: {
      CUSTOMER_REQUIRED: 'Enter your name and phone number.',
      WATCH_REQUIRED: 'Enter the brand, model and year, and select the condition. You can mark the year as unknown.',
      PHOTOS_REQUIRED: 'Choose at least 1 photo and no more than 4.',
      PHOTO_LIMIT: 'You can add up to 4 photos. Remove an existing photo before adding more.',
      PHOTO_TYPE: 'Choose JPG, PNG or WebP images only.',
      PHOTO_SIZE: 'Choose photos larger than 0 bytes and no larger than 8 MB each.',
      PHOTO_PREVIEW: 'The photo preview could not be opened. Choose your photos again.',
    },
  },
})

type PhotoPreview = { id: number; url: string }
type ErrorCode = ConsignmentPhotoError | 'CUSTOMER_REQUIRED' | 'WATCH_REQUIRED' | 'PHOTOS_REQUIRED' | 'PHOTO_PREVIEW'
type FormError = { code: ErrorCode; field?: ConsignmentField | 'photos' }
const inputClass = 'h-12 bg-muted/30 md:text-base'
const selectClass = 'h-12 w-full min-w-0 appearance-none rounded-lg border border-input bg-muted/30 py-2 ps-3 pe-10 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 aria-invalid:border-destructive'

/** Standalone frontend prototype: all draft data stays in React memory and photo previews use local object URLs. */
export function ConsignmentFormPage() {
  const t = useCopy(copy)
  const id = useId()
  const [draft, setDraft] = useState<ConsignmentDraft>(emptyConsignmentDraft)
  const [step, setStep] = useState<ConsignmentStep>(0)
  const [showingReview, setShowingReview] = useState(false)
  const [photos, setPhotos] = useState<PhotoPreview[]>([])
  const [error, setError] = useState<FormError | null>(null)
  const fields = useRef<Partial<Record<ConsignmentField, HTMLInputElement | HTMLSelectElement>>>({})
  const title = useRef<HTMLHeadingElement>(null)
  const choosePhotos = useRef<HTMLButtonElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const pendingFocus = useRef<ConsignmentField | 'photos' | 'heading' | null>(null)
  const photoUrls = useRef(new Set<string>())
  const photoSequence = useRef(0)

  useEffect(() => { document.title = t.pageTitle }, [t.pageTitle])
  useEffect(() => () => {
    photoUrls.current.forEach((url) => URL.revokeObjectURL(url))
    photoUrls.current.clear()
  }, [])

  useLayoutEffect(() => {
    const targetName = pendingFocus.current
    if (!targetName) return
    pendingFocus.current = null
    const target = targetName === 'heading' ? title.current : targetName === 'photos' ? choosePhotos.current : fields.current[targetName]
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'nearest', behavior: 'auto' })
  }, [step, showingReview, error, photos])

  const update = <K extends keyof ConsignmentDraft>(key: K, value: ConsignmentDraft[K]) => {
    setDraft((previous) => ({ ...previous, [key]: value }))
    setError(null)
  }

  const moveTo = (target: ConsignmentStep) => {
    if (target === step && !showingReview) return
    pendingFocus.current = 'heading'
    setError(null)
    setStep(target)
    setShowingReview(false)
  }

  const validate = (target: ConsignmentStep) => {
    const missing = firstMissingConsignmentField(target, draft, photos.length)
    if (!missing) return true
    pendingFocus.current = missing
    setStep(target)
    setShowingReview(false)
    setError({ code: target === 0 ? 'CUSTOMER_REQUIRED' : target === 1 ? 'WATCH_REQUIRED' : 'PHOTOS_REQUIRED', field: missing })
    return false
  }

  const navigateStep = (target: ConsignmentStep) => {
    if (!showingReview && target > step) {
      for (let current = 0; current < target; current += 1) {
        if (!validate(current as ConsignmentStep)) return
      }
    }
    moveTo(target)
  }

  const proceed = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (showingReview || !validate(step)) return
    if (step < 2) moveTo((step + 1) as ConsignmentStep)
    else {
      for (const current of [0, 1, 2] as const) if (!validate(current)) return
      pendingFocus.current = 'heading'
      setError(null)
      setShowingReview(true)
    }
  }

  const addPhotos = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.currentTarget.files ?? [])
    event.currentTarget.value = ''
    if (!selected.length) return
    const problem = validateConsignmentPhotos(selected, photos.length)
    if (problem) { setError({ code: problem, field: 'photos' }); return }
    const added: PhotoPreview[] = []
    try {
      selected.forEach((file) => {
        const url = URL.createObjectURL(file)
        photoUrls.current.add(url)
        added.push({ id: ++photoSequence.current, url })
      })
    } catch {
      added.forEach(({ url }) => { URL.revokeObjectURL(url); photoUrls.current.delete(url) })
      setError({ code: 'PHOTO_PREVIEW', field: 'photos' })
      return
    }
    setPhotos((previous) => [...previous, ...added])
    setError(null)
  }

  const removePhoto = (photo: PhotoPreview) => {
    URL.revokeObjectURL(photo.url)
    photoUrls.current.delete(photo.url)
    pendingFocus.current = 'photos'
    setPhotos((previous) => previous.filter(({ id: photoId }) => photoId !== photo.id))
    setError(null)
  }

  const textField = (name: Exclude<ConsignmentField, 'used'>, options: { type?: string; maxLength?: number } = {}) => (
    <div className="min-w-0 space-y-2.5">
      <div className="flex min-h-5 flex-wrap items-center justify-between gap-2">
        <Label htmlFor={`${id}-${name}`}>{t.fields[name]}</Label>
        {name === 'year' && (
          <label className="inline-flex min-h-6 cursor-pointer items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={draft.yearUnknown} onChange={(event) => update('yearUnknown', event.target.checked)} className="size-4 accent-navy" />
            {t.yearUnknown}
          </label>
        )}
      </div>
      <Input
        ref={(element) => { if (element) fields.current[name] = element; else delete fields.current[name] }}
        id={`${id}-${name}`}
        name={name}
        type={options.type ?? 'text'}
        maxLength={options.maxLength ?? 80}
        autoComplete="off"
        value={name === 'year' && draft.yearUnknown ? '' : draft[name]}
        disabled={name === 'year' && draft.yearUnknown}
        required={name !== 'year' || !draft.yearUnknown}
        placeholder={name === 'year' && draft.yearUnknown ? t.unknown : t.placeholders[name]}
        onChange={(event) => update(name, event.target.value)}
        className={inputClass}
        aria-invalid={error?.field === name || undefined}
        aria-describedby={error?.field === name ? `${id}-error` : undefined}
      />
    </div>
  )

  const photoGrid = (editable: boolean) => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Array.from({ length: editable ? MAX_CONSIGNMENT_PHOTOS : photos.length }, (_, index) => {
        const photo = photos[index]
        return (
          <div key={photo?.id ?? `empty-${index}`} className="relative flex aspect-[5/4] min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed bg-muted/30 p-2 text-center text-xs text-muted-foreground">
            {photo ? (
              <>
                <img src={photo.url} alt={`${t.photoAlt} ${index + 1}`} className="absolute inset-0 size-full object-cover" />
                {editable && (
                  <Button type="button" variant="outline" size="icon" className="absolute top-1 right-1 size-9 rounded-full" aria-label={`${t.removePhoto} ${index + 1}`} onClick={() => removePhoto(photo)}>
                    <X className="size-4" aria-hidden="true" />
                  </Button>
                )}
              </>
            ) : (
              <><ImagePlus className="size-5 text-bronze" aria-hidden="true" /><span>{t.photoLabels[index]}</span></>
            )}
          </div>
        )
      })}
    </div>
  )

  return (
    <>
      <header className="bg-navy text-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" aria-label={t.home} className="rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-gold-light/70"><BrandLockup tone="light" /></Link>
          <LanguageSwitcher className="hover:bg-white/10 focus-visible:ring-gold-light/70" />
        </div>
      </header>
      <main id="main" className="min-h-[calc(100svh-4rem)] bg-muted/40 px-4 py-6 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-3xl">
          <p className="mb-4 flex items-start gap-2 text-sm leading-6 text-muted-foreground"><Info className="mt-1 size-4 shrink-0" aria-hidden="true" />{t.prototype}</p>
          <section className="overflow-hidden rounded-2xl border bg-card shadow-sm" aria-labelledby={`${id}-title`}>
            <header className="flex items-center justify-between gap-5 bg-navy px-5 py-6 text-white sm:px-7">
              <div><p className="mb-2 text-xs tracking-[0.16em] text-gold-light">CONRAD TIME · CONSIGNMENT</p><h1 id={`${id}-title`} className="text-2xl leading-relaxed font-normal sm:text-3xl">{t.title}</h1></div>
              <Watch className="hidden size-7 shrink-0 text-gold-light sm:block" strokeWidth={1.5} aria-hidden="true" />
            </header>

            <nav aria-label={t.stepLabel} className="border-b px-3 py-4 sm:px-7 sm:py-5">
              <ol className="grid grid-cols-3 gap-2 sm:gap-5">
                {t.steps.map((label, index) => {
                  const complete = showingReview || index < step
                  const current = !showingReview && index === step
                  return (
                    <li key={index} className="min-w-0">
                      <button type="button" onClick={() => navigateStep(index as ConsignmentStep)} aria-current={current ? 'step' : undefined} className={cn('flex min-h-14 w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg px-1 text-center text-xs leading-5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:min-h-11 sm:flex-row sm:gap-2.5 sm:text-sm', current ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                        <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-full border text-xs', current ? 'border-navy bg-navy text-white' : complete ? 'border-border bg-secondary text-foreground' : 'bg-background')} aria-hidden="true">{complete ? <Check className="size-3.5" /> : index + 1}</span>
                        <span>{label}</span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            </nav>

            <form noValidate onSubmit={proceed} className="p-5 sm:p-7">
              <div className="mb-6">
                <h2 ref={title} tabIndex={-1} className="w-fit rounded-sm font-sans text-lg font-medium focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">{showingReview ? t.review : t.steps[step]}</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{showingReview ? t.reviewDescription : t.descriptions[step]}</p>
              </div>

              {!showingReview && step === 0 && <div className="grid gap-5 sm:grid-cols-2">{textField('name')}{textField('phone', { type: 'tel', maxLength: 30 })}</div>}

              {!showingReview && step === 1 && (
                <div className="space-y-6">
                  <div className="grid gap-5 sm:grid-cols-2">
                    {textField('brand', { maxLength: 60 })}{textField('model')}{textField('year', { maxLength: 20 })}
                    <div className="min-w-0 space-y-2.5">
                      <Label className="min-h-6" htmlFor={`${id}-used`}>{t.fields.used}</Label>
                      <div className="relative">
                        <select ref={(element) => { if (element) fields.current.used = element; else delete fields.current.used }} id={`${id}-used`} name="used" value={draft.used} required onChange={(event) => update('used', event.target.value as ConsignmentDraft['used'])} className={selectClass} aria-invalid={error?.field === 'used' || undefined} aria-describedby={error?.field === 'used' ? `${id}-error` : undefined}>
                          <option value="">{t.chooseUsage}</option><option value="UNUSED">{t.unused}</option><option value="USED">{t.used}</option>
                        </select>
                        <ChevronDown className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                      </div>
                    </div>
                  </div>
                  <fieldset>
                    <legend className="mb-3 text-sm font-medium">{t.accessories}</legend>
                    <div className="flex flex-wrap gap-3">
                      {([{ name: 'box', label: t.box, Icon: Package }, { name: 'warranty', label: t.warranty, Icon: FileCheck2 }] as const).map(({ name, label, Icon }) => (
                        <label key={name} className={cn('flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm', draft[name] ? 'border-bronze/50 bg-accent' : 'border-input bg-muted/30')}>
                          <input type="checkbox" name={name} checked={draft[name]} onChange={(event) => update(name, event.target.checked)} className="size-4 accent-navy" /><Icon className="size-4 text-bronze" aria-hidden="true" /><span>{label}</span>
                        </label>
                      ))}
                    </div>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{t.accessoriesHint}</p>
                  </fieldset>
                </div>
              )}

              {!showingReview && step === 2 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{t.photos}</span><span className="text-muted-foreground tabular-nums">{photos.length} / {MAX_CONSIGNMENT_PHOTOS}</span></div>
                  {photoGrid(true)}
                  <input ref={fileInput} type="file" accept={CONSIGNMENT_PHOTO_TYPES.join(',')} multiple hidden onChange={addPhotos} aria-label={t.choosePhotos} />
                  <Button ref={choosePhotos} type="button" variant="outline" disabled={photos.length >= MAX_CONSIGNMENT_PHOTOS} onClick={() => fileInput.current?.click()}><ImagePlus aria-hidden="true" />{t.choosePhotos}</Button>
                  <div className="space-y-1 text-sm leading-6 text-muted-foreground"><p>{t.photoHint}</p><p>{t.photoLocal}</p></div>
                </div>
              )}

              {showingReview && (
                <div className="space-y-5">
                  <dl className="grid gap-4 rounded-xl border bg-muted/30 p-4 sm:grid-cols-2">
                    {[
                      [t.fields.name, draft.name], [t.fields.phone, draft.phone], [t.fields.brand, draft.brand], [t.fields.model, draft.model],
                      [t.fields.year, draft.yearUnknown ? t.unknown : draft.year], [t.fields.used, draft.used === 'UNUSED' ? t.unused : t.used],
                      [t.box, draft.box ? t.has : t.hasNot], [t.warranty, draft.warranty ? t.has : t.hasNot],
                    ].map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-1 text-base break-words whitespace-pre-wrap">{value.trim()}</dd></div>)}
                  </dl>
                  {photoGrid(false)}
                  <p className="flex items-start gap-2 rounded-lg bg-accent p-3 text-sm leading-6 text-accent-foreground"><Info className="mt-1 size-4 shrink-0" aria-hidden="true" />{t.reviewNotice}</p>
                  <Button type="button" variant="link" className="h-auto max-w-full justify-start px-0 whitespace-normal" onClick={() => moveTo(1)}>{t.editWatch}</Button>
                </div>
              )}

              {error && <p id={`${id}-error`} role="alert" className="mt-5 text-sm leading-6 text-destructive">{t.errors[error.code]}</p>}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
                <Button type="button" variant="outline" disabled={!showingReview && step === 0} className="max-w-full whitespace-normal" onClick={() => moveTo(showingReview ? 2 : (step - 1) as ConsignmentStep)}>{showingReview ? t.editPhotos : t.back}</Button>
                {showingReview ? <Button type="button" className="max-w-full whitespace-normal" onClick={() => moveTo(0)}>{t.editCustomer}</Button> : <Button type="submit" className="max-w-full whitespace-normal">{step === 2 ? t.review : t.next}</Button>}
              </div>
              <p className="mt-4 text-center text-xs leading-6 text-muted-foreground">{t.footer}</p>
            </form>
          </section>
        </div>
      </main>
    </>
  )
}
