import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Artwork, Order, PayoutTransaction, ArtistStats, SupportTicket, Review, User } from '../../../../shared/src/types';
import { apiRequest, setAuthToken } from '../../../../shared/src/utils/api';

interface ArtistAuthState {
  user: User | null;
  artistName: string;
  isLoggedIn: boolean;
  token: string | null;
  register: (phone: string, password: string, name: string) => Promise<void>;
  login: (phone: string, password: string) => Promise<void>;
  logout: () => void;
}

export const useArtistAuthStore = create<ArtistAuthState>()(
  persist(
    (set) => ({
      user: null,
      artistName: '',
      isLoggedIn: false,
      token: null,
      register: async (phone: string, password: string, name: string) => {
        const res = await apiRequest<{ user: User; token: string }>('/artist/auth/register', {
          method: 'POST',
          body: JSON.stringify({ phone, password, name })
        });
        setAuthToken(res.token);
        set({
          user: res.user,
          artistName: res.user.name,
          token: res.token,
          isLoggedIn: true
        });
        // Trigger initial data loading
        usePortfolioStore.getState().fetchPortfolio();
        useArtistOrderStore.getState().fetchOrders();
        useFinanceStore.getState().fetchLedger();
      },
      login: async (phone: string, password: string) => {
        const res = await apiRequest<{ user: User; token: string }>('/artist/auth/login', {
          method: 'POST',
          body: JSON.stringify({ phone, password })
        });
        setAuthToken(res.token);
        set({
          user: res.user,
          artistName: res.user.name,
          token: res.token,
          isLoggedIn: true
        });
        // Trigger initial data loading
        usePortfolioStore.getState().fetchPortfolio();
        useArtistOrderStore.getState().fetchOrders();
        useFinanceStore.getState().fetchLedger();
      },
      logout: () => {
        setAuthToken(null);
        set({ user: null, artistName: '', isLoggedIn: false, token: null });
        
        // Clear other stores
        usePortfolioStore.setState({ 
          artworks: [], 
          stats: { earnings: 0, pendingCount: 0, listingsCount: 0 } 
        });
        useArtistOrderStore.setState({ orders: [] });
        useFinanceStore.setState({ balance: 0, pendingBalance: 0, transactions: [] });
      }
    }),
    {
      name: 'artist-auth-storage',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        if (state?.token) {
          setAuthToken(state.token);
        }
      }
    }
  )
);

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
