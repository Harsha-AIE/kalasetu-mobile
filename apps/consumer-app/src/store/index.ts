import { create } from 'zustand';
import { Artwork, Order, ShippingAddress, User, TrackingStep } from '../../../../shared/src/types';
import { MOCK_ORDERS } from '../../../../shared/src/utils/mockData';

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
    return subtotal > 30000 ? 500 : 1000; // Flat enterprise logic
  },

  getTotal: () => {
    return get().getSubtotal() + get().getShippingFee();
  }
}));

interface UserState {
  user: User | null;
  isLoggedIn: boolean;
  login: (phone: string, name?: string) => void;
  logout: () => void;
}

export const useUserStore = create<UserState>((set) => ({
  user: null,
  isLoggedIn: false,
  login: (phone: string, name = 'Arjun Sharma') => set({
    isLoggedIn: true,
    user: {
      id: 'usr-123',
      name,
      phone,
      role: 'consumer',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80'
    }
  }),
  logout: () => set({ user: null, isLoggedIn: false })
}));

interface OrderState {
  orders: Order[];
  placeOrder: (address: ShippingAddress, paymentMethod: 'UPI' | 'Card' | 'NetBanking') => Order | null;
  updateOrderStatus: (orderId: string, status: Order['status'], timelineText?: string) => void;
}

export const useOrderStore = create<OrderState>((set, get) => ({
  orders: MOCK_ORDERS, // Pre-seeded with historical tracks

  placeOrder: (address, paymentMethod) => {
    const cartItems = useCartStore.getState().items;
    if (cartItems.length === 0) return null;

    const firstItem = cartItems[0].artwork;
    const subtotal = useCartStore.getState().getSubtotal();
    const shipping = useCartStore.getState().getShippingFee();
    const totalPayable = subtotal + shipping;

    const newOrderNumber = `KS-${Math.floor(1000 + Math.random() * 9000)}`;
    const newOrderId = `ord-${Date.now()}`;

    const timeline: TrackingStep[] = [
      { status: 'placed', label: 'Order Placed', timestamp: new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }), completed: true },
      { status: 'collected', label: 'Artwork Collected from Artist', timestamp: 'Pending collection', completed: false },
      { status: 'transit', label: 'In Transit', timestamp: 'Pending dispatch', completed: false },
      { status: 'out_for_delivery', label: 'Out for Delivery', timestamp: 'Pending transit', completed: false },
      { status: 'delivered', label: 'Delivered', timestamp: 'Pending delivery', completed: false }
    ];

    const newOrder: Order = {
      id: newOrderId,
      orderNumber: newOrderNumber,
      artworkId: firstItem.id,
      artworkTitle: firstItem.title,
      artworkImage: firstItem.image,
      artistName: firstItem.artistName,
      price: totalPayable,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      artistId: firstItem.artistId,
      status: 'placed',
      shippingAddress: address,
      paymentMethod: paymentMethod,
      trackingTimeline: timeline
    };

    set((state: any) => ({ orders: [newOrder, ...state.orders] }));
    useCartStore.getState().clearCart();
    return newOrder;
  },

  updateOrderStatus: (orderId: string, status: any, timelineText = '') => set((state: any) => ({
    orders: state.orders.map((order: any) => {
      if (order.id !== orderId) return order;

      const dateStr = new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
      
      const newTimeline = order.trackingTimeline.map((step: any) => {
        if (step.status === status) {
          return { ...step, completed: true, timestamp: timelineText || dateStr };
        }
        // If we transition to a later status, make sure preceding statuses are marked complete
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
    })
  }))
}));
