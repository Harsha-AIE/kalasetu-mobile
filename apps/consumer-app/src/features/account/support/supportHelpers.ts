import type { TicketCategory, TicketStatus } from '../../../../../../shared/src/api';
import type { StatusTone } from '../../../../../../shared/src/theme/colors';
import { t } from '../../../i18n';

/** Categories a buyer can pick. Damage goes through Report damage instead. */
export const BUYER_CATEGORIES: TicketCategory[] = ['order', 'address_change', 'certificate', 'other'];

export const categoryLabel = (c: TicketCategory): string => {
  switch (c) {
    case 'order':
      return t('support.catOrder');
    case 'address_change':
      return t('support.catAddress');
    case 'certificate':
      return t('support.catCertificate');
    case 'damage':
      return t('support.catDamage');
    case 'find_request':
      return t('support.catFind');
    case 'artist_question':
      return t('support.catArtist');
    case 'pickup_delay':
      return t('support.catPickup');
    case 'payout':
      return t('support.catPayout');
    default:
      return t('support.catOther');
  }
};

export const TICKET_TONE: Record<TicketStatus, StatusTone> = {
  open: 'pending',
  replied: 'transit',
  resolved: 'verified',
  closed: 'placed',
};

export const ticketStatusLabel = (s: TicketStatus): string => t(`support.status.${s}` as 'support.status.open');
