import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Artwork, Order, ShippingAddress, User } from '../../../../shared/src/types';
import { apiRequest, setAuthTokens } from '../../../../shared/src/utils/api';
import {
  authApi,
  consumerApi,
  publicApi,
  type ArtworkCard,
  type AuthResponse,
  type CategoryList,
  type Me,
  type MeUpdate,
  type PublicSettings,
  type WishlistView,
} from '../../../../shared/src/api';

const auth = authApi('consumer');

/* =====================================================================
 * Session (persisted). Restored on launch: App.tsx waits for hydration and
 * opens Home when a token exists.
 * ===================================================================== */

interface UserState {
  /** Legacy shape used by the pre-Kala Katha screens. */
  user: User | null;
  /** Full profile from GET /consumer/me. */
  me: Me | null;
  isLoggedIn: boolean;
  /** Access token (kept under the old name). */
  token: string | null;
  refreshToken: string | null;
  hasHydrated: boolean;

  /** Phone + OTP (primary login). Returns needsName so the screen can ask for a name. */
  requestOtp: (phone: string) => Promise<{ resendInSeconds: number; mode: string }>;
  verifyOtp: (phone: string, code: string, name?: string) => Promise<{ needsName: boolean; isNewUser: boolean }>;
  updateMe: (patch: MeUpdate) => Promise<void>;
  refreshMe: () => Promise<void>;
  setTokens: (accessToken: string, refreshToken: string | null) => void;

  /** Password fallback (legacy screens). */
  register: (phone: string, password: string, name: string) => Promise<void>;
  login: (phone: string, password: string) => Promise<void>;
  logout: () => void;
}

const toLegacyUser = (me: Me): User => ({
  id: me.id,
  name: me.name ?? '',
  phone: me.phone,
  role: 'consumer',
  avatar: me.avatarUrl ?? undefined,
});

/** Accepts both the new AuthResponse and the old {user, token} shape. */
const sessionFrom = (res: AuthResponse | { user: any; token: string }) => {
  const accessToken = 'accessToken' in res ? res.accessToken : res.token;
  const refreshToken = 'refreshToken' in res ? res.refreshToken : null;
  const me = res.user as Me;
  return { accessToken, refreshToken, me };
};

const afterLogin = () => {
  useOrderStore.getState().fetchOrders();
  useSavedStore.getState().fetch();
};

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      user: null,
      me: null,
      isLoggedIn: false,
      token: null,
      refreshToken: null,
      hasHydrated: false,

      requestOtp: async (phone) => {
        const res = await auth.requestOtp(phone);
        return { resendInSeconds: res.resendInSeconds, mode: res.mode };
      },

      verifyOtp: async (phone, code, name) => {
        const res = await auth.verifyOtp(phone, code, name);
        const { accessToken, refreshToken, me } = sessionFrom(res);
        setAuthTokens(accessToken, refreshToken);
        set({ me, user: toLegacyUser(me), token: accessToken, refreshToken, isLoggedIn: true });
        afterLogin();
        return { needsName: !!res.needsName, isNewUser: !!res.isNewUser };
      },

      updateMe: async (patch) => {
        const me = await auth.updateMe(patch);
        set({ me, user: toLegacyUser(me) });
      },

      refreshMe: async () => {
        try {
          const me = await auth.me();
          set({ me, user: toLegacyUser(me) });
        } catch (err) {
          console.log('Error refreshing profile:', err);
        }
      },

      setTokens: (accessToken, refreshToken) => {
        set({ token: accessToken, refreshToken: refreshToken ?? get().refreshToken });
      },

      register: async (phone: string, password: string, name: string) => {
        const res = await apiRequest<any>('/consumer/auth/register', {
          method: 'POST',
          body: JSON.stringify({ phone, password, name }),
        });
        const { accessToken, refreshToken, me } = sessionFrom(res);
        setAuthTokens(accessToken, refreshToken);
        set({ me, user: toLegacyUser(me), token: accessToken, refreshToken, isLoggedIn: true });
        afterLogin();
      },

      login: async (phone: string, password: string) => {
        const res = await auth.loginWithPassword(phone, password);
        const { accessToken, refreshToken, me } = sessionFrom(res);
        setAuthTokens(accessToken, refreshToken);
        set({ me, user: toLegacyUser(me), token: accessToken, refreshToken, isLoggedIn: true });
        afterLogin();
      },

      logout: () => {
        const rt = get().refreshToken;
        if (rt) auth.logout(rt).catch(() => {});
        setAuthTokens(null, null);
        set({ user: null, me: null, isLoggedIn: false, token: null, refreshToken: null });

        // Clear other stores
        useCartStore.setState({ items: [] });
        useBagStore.setState({ items: [] });
        useSavedStore.setState({ ids: [], view: null });
        useExploreStore.setState({ artworks: [], categories: [], loading: false });
        useOrderStore.setState({ orders: [] });
      },
    }),
    {
      name: 'consumer-auth-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ user: s.user, me: s.me, isLoggedIn: s.isLoggedIn, token: s.token, refreshToken: s.refreshToken }),
      onRehydrateStorage: () => (state) => {
        if (state?.token) {
          setAuthTokens(state.token, state.refreshToken ?? null);
        }
        useUserStore.setState({ hasHydrated: true });
      },
    },
  ),
);

