import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Artwork, Order, PayoutTransaction, ArtistStats, SupportTicket, Review, User } from '../../../../shared/src/types';
import { apiRequest, setAuthTokens } from '../../../../shared/src/utils/api';
import {
  artistApi,
  authApi,
  publicApi,
  type ArtistSettings,
  type Artwork as KalaArtwork,
  type ArtworkInput,
  type AuthResponse,
  type CategoryList,
  type Me,
  type MeUpdate,
  type PhotoRole,
} from '../../../../shared/src/api';

const auth = authApi('artist');

/* =====================================================================
 * Session (persisted). Restored on launch: App.tsx waits for hydration and
 * opens Dashboard (or Verification) when a token exists.
 * ===================================================================== */

interface ArtistAuthState {
  /** Legacy shape used by the pre-Kala Katha screens. */
  user: User | null;
  /** Full profile from GET /artist/me (verification lives in me.artistProfile). */
  me: Me | null;
  artistName: string;
  isLoggedIn: boolean;
  /** Access token (kept under the old name). */
  token: string | null;
  refreshToken: string | null;
  hasHydrated: boolean;

  requestOtp: (phone: string) => Promise<{ resendInSeconds: number; mode: string }>;
  verifyOtp: (phone: string, code: string, name?: string) => Promise<{ needsName: boolean; isNewUser: boolean; verified: boolean }>;
  updateMe: (patch: MeUpdate) => Promise<void>;
  refreshMe: () => Promise<void>;
  setTokens: (accessToken: string, refreshToken: string | null) => void;
  /** True only when all 5 verification checks are verified. */
  isVerified: () => boolean;

  /** Password fallback (legacy screens). */
  register: (phone: string, password: string, name: string) => Promise<void>;
  login: (phone: string, password: string) => Promise<void>;
  logout: () => void;
}

const toLegacyUser = (me: Me): User => ({
  id: me.id,
  name: me.name ?? '',
  phone: me.phone,
  role: 'artist',
  avatar: me.avatarUrl ?? undefined,
});

/** Accepts both the new AuthResponse and the old {user, token} shape. */
const sessionFrom = (res: AuthResponse | { user: any; token: string }) => {
  const accessToken = 'accessToken' in res ? res.accessToken : res.token;
  const refreshToken = 'refreshToken' in res ? res.refreshToken : null;
  return { accessToken, refreshToken, me: res.user as Me };
};

export const isMeVerified = (me: Me | null | undefined) =>
  me?.artistProfile?.verification?.status === 'verified';

const afterLogin = () => {
  usePortfolioStore.getState().fetchPortfolio();
  useArtistOrderStore.getState().fetchOrders();
  useFinanceStore.getState().fetchLedger();
  useArtistSettingsStore.getState().load();
};

export const useArtistAuthStore = create<ArtistAuthState>()(
  persist(
    (set, get) => {
      const startSession = (res: AuthResponse | { user: any; token: string }) => {
        const { accessToken, refreshToken, me } = sessionFrom(res);
        setAuthTokens(accessToken, refreshToken);
        set({ me, user: toLegacyUser(me), artistName: me.name ?? '', token: accessToken, refreshToken, isLoggedIn: true });
        afterLogin();
        return me;
      };

      return {
        user: null,
        me: null,
        artistName: '',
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
          const me = startSession(res);
          return { needsName: !!res.needsName, isNewUser: !!res.isNewUser, verified: isMeVerified(me) };
        },

        updateMe: async (patch) => {
          const me = await auth.updateMe(patch);
          set({ me, user: toLegacyUser(me), artistName: me.name ?? '' });
        },

        refreshMe: async () => {
          try {
            const me = await auth.me();
            set({ me, user: toLegacyUser(me), artistName: me.name ?? '' });
          } catch (err) {
            console.log('Error refreshing profile:', err);
          }
        },

        setTokens: (accessToken, refreshToken) => {
          set({ token: accessToken, refreshToken: refreshToken ?? get().refreshToken });
        },

        isVerified: () => isMeVerified(get().me),

        register: async (phone: string, password: string, name: string) => {
          const res = await apiRequest<any>('/artist/auth/register', {
            method: 'POST',
            body: JSON.stringify({ phone, password, name })
          });
          startSession(res);
        },

        login: async (phone: string, password: string) => {
          const res = await auth.loginWithPassword(phone, password);
          startSession(res);
        },

        logout: () => {
          const rt = get().refreshToken;
          if (rt) auth.logout(rt).catch(() => {});
          setAuthTokens(null, null);
          set({ user: null, me: null, artistName: '', isLoggedIn: false, token: null, refreshToken: null });

          // Clear other stores
          usePortfolioStore.setState({
            artworks: [],
            stats: { earnings: 0, pendingCount: 0, listingsCount: 0 }
          });
          useArtistOrderStore.setState({ orders: [] });
          useFinanceStore.setState({ balance: 0, pendingBalance: 0, transactions: [] });
          useUploadDraftStore.getState().reset();
        }
      };
    },
    {
      name: 'artist-auth-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        user: s.user,
        me: s.me,
        artistName: s.artistName,
        isLoggedIn: s.isLoggedIn,
        token: s.token,
        refreshToken: s.refreshToken,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.token) {
          setAuthTokens(state.token, state.refreshToken ?? null);
        }
        useArtistAuthStore.setState({ hasHydrated: true });
      }
    }
  )
);

