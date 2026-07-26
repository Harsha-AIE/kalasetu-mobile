export interface User {
  id: string;
  name: string;
  phone: string;
  role: 'consumer' | 'artist';
  avatar?: string;
}

export interface Artwork {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  medium: string;
  dimensions: string;
  price: number;
  status: 'live' | 'draft' | 'edit_required';
  image: string;
  images?: string[];
  description: string;
  category: string;
  viewsDaily?: number;
  rating?: number;
  sales?: number;
  authentic: boolean;
  inStock: boolean;
}

export interface ShippingAddress {
  fullName: string;
  address: string;
  city: string;
  pincode: string;
}

export interface TrackingStep {
  status: 'placed' | 'collected' | 'transit' | 'out_for_delivery' | 'delivered';
  label: string;
  timestamp: string;
  completed: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  artworkId: string;
  artworkTitle: string;
  artworkImage: string;
  artistName: string;
  price: number;
  date: string;
  artistId: string;
  status: 'placed' | 'collected' | 'transit' | 'out_for_delivery' | 'delivered';
  shippingAddress?: ShippingAddress;
  paymentMethod?: 'UPI' | 'Card' | 'NetBanking';
  trackingTimeline: TrackingStep[];
}

export interface ArtistStats {
  earnings: number;
  pendingCount: number;
  listingsCount: number;
}

export interface PayoutTransaction {
  id: string;
  amount: number;
  date: string;
  status: 'completed' | 'pending';
  commissionDeducted: number;
}

export interface SupportTicket {
  id: string;
  type: string;
  description: string;
  attachmentUri?: string;
  status: 'open' | 'resolved';
  createdAt: string;
}

export interface Review {
  id: string;
  artworkId: string;
  artworkTitle: string;
  artistName: string;
  rating: number;
  comment: string;
  imageUris?: string[];
  createdAt: string;
}
