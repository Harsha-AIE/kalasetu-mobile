import type { CheckStatus, UploadKind, VerificationCheckKey } from '../../../../../shared/src/api';
import type { StatusTone } from '../../../../../shared/src/theme/colors';
import type { IconName } from '../../../../../shared/src/ui';
import { t } from '../../i18n';

export interface CheckMeta {
  title: () => string;
  why: () => string;
  /** What to photograph. Video call has no upload. */
  hint?: () => string;
  icon: IconName;
  uploadKind?: UploadKind;
}

/** A2: the five checks, in the order the design numbers them. */
export const CHECK_META: Record<VerificationCheckKey, CheckMeta> = {
  id_proof: {
    title: () => t('verification.checkId'),
    why: () => t('verification.checkIdWhy'),
    hint: () => t('verification.checkIdHint'),
    icon: 'idcard',
    uploadKind: 'document',
  },
  bank: {
    title: () => t('verification.checkBank'),
    why: () => t('verification.checkBankWhy'),
    hint: () => t('verification.checkBankHint'),
    icon: 'bank',
    uploadKind: 'document',
  },
  art_sample: {
    title: () => t('verification.checkSample'),
    why: () => t('verification.checkSampleWhy'),
    hint: () => t('verification.checkSampleHint'),
    icon: 'brush',
    uploadKind: 'document',
  },
  address_proof: {
    title: () => t('verification.checkAddress'),
    why: () => t('verification.checkAddressWhy'),
    hint: () => t('verification.checkAddressHint'),
    icon: 'pin',
    uploadKind: 'document',
  },
  video_call: {
    title: () => t('verification.checkVideo'),
    why: () => t('verification.checkVideoWhy'),
    icon: 'video',
  },
};

export const CHECK_ORDER: VerificationCheckKey[] = ['id_proof', 'bank', 'art_sample', 'address_proof', 'video_call'];

export const STATUS_BADGE: Record<CheckStatus, { label: () => string; tone: StatusTone; icon?: IconName }> = {
  pending: { label: () => t('verification.statusPending'), tone: 'placed' },
  uploaded: { label: () => t('verification.statusUploaded'), tone: 'transit', icon: 'check' },
  submitted: { label: () => t('verification.statusSubmitted'), tone: 'transit', icon: 'clock' },
  verified: { label: () => t('verification.statusVerified'), tone: 'verified', icon: 'check' },
  rejected: { label: () => t('verification.statusRejected'), tone: 'rejected', icon: 'alert' },
};
