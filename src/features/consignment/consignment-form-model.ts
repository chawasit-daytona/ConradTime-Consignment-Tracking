export type ConsignmentStep = 0 | 1 | 2
export type ConsignmentField = 'name' | 'phone' | 'brand' | 'model' | 'year' | 'used'

export interface ConsignmentDraft {
  name: string
  phone: string
  brand: string
  model: string
  year: string
  yearUnknown: boolean
  used: '' | 'UNUSED' | 'USED'
  box: boolean
  warranty: boolean
}

export const MAX_CONSIGNMENT_PHOTOS = 4
export const MAX_CONSIGNMENT_PHOTO_BYTES = 8 * 1024 * 1024
export const CONSIGNMENT_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export function emptyConsignmentDraft(): ConsignmentDraft {
  return { name: '', phone: '', brand: '', model: '', year: '', yearUnknown: false, used: '', box: false, warranty: false }
}

/** Validation belongs to the visible step; unchecked accessories mean the owner doesn't have them. */
export function firstMissingConsignmentField(
  step: ConsignmentStep,
  draft: ConsignmentDraft,
  photoCount: number,
): ConsignmentField | 'photos' | null {
  if (step === 2) return photoCount >= 1 && photoCount <= MAX_CONSIGNMENT_PHOTOS ? null : 'photos'
  const fields: ConsignmentField[] = step === 0 ? ['name', 'phone'] : ['brand', 'model', 'year', 'used']
  return fields.find((field) => !(field === 'year' && draft.yearUnknown) && !draft[field].trim()) ?? null
}

export type ConsignmentPhotoError = 'PHOTO_LIMIT' | 'PHOTO_TYPE' | 'PHOTO_SIZE'

/** File checks for local previews only; a future upload service must validate files independently. */
export function validateConsignmentPhotos(
  files: ReadonlyArray<Pick<File, 'type' | 'size'>>,
  existingCount: number,
): ConsignmentPhotoError | null {
  if (existingCount + files.length > MAX_CONSIGNMENT_PHOTOS) return 'PHOTO_LIMIT'
  if (files.some((file) => !(CONSIGNMENT_PHOTO_TYPES as readonly string[]).includes(file.type))) return 'PHOTO_TYPE'
  if (files.some((file) => file.size <= 0 || file.size > MAX_CONSIGNMENT_PHOTO_BYTES)) return 'PHOTO_SIZE'
  return null
}
