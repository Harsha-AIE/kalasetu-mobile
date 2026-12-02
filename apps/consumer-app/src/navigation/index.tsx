import { createNavigator } from '../../../../shared/src/navigation/createNavigator';
import type { TabItem } from '../../../../shared/src/ui';
import { t } from '../i18n';

/**
 * Consumer screens. Design ids in comments (design-concepts/v2/kala-katha/consumer.html).
 * Params each screen expects are listed so screen owners agree on them.
 */
export type ConsumerScreen =
  | 'Login'         // C1  Welcome and login
  | 'Home'          // C2  Home
  | 'Discover'      // C3  Discover and search   params: { q?: string; artForm?: string; view?: DiscoverView }
  | 'Details'       // C4  Artwork detail        params: { artworkId: string }
  | 'ArtistProfile' // C5  Artist profile        params: { artistId: string }
  | 'Saved'         // C6  Saved
  | 'Cart'          // C7  Cart
  | 'Checkout'      // C8  Checkout
  | 'OrderPlaced'   // C9  Order placed          params: { orderId: string }
  | 'OrdersList'    //     Orders list
  | 'TrackOrder'    // C10 Order tracking        params: { orderId: string }
  | 'ReportDamage'  // C11 Report damage         params: { orderId: string }
  | 'RateReview'    // C12 Rate and review       params: { orderId: string }
  | 'Account'       // C13 Account
  | 'EditProfile'   // C13a Edit profile (name, email, photo)
  | 'KalaShelf';    // C-SIG1 My Kala Shelf

export type ConsumerTab = 'Home' | 'Discover' | 'Saved' | 'OrdersList' | 'Account';

export const TAB_ITEMS: TabItem<ConsumerTab>[] = [
  { key: 'Home', label: t('tabs.home'), icon: 'home' },
  { key: 'Discover', label: t('tabs.discover'), icon: 'search' },
  { key: 'Saved', label: t('tabs.saved'), icon: 'heart' },
  { key: 'OrdersList', label: t('tabs.orders'), icon: 'package' },
  { key: 'Account', label: t('tabs.account'), icon: 'user' },
];

/** Screens that show the bottom tab bar, and which tab is highlighted. */
export const TAB_FOR_SCREEN: Partial<Record<ConsumerScreen, ConsumerTab>> = {
  Home: 'Home',
  Discover: 'Discover',
  Saved: 'Saved',
  OrdersList: 'OrdersList',
  TrackOrder: 'OrdersList',
  Account: 'Account',
  KalaShelf: 'Account',
};

const navigator = createNavigator<ConsumerScreen>({ root: 'Home', exitScreens: ['Login'] });

export const NavigationProvider = navigator.NavigationProvider;
export const useAppNavigation = navigator.useAppNavigation;
export const useBackIntercept = navigator.useBackIntercept;