/* =====================================================================
 * Kala Katha stores (new screens use these)
 * ===================================================================== */

/** Commission / GST / shipping rates for the upload price preview and wallet. */
interface ArtistSettingsState {
  settings: ArtistSettings | null;
  categories: CategoryList | null;
  load: () => Promise<void>;
}

export const useArtistSettingsStore = create<ArtistSettingsState>((set) => ({
  settings: null,
  categories: null,
  load: async () => {
    try {
      const [settings, categories] = await Promise.all([artistApi.settings(), publicApi.categories()]);
      set({ settings, categories });
    } catch (err) {
      console.log('Error loading artist settings:', err);
    }
  },
}));

/** Upload wizard (A4 photos -> A5 details) state shared across steps. */
export interface DraftPhoto {
  role: PhotoRole;
  /** Local URI while picking; replaced by the uploaded URL. */
  uri: string;
  url?: string;
  width?: number;
  height?: number;
  uploading?: boolean;
  error?: string;
}

interface UploadDraftState {
  artworkId: string | null;
  step: 'photos' | 'details';
  photos: DraftPhoto[];
  fields: ArtworkInput;
  setStep: (step: 'photos' | 'details') => void;
  setPhoto: (photo: DraftPhoto) => void;
  removePhoto: (role: PhotoRole) => void;
  setFields: (patch: ArtworkInput) => void;
  /** Load an existing draft / edit-required artwork into the wizard. */
  load: (artwork: KalaArtwork) => void;
  reset: () => void;
}

const EMPTY_DRAFT = { artworkId: null, step: 'photos' as const, photos: [] as DraftPhoto[], fields: {} as ArtworkInput };

export const useUploadDraftStore = create<UploadDraftState>((set) => ({
  ...EMPTY_DRAFT,
  setStep: (step) => set({ step }),
  setPhoto: (photo) => set((s) => ({ photos: [...s.photos.filter((p) => p.role !== photo.role), photo] })),
  removePhoto: (role) => set((s) => ({ photos: s.photos.filter((p) => p.role !== role) })),
  setFields: (patch) => set((s) => ({ fields: { ...s.fields, ...patch } })),
  load: (artwork) =>
    set({
      artworkId: artwork.id,
      step: 'photos',
      photos: artwork.photos.map((p) => ({ role: p.role, uri: p.url, url: p.url, width: p.width ?? undefined, height: p.height ?? undefined })),
      fields: {
        title: artwork.title,
        description: artwork.description ?? undefined,
        artFormId: artwork.artFormId ?? undefined,
        artFormStyle: artwork.artFormStyle ?? undefined,
        styleCategoryId: artwork.styleCategoryId ?? undefined,
        medium: artwork.medium ?? undefined,
        materials: artwork.materials ?? undefined,
        widthIn: artwork.widthIn ?? undefined,
        heightIn: artwork.heightIn ?? undefined,
        price: artwork.price ?? undefined,
        shippingMode: artwork.shippingMode,
      },
    }),
  reset: () => set({ ...EMPTY_DRAFT }),
}));

/* =====================================================================
 * Legacy stores used by the pre-Kala Katha screens. Phase-2 screens should
 * call artistApi (shared/src/api) instead; delete these once unused.
 * ===================================================================== */

export interface SuggestedCategory {
  id: string;
  name: string;
  requirements: string;
  status: 'pending' | 'approved' | 'rejected';
}

interface PortfolioState {
  artworks: Artwork[];
  stats: ArtistStats;
  suggestedCategories: SuggestedCategory[];
  fetchPortfolio: () => Promise<void>;
  addArtwork: (artwork: Omit<Artwork, 'id' | 'artistId' | 'artistName' | 'viewsDaily'>) => Promise<Artwork>;
  updateArtwork: (artworkId: string, artwork: Omit<Artwork, 'id' | 'artistId' | 'artistName' | 'viewsDaily'>) => Promise<Artwork>;
  deleteArtwork: (artworkId: string) => Promise<void>;
  suggestCategory: (name: string, requirements: string) => Promise<void>;
}

