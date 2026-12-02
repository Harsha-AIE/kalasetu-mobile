import { createNavigator, StackEntry } from '../../../../shared/src/navigation/createNavigator';
import type { TabItem } from '../../../../shared/src/ui';
import { t } from '../i18n';

/**
 * Artist screens. Design ids in comments (design-concepts/v2/kala-katha/artist.html).
 * Params each screen expects are listed so screen owners agree on them.
 */
export type ArtistScreen =
  | 'Login'           // A1  Login
  | 'Verification'    // A2  Verification         params: { blocked?: boolean } (set when redirected from Upload)
  | 'Dashboard'       // A3  Dashboard (artist home)
  | 'UploadArtwork'   // A4+A5 Upload wizard      params: { artworkId?: string; step?: 'photos' | 'details' }
  | 'ArtworkGallery'  // A6  My artworks          params: { tab?: 'live' | 'review' | 'drafts' | 'sold' }
  | 'MyOrders'        // A7  Orders               params: { tab?: 'pickup' | 'transit' | 'completed' }
  | 'OrderDetail'     // A8  Order detail + pickup params: { orderId: string }
  | 'EarningsPayouts' // A9  Wallet (Paisa Kahan Hai)
  | 'PayoutHistory'   // A10 Payout history and statements
  | 'HelpSupport'     // A11 Help and support     params: { orderId?: string; category?: string }
  | 'RateReview'      // A12 Reviews received
  | 'Profile'         // A13 Profile and payout details
  | 'EditProfile'     // A2  Edit name, photo, bio, awards, GSTIN
  | 'Portfolio'       // A9  Shareable public portfolio
  | 'StoryBuilder';   // A-SIG1 Kala Katha builder params: { chapter?: 'roots' | 'guru' | 'process' | 'signature' }

export type ArtistTab = 'Dashboard' | 'UploadArtwork' | 'MyOrders' | 'EarningsPayouts' | 'Profile';

export const TAB_ITEMS: TabItem<ArtistTab>[] = [
  { key: 'Dashboard', label: t('tabs.home'), icon: 'home' },
  { key: 'UploadArtwork', label: t('tabs.upload'), icon: 'plus' },
  { key: 'MyOrders', label: t('tabs.orders'), icon: 'package' },
  { key: 'EarningsPayouts', label: t('tabs.wallet'), icon: 'wallet' },
  { key: 'Profile', label: t('tabs.me'), icon: 'user' },
];

/** Screens that show the bottom tab bar, and which tab is highlighted. */
export const TAB_FOR_SCREEN: Partial<Record<ArtistScreen, ArtistTab>> = {
  Dashboard: 'Dashboard',
  ArtworkGallery: 'UploadArtwork',
  MyOrders: 'MyOrders',
  EarningsPayouts: 'EarningsPayouts',
  PayoutHistory: 'EarningsPayouts',
  Profile: 'Profile',
  Verification: 'Profile',
  RateReview: 'Profile',
};

/**
 * Screens an unverified artist may not open (BUILD_PLAN decision 7). They are
 * sent to Verification instead, which acts as their home until verified.
 */
export const VERIFIED_ONLY: ArtistScreen[] = ['Dashboard', 'UploadArtwork'];

/**
 * Routing rule: an artist who is not verified is sent to Verification instead
 * of Upload. `isVerified` comes from the auth store.
 */
export const verificationGuard =
  (isVerified: () => boolean) =>
  (screen: ArtistScreen, _params: any): StackEntry<ArtistScreen> | null => {
    if (VERIFIED_ONLY.includes(screen) && !isVerified()) {
      return { screen: 'Verification', params: { blocked: screen === 'UploadArtwork' } };
    }
    return null;
  };

const navigator = createNavigator<ArtistScreen>({ root: 'Dashboard', exitScreens: ['Login'] });

export const NavigationProvider = navigator.NavigationProvider;
export const useAppNavigation = navigator.useAppNavigation;
export const useBackIntercept = navigator.useBackIntercept;
