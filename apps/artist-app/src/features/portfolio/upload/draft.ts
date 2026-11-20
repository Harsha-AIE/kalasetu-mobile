import type { ArtworkInput, ArtworkPhoto, PhotoRole, ShippingMode } from '../../../../../../shared/src/api';
import type { DraftPhoto } from '../../../store';
import { t } from '../../../i18n';

export const PHOTO_ROLES: { role: PhotoRole; label: () => string; required: boolean }[] = [
  { role: 'front', label: () => t('upload.roleFront'), required: true },
  { role: 'detail', label: () => t('upload.roleDetail'), required: true },
  { role: 'signature', label: () => t('upload.roleSignature'), required: true },
  // The backend requires all four roles before an artwork can be sent for review.
  { role: 'making_of', label: () => t('upload.roleMakingOf'), required: true },
];

export const DEFAULT_SHIPPING: ShippingMode = 'included';

export const uploadedPhotos = (photos: DraftPhoto[]): ArtworkPhoto[] =>
  photos
    .filter((p) => p.url && !p.error && !p.uploading)
    .map((p) => ({ url: p.url!, role: p.role, width: p.width ?? null, height: p.height ?? null }));

/** The wizard state as the API body. Empty strings are left out so they never overwrite saved values. */
export const toInput = (fields: ArtworkInput, photos: DraftPhoto[]): ArtworkInput => {
  const out: ArtworkInput = { shippingMode: fields.shippingMode ?? DEFAULT_SHIPPING, photos: uploadedPhotos(photos) };
  (Object.keys(fields) as (keyof ArtworkInput)[]).forEach((k) => {
    const v = fields[k];
    if (v === undefined || v === null || v === '') return;
    if (k === 'photos') return;
    (out as Record<string, unknown>)[k] = typeof v === 'string' ? v.trim() : v;
  });
  return out;
};

export const missingRequiredPhotos = (photos: DraftPhoto[]) =>
  PHOTO_ROLES.filter((r) => r.required && !photos.some((p) => p.role === r.role && p.url && !p.error));

export const anyUploading = (photos: DraftPhoto[]) => photos.some((p) => p.uploading);

export type DetailField = 'title' | 'artForm' | 'style' | 'medium' | 'size' | 'price';
export type DetailErrors = Partial<Record<DetailField, string>>;

/** A5 rules for "Send for review". Description and material are optional. */
export const validateDetails = (f: ArtworkInput): DetailErrors => {
  const e: DetailErrors = {};
  if (!f.title?.trim()) e.title = t('upload.errTitle');
  if (!f.artFormId) e.artForm = t('upload.errArtForm');
  if (!f.styleCategoryId) e.style = t('upload.errStyle');
  if (!f.medium) e.medium = t('upload.errMedium');
  if (!f.widthIn || !f.heightIn || f.widthIn <= 0 || f.heightIn <= 0) e.size = t('upload.errSize');
  if (!f.price || f.price <= 0) e.price = t('upload.errPrice');
  return e;
};
