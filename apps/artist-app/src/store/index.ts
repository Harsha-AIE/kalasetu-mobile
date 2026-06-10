import { create } from 'zustand';
import { Artwork, Order, PayoutTransaction, ArtistStats, SupportTicket, Review } from '../../../../shared/src/types';
import { MOCK_ARTWORKS, MOCK_ORDERS, MOCK_PAYOUTS, MOCK_ARTIST_STATS, MOCK_REVIEWS } from '../../../../shared/src/utils/mockData';

interface ArtistAuthState {
  artistName: string;
  isLoggedIn: boolean;
  login: (phone: string) => void;
  logout: () => void;
}

export const useArtistAuthStore = create<ArtistAuthState>((set) => ({
  artistName: 'Sunita Devi',
  isLoggedIn: false,
  login: (phone: string) => set({ isLoggedIn: true }),
  logout: () => set({ isLoggedIn: false })
}));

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
  addArtwork: (artwork: Omit<Artwork, 'id' | 'artistId' | 'artistName' | 'viewsDaily'>) => void;
  deleteArtwork: (artworkId: string) => void;
  suggestCategory: (name: string, requirements: string) => void;
}

export const usePortfolioStore = create<PortfolioState>((set) => {
  const initialArtworks = MOCK_ARTWORKS.filter((art: any) => art.artistId === 'artist-1');
  return {
    artworks: initialArtworks,
    stats: {
      ...MOCK_ARTIST_STATS,
      listingsCount: initialArtworks.length
    },
    suggestedCategories: [
      { id: 'sc-1', name: 'Terracotta Craft', requirements: 'Clay-based pottery and reliefs', status: 'approved' },
      { id: 'sc-2', name: 'Gond Art', requirements: 'Traditional Gond tribal paintings', status: 'pending' }
    ],

  addArtwork: (newArt: any) => set((state: any) => {
    const artworkId = `art-${Date.now()}`;
    const fullArtwork: Artwork = {
      ...newArt,
      id: artworkId,
      artistId: 'artist-1',
      artistName: 'Sunita Devi',
      viewsDaily: 0
    };
    
    const newArtworks = [fullArtwork, ...state.artworks];
    const newStats = {
      ...state.stats,
      listingsCount: newArtworks.length
    };

    return { 
      artworks: newArtworks,
      stats: newStats
    };
  }),

  deleteArtwork: (artworkId: string) => set((state: any) => {
    const newArtworks = state.artworks.filter((art: any) => art.id !== artworkId);
    const newStats = {
      ...state.stats,
      listingsCount: newArtworks.length
    };
    return {
      artworks: newArtworks,
      stats: newStats
    };
  }),
  suggestCategory: (name: string, requirements: string) => set((state: any) => ({
    suggestedCategories: [
      ...state.suggestedCategories,
      {
        id: `sc-${Date.now()}`,
        name,
        requirements,
        status: 'pending'
      }
    ]
  }))
  };
});

interface FinanceState {
  balance: number;
  pendingBalance: number;
  transactions: PayoutTransaction[];
  withdrawFunds: () => boolean;
}

export const useFinanceStore = create<FinanceState>((set, get) => ({
  balance: 28500, // Available balance as per Figma
  pendingBalance: 18500, // Pending payouts
  transactions: MOCK_PAYOUTS,

  withdrawFunds: () => {
    const currentBalance = get().balance;
    if (currentBalance <= 0) return false;

    const transactionAmount = currentBalance;
    const commission = Math.round(transactionAmount * 0.015); // 1.5% flat
    const netPayout = transactionAmount - commission;

    const newTx: PayoutTransaction = {
      id: `pay-${Date.now()}`,
      amount: netPayout,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      status: 'pending',
      commissionDeducted: commission
    };

    set((state) => {
      const newPortfolioStats = usePortfolioStore.getState().stats;
      usePortfolioStore.setState({
        stats: {
          ...newPortfolioStats,
          earnings: newPortfolioStats.earnings + netPayout
        }
      });
      
      return {
        balance: 0,
        transactions: [newTx, ...state.transactions]
      };
    });

    return true;
  }
}));

interface OrderState {
  orders: Order[];
  updateOrderStatus: (orderId: string, status: Order['status'], timelineText?: string) => void;
}

export const useArtistOrderStore = create<OrderState>((set) => ({
  orders: MOCK_ORDERS.filter((ord: any) => ord.artistId === 'artist-1'), // Artist Sunita Devi orders

  updateOrderStatus: (orderId: string, status: any, timelineText = '') => set((state: any) => {
    const updatedOrders = state.orders.map((order: any) => {
      if (order.id !== orderId) return order;

      const dateStr = new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
      
      const newTimeline = order.trackingTimeline.map((step: any) => {
        if (step.status === status) {
          return { ...step, completed: true, timestamp: timelineText || dateStr };
        }
        
        const statusOrder: Order['status'][] = ['placed', 'collected', 'transit', 'out_for_delivery', 'delivered'];
        const currentIdx = statusOrder.indexOf(status);
        const stepIdx = statusOrder.indexOf(step.status);
        
        if (stepIdx < currentIdx) {
          return { ...step, completed: true, timestamp: step.timestamp.includes('Pending') ? dateStr : step.timestamp };
        }
        return step;
      });

      return {
        ...order,
        status,
        trackingTimeline: newTimeline
      };
    });

    // Update global consumer order store too to show Monorepo integrity simulation
    try {
      const { useOrderStore } = require('../../../consumer-app/src/store');
      if (useOrderStore) {
        useOrderStore.getState().updateOrderStatus(orderId, status, timelineText);
      }
    } catch (e) {
      console.log('Synchronized store simulation', e);
    }

    return { orders: updatedOrders };
  })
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
  reviews: MOCK_REVIEWS,
  addReview: (artworkId: string, artworkTitle: string, rating: number, comment: string, imageUris?: string[]) => set((state: any) => {
    const newReview: Review = {
      id: `rev-${Date.now()}`,
      artworkId,
      artworkTitle,
      artistName: 'Sunita Devi',
      rating,
      comment,
      imageUris,
      createdAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    };
    return { reviews: [newReview, ...state.reviews] };
  })
}));