/* =====================================================================
 * Kala Katha stores (new screens use these)
 * ===================================================================== */

/** Cart ("bag"). Every artwork is an original, so quantity is always 1. Persisted. */
interface BagState {
  items: ArtworkCard[];
  add: (artwork: ArtworkCard) => void;
  remove: (artworkId: string) => void;
  has: (artworkId: string) => boolean;
  clear: () => void;
  /** Sum of buyer prices (GST included). */
  subtotal: () => number;
  shipping: () => number;
  total: () => number;
}

export const useBagStore = create<BagState>()(
  persist(
    (set, get) => ({
      items: [],
      add: (artwork) =>
        set((s) => (s.items.some((i) => i.id === artwork.id) ? s : { items: [...s.items, artwork] })),
      remove: (artworkId) => set((s) => ({ items: s.items.filter((i) => i.id !== artworkId) })),
      has: (artworkId) => get().items.some((i) => i.id === artworkId),
      clear: () => set({ items: [] }),
      subtotal: () => get().items.reduce((sum, i) => sum + i.pricing.buyerPrice, 0),
      shipping: () => get().items.reduce((sum, i) => sum + i.pricing.shippingFee, 0),
      total: () => get().items.reduce((sum, i) => sum + i.pricing.total, 0),
    }),
    { name: 'consumer-bag', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/** Saved artworks (wishlist). Optimistic toggle; the server returns the full WishlistView. */
interface SavedState {
  ids: string[];
  view: WishlistView | null;
  loading: boolean;
  fetch: () => Promise<void>;
  isSaved: (artworkId: string) => boolean;
  toggle: (artworkId: string) => Promise<void>;
}

export const useSavedStore = create<SavedState>((set, get) => ({
  ids: [],
  view: null,
  loading: false,
  fetch: async () => {
    set({ loading: true });
    try {
      const view = await consumerApi.wishlist();
      set({ view, ids: view.items.map((i) => i.artwork.id), loading: false });
    } catch (err) {
      console.log('Error fetching saved:', err);
      set({ loading: false });
    }
  },
  isSaved: (artworkId) => get().ids.includes(artworkId),
  toggle: async (artworkId) => {
    const saved = get().isSaved(artworkId);
    const before = get().ids;
    set({ ids: saved ? before.filter((id) => id !== artworkId) : [...before, artworkId] });
    try {
      const view = saved ? await consumerApi.unsave(artworkId) : await consumerApi.save(artworkId);
      set({ view, ids: view.items.map((i) => i.artwork.id) });
    } catch (err) {
      set({ ids: before });
      throw err;
    }
  },
}));

/** Public settings (GST, shipping, damage window) + categories, loaded once. */
interface CatalogState {
  settings: PublicSettings | null;
  categories: CategoryList | null;
  load: () => Promise<void>;
}

export const useCatalogStore = create<CatalogState>((set, get) => ({
  settings: null,
  categories: null,
  load: async () => {
    try {
      const [settings, categories] = await Promise.all([
        get().settings ? Promise.resolve(get().settings!) : publicApi.settings(),
        get().categories ? Promise.resolve(get().categories!) : publicApi.categories(),
      ]);
      set({ settings, categories });
    } catch (err) {
      console.log('Error loading catalog settings:', err);
    }
  },
}));

/* =====================================================================
 * Legacy stores used by the pre-Kala Katha screens. Phase-2 screens should
 * use useBagStore / useSavedStore / consumerApi instead; delete these once
 * no screen imports them.
 * ===================================================================== */

interface CartItem {
  artwork: Artwork;
  quantity: number;
}

interface CartState {
  items: CartItem[];
  addToCart: (artwork: Artwork) => void;
  removeFromCart: (artworkId: string) => void;
  updateQuantity: (artworkId: string, quantity: number) => void;
  clearCart: () => void;
  getSubtotal: () => number;
  getShippingFee: () => number;
  getTotal: () => number;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],

  addToCart: (artwork: Artwork) => set((state: any) => {
    const existingIndex = state.items.findIndex((item: any) => item.artwork.id === artwork.id);
    if (existingIndex > -1) {
      return state;
    }
    return { items: [...state.items, { artwork, quantity: 1 }] };
  }),

  removeFromCart: (artworkId: string) => set((state: any) => ({
    items: state.items.filter((item: any) => item.artwork.id !== artworkId)
  })),

  updateQuantity: (artworkId: string, quantity: number) => set((state: any) => {
    if (quantity <= 0) {
      return { items: state.items.filter((item: any) => item.artwork.id !== artworkId) };
    }
    // Originals: quantity is always 1.
    return state;
  }),

  clearCart: () => set({ items: [] }),

  getSubtotal: () => {
    return get().items.reduce((sum: number, item: any) => sum + item.artwork.price, 0);
  },

  getShippingFee: () => 0,

  getTotal: () => {
    return get().getSubtotal() + get().getShippingFee();
  }
}));