export const usePortfolioStore = create<PortfolioState>((set, get) => ({
  artworks: [],
  stats: {
    earnings: 0,
    pendingCount: 0,
    listingsCount: 0
  },
  suggestedCategories: [],

  fetchPortfolio: async () => {
    try {
      const artworks = await apiRequest<Artwork[]>('/artist/portfolio/artworks');
      const stats = await apiRequest<ArtistStats>('/artist/dashboard/stats');
      set({ artworks, stats });
    } catch (err) {
      console.log('Error fetching portfolio:', err);
    }
  },

  addArtwork: async (newArt: any) => {
    const createdArtwork = await apiRequest<Artwork>('/artist/portfolio/artwork', {
      method: 'POST',
      body: JSON.stringify(newArt)
    });
    await get().fetchPortfolio();
    return createdArtwork;
  },

  updateArtwork: async (artworkId: string, updatedArt: any) => {
    const createdArtwork = await apiRequest<Artwork>(`/artist/portfolio/artwork/${artworkId}`, {
      method: 'PUT',
      body: JSON.stringify(updatedArt)
    });
    await get().fetchPortfolio();
    return createdArtwork;
  },

  deleteArtwork: async (artworkId: string) => {
    await apiRequest(`/artist/portfolio/artwork/${artworkId}`, {
      method: 'DELETE'
    });
    await get().fetchPortfolio();
  },

  suggestCategory: async (name: string, requirements: string) => {
    const suggestion = await apiRequest<SuggestedCategory>('/artist/portfolio/categories/suggest', {
      method: 'POST',
      body: JSON.stringify({ name, requirements })
    });
    set((state) => ({
      suggestedCategories: [...state.suggestedCategories, suggestion]
    }));
  }
}));

interface FinanceState {
  balance: number;
  pendingBalance: number;
  transactions: PayoutTransaction[];
  fetchLedger: () => Promise<void>;
  withdrawFunds: () => Promise<boolean>;
}

export const useFinanceStore = create<FinanceState>((set) => ({
  balance: 0,
  pendingBalance: 0,
  transactions: [],

  fetchLedger: async () => {
    try {
      const data = await apiRequest<{ balance: number; pendingBalance: number; transactions: PayoutTransaction[] }>('/artist/finance/balance');
      set({
        balance: data.balance,
        pendingBalance: data.pendingBalance,
        transactions: data.transactions || []
      });
    } catch (err) {
      console.log('Error fetching ledger:', err);
    }
  },

  withdrawFunds: async () => {
    try {
      await apiRequest('/artist/finance/withdraw', { method: 'POST' });
      await useFinanceStore.getState().fetchLedger();
      await usePortfolioStore.getState().fetchPortfolio();
      return true;
    } catch (err) {
      console.log('Withdrawal error:', err);
      return false;
    }
  }
}));

interface OrderState {
  orders: Order[];
  fetchOrders: () => Promise<void>;
  updateOrderStatus: (orderId: string, status: Order['status'], timelineText?: string) => Promise<void>;
}

export const useArtistOrderStore = create<OrderState>((set, get) => ({
  orders: [],

  fetchOrders: async () => {
    try {
      const orders = await apiRequest<Order[]>('/artist/orders');
      set({ orders });
    } catch (err) {
      console.log('Error fetching artist orders:', err);
    }
  },

  updateOrderStatus: async (orderId: string, status: any, timelineText = '') => {
    await apiRequest(`/artist/orders/${orderId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, timelineText })
    });
    await get().fetchOrders();
  }
}));

interface SupportState {
  tickets: SupportTicket[];
  addTicket: (type: string, description: string, attachmentUri?: string) => void;
}

export const useSupportStore = create<SupportState>((set) => ({
  tickets: [],
  addTicket: (type: string, description: string, attachmentUri?: string) => set((state: any) => {
    const newTicket: SupportTicket = {
      id: `tick-${Math.floor(1000 + Math.random() * 9000)}`,
      type,
      description,
      attachmentUri,
      status: 'open',
      createdAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    };
    return { tickets: [newTicket, ...state.tickets] };
  })
}));

interface ReviewState {
  reviews: Review[];
  addReview: (artworkId: string, artworkTitle: string, rating: number, comment: string, imageUris?: string[]) => void;
}

export const useReviewStore = create<ReviewState>((set) => ({
  reviews: [],
  addReview: (artworkId: string, artworkTitle: string, rating: number, comment: string, imageUris?: string[]) => set((state: any) => {
    const newReview: Review = {
      id: `rev-${Date.now()}`,
      artworkId,
      artworkTitle,
      artistName: 'Artist',
      rating,
      comment,
      imageUris,
      createdAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    };
    return { reviews: [newReview, ...state.reviews] };
  })
}));
