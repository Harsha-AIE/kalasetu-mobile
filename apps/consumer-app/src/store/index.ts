import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Artwork, Order, ShippingAddress, User } from '../../../../shared/src/types';
import { apiRequest, setAuthToken } from '../../../../shared/src/utils/api';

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
      const newItems = [...state.items];
      newItems[existingIndex].quantity += 1;
      return { items: newItems };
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
    return {
      items: state.items.map((item: any) => 
        item.artwork.id === artworkId ? { ...item, quantity } : item
      )
    };
  }),

  clearCart: () => set({ items: [] }),

  getSubtotal: () => {
    return get().items.reduce((sum: number, item: any) => sum + (item.artwork.price * item.quantity), 0);
  },

  getShippingFee: () => {
    const subtotal = get().getSubtotal();
    if (subtotal === 0) return 0;
    return subtotal > 30000 ? 500 : 1000;
  },

  getTotal: () => {
    return get().getSubtotal() + get().getShippingFee();
  }
}));

interface UserState {
  user: User | null;
  isLoggedIn: boolean;
  token: string | null;
  register: (phone: string, password: string, name: string) => Promise<void>;
  login: (phone: string, password: string) => Promise<void>;
  logout: () => void;
}

export const useUserStore = create<UserState>()(
  persist(
    (set) => ({
      user: null,
      isLoggedIn: false,
      token: null,
      register: async (phone: string, password: string, name: string) => {
        const res = await apiRequest<{ user: User; token: string }>('/consumer/auth/register', {
          method: 'POST',
          body: JSON.stringify({ phone, password, name })
        });
        setAuthToken(res.token);
        set({
          user: res.user,
          token: res.token,
          isLoggedIn: true
        });
        useOrderStore.getState().fetchOrders();
      },
      login: async (phone: string, password: string) => {
        const res = await apiRequest<{ user: User; token: string }>('/consumer/auth/login', {
          method: 'POST',
          body: JSON.stringify({ phone, password })
        });
        setAuthToken(res.token);
        set({
          user: res.user,
          token: res.token,
          isLoggedIn: true
        });
        useOrderStore.getState().fetchOrders();
      },
      logout: () => {
        setAuthToken(null);
        set({ user: null, isLoggedIn: false, token: null });
        
        // Clear other stores
        useCartStore.setState({ items: [] });
        useExploreStore.setState({ artworks: [], categories: [], loading: false });
        useOrderStore.setState({ orders: [] });
      }
    }),
    {
      name: 'consumer-auth-storage',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        if (state?.token) {
          setAuthToken(state.token);
        }
      }
    }
  )
);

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
      set({ orders });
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