interface ExploreState {
  artworks: Artwork[];
  categories: string[];
  loading: boolean;
  fetchArtworks: (params?: { category?: string; search?: string }) => Promise<void>;
  fetchCategories: () => Promise<void>;
}

export const useExploreStore = create<ExploreState>((set) => ({
  artworks: [],
  categories: [],
  loading: false,

  fetchArtworks: async (params) => {
    set({ loading: true });
    try {
      let query = '';
      if (params) {
        const qParts = [];
        if (params.category && params.category !== 'All') qParts.push(`category=${encodeURIComponent(params.category)}`);
        if (params.search) qParts.push(`search=${encodeURIComponent(params.search)}`);
        if (qParts.length > 0) query = '?' + qParts.join('&');
      }
      const artworks = await apiRequest<Artwork[]>(`/consumer/explore/artworks${query}`);
      set({ artworks, loading: false });
    } catch (err) {
      console.log('Error fetching explore artworks:', err);
      set({ loading: false });
    }
  },

  fetchCategories: async () => {
    try {
      const categories = await apiRequest<string[]>('/consumer/explore/categories');
      set({ categories: ['All', ...categories] });
    } catch (err) {
      console.log('Error fetching categories:', err);
    }
  }
}));

interface OrderState {
  orders: Order[];
  fetchOrders: () => Promise<void>;
  placeOrder: (address: ShippingAddress, paymentMethod: 'UPI' | 'Card' | 'NetBanking') => Promise<Order | null>;
}

export const useOrderStore = create<OrderState>((set, get) => ({
  orders: [],

  fetchOrders: async () => {
    try {
      const orders = await apiRequest<Order[]>('/consumer/orders');
      set({ orders: Array.isArray(orders) ? orders : [] });
    } catch (err) {
      console.log('Error fetching consumer orders:', err);
    }
  },

  placeOrder: async (address, paymentMethod) => {
    const cartItems = useCartStore.getState().items;
    if (cartItems.length === 0) return null;

    const firstItem = cartItems[0].artwork;
    try {
      const newOrder = await apiRequest<Order>('/consumer/orders/place', {
        method: 'POST',
        body: JSON.stringify({
          artworkId: firstItem.id,
          shippingAddress: address,
          paymentMethod: paymentMethod
        })
      });
      useCartStore.getState().clearCart();
      await get().fetchOrders();
      return newOrder;
    } catch (err) {
      console.log('Error placing order:', err);
      return null;
    }
  }
}));
