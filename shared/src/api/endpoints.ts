/**
 * Typed helpers per domain, matching the routers mounted in
 * backend/app/api/v1/api.py (all under /api/v1). Screens call these (directly
 * or through the app stores), never raw fetch. If a path changes in
 * docs/API_CONTRACT.md, fix it here and in shared/src/mocks/router.ts.
 */
import { api, uploadFile, UploadFile } from '../utils/api';
import type {
  Address,
  AddressInput,
  ArtistArtworkList,
  ArtistCard,
  ArtistDashboard,
  ArtistOrder,
  ArtistOrderList,
  ArtistPublicProfile,
  ArtistQuery,
  ArtistReviewsView,
  ArtistSettings,
  Artwork,
  ArtworkCard,
  ArtworkDetail,
  ArtworkInput,
  ArtworkQuery,
  AuthResponse,
  CategoryList,
  CategorySuggestion,
  CategorySuggestionInput,
  CertificateView,
  CheckoutInput,
  CheckoutSession,
  ConsumerOrder,
  DamageClaim,
  DamageClaimInput,
  FollowItem,
  HomeFeed,
  Invoice,
  LedgerEntry,
  Me,
  MeUpdate,
  OtpRequestResponse,
  PackingUpdate,
  Page,
  Payment,
  PaymentResult,
  PaymentVerifyInput,
  Payout,
  PayoutMethod,
  PayoutMethodInput,
  PayoutRequestInput,
  PriceBreakdown,
  PricePreviewInput,
  PublicSettings,
  Quote,
  Review,
  ReviewInput,
  ReviewList,
  ShelfView,
  Statement,
  Story,
  StoryChapterInput,
  StoryChapterKey,
  SupportTicket,
  TicketCreate,
  TicketMessageInput,
  TokenPair,
  UploadKind,
  UploadResult,
  UserRole,
  Verification,
  VerificationCheckKey,
  VerificationCheckSubmission,
  Wallet,
  WishlistView,
} from './types';

/* ---------------- auth + me (both roles) ---------------- */

export const authApi = (role: UserRole) => ({
  requestOtp: (phone: string) => api.post<OtpRequestResponse>(`/${role}/auth/otp/request`, { phone }),
  verifyOtp: (phone: string, code: string, name?: string) =>
    api.post<AuthResponse>(`/${role}/auth/otp/verify`, { phone, code, name }),
  refresh: (refreshToken: string) => api.post<TokenPair>(`/${role}/auth/refresh`, { refreshToken }),
  logout: (refreshToken?: string | null) => api.post<void>(`/${role}/auth/logout`, { refreshToken }),
  /** Password fallback. */
  loginWithPassword: (phone: string, password: string) =>
    api.post<AuthResponse>(`/${role}/auth/login`, { phone, password }),
  registerWithPassword: (name: string, phone: string, password: string) =>
    api.post<AuthResponse>(`/${role}/auth/register`, { name, phone, password }),
  me: () => api.get<Me>(`/${role}/me`),
  updateMe: (patch: MeUpdate) => api.patch<Me>(`/${role}/me`, patch),
});

/* ---------------- public (no login needed) ---------------- */

export const publicApi = {
  settings: () => api.get<PublicSettings>('/public/settings'),
  categories: () => api.get<CategoryList>('/public/categories'),
  home: () => api.get<HomeFeed>('/public/home'),
  artworks: (query?: ArtworkQuery) => api.get<Page<ArtworkCard>>('/public/artworks', query),
  artwork: (idOrSlug: string) => api.get<ArtworkDetail>(`/public/artworks/${encodeURIComponent(idOrSlug)}`),
  artists: (query?: ArtistQuery) => api.get<Page<ArtistCard>>('/public/artists', query),
  artist: (idOrSlug: string) => api.get<ArtistPublicProfile>(`/public/artists/${encodeURIComponent(idOrSlug)}`),
  artistReviews: (idOrSlug: string, page = 1) =>
    api.get<ReviewList>(`/public/artists/${encodeURIComponent(idOrSlug)}/reviews`, { page }),
  certificate: (certificateId: string) =>
    api.get<CertificateView>(`/public/certificates/${encodeURIComponent(certificateId)}`),
};

/* ---------------- consumer ---------------- */

export const consumerApi = {
  // Saved + follows
  wishlist: () => api.get<WishlistView>('/consumer/wishlist'),
  save: (artworkId: string) => api.put<WishlistView>(`/consumer/wishlist/${artworkId}`),
  unsave: (artworkId: string) => api.delete<WishlistView>(`/consumer/wishlist/${artworkId}`),
  follows: () => api.get<FollowItem[]>('/consumer/follows'),
  follow: (artistId: string) => api.put<void>(`/consumer/follows/${artistId}`),
  unfollow: (artistId: string) => api.delete<void>(`/consumer/follows/${artistId}`),

  // Addresses (return the full list)
  addresses: () => api.get<Address[]>('/consumer/me/addresses'),
  addAddress: (input: AddressInput) => api.post<Address[]>('/consumer/me/addresses', input),
  updateAddress: (id: string, input: Partial<AddressInput>) => api.patch<Address[]>(`/consumer/me/addresses/${id}`, input),
  deleteAddress: (id: string) => api.delete<Address[]>(`/consumer/me/addresses/${id}`),
  setDefaultAddress: (id: string) => api.post<Address[]>(`/consumer/me/addresses/${id}/default`),

  // Checkout (C7 -> C8 -> C9)
  quote: (artworkIds: string[]) => api.post<Quote>('/consumer/checkout/quote', { artworkIds }),
  checkout: (input: CheckoutInput) => api.post<CheckoutSession>('/consumer/checkout', input),
  verifyPayment: (input: PaymentVerifyInput) => api.post<PaymentResult>('/consumer/payments/verify', input),
  cancelPayment: (paymentId: string) => api.post<Payment>(`/consumer/payments/${paymentId}/cancel`),
  payment: (paymentId: string) => api.get<Payment>(`/consumer/payments/${paymentId}`),
  /**
   * Mock payments (`session.provider === 'mock'`, RAZORPAY_MODE=mock): the app shows
   * its own test sheet, then calls this. Backend accepts any `mock_pay_...` id
   * with a non-empty signature.
   */
  completeMockPayment: (session: Pick<CheckoutSession, 'paymentId' | 'razorpayOrderId'>) =>
    api.post<PaymentResult>('/consumer/payments/verify', {
      paymentId: session.paymentId,
      razorpayOrderId: session.razorpayOrderId,
      razorpayPaymentId: `mock_pay_${Date.now()}`,
      razorpaySignature: 'mock_signature',
    } satisfies PaymentVerifyInput),

  // Orders
  orders: (view?: 'active' | 'past', page = 1) => api.get<Page<ConsumerOrder>>('/consumer/orders', { view, page }),
  /** By id or code (KS-9823). */
  order: (idOrCode: string) => api.get<ConsumerOrder>(`/consumer/orders/${encodeURIComponent(idOrCode)}`),
  invoice: (orderId: string) => api.get<Invoice>(`/consumer/orders/${orderId}/invoice`),
  reportDamage: (orderId: string, input: DamageClaimInput) =>
    api.post<DamageClaim>(`/consumer/orders/${orderId}/damage-claim`, input),
  claim: (claimId: string) => api.get<DamageClaim>(`/consumer/claims/${claimId}`),

  // Reviews + shelf
  review: (input: ReviewInput) => api.post<Review>('/consumer/reviews', input),
  myReviews: () => api.get<Review[]>('/consumer/reviews'),
  shelf: () => api.get<ShelfView>('/consumer/shelf'),

  // Support (relayed by KalaSetu; never buyer-artist chat)
  tickets: () => api.get<SupportTicket[]>('/consumer/support/tickets'),
  ticket: (id: string) => api.get<SupportTicket>(`/consumer/support/tickets/${id}`),
  openTicket: (input: TicketCreate) => api.post<SupportTicket>('/consumer/support/tickets', input),
  replyTicket: (id: string, input: TicketMessageInput) =>
    api.post<SupportTicket>(`/consumer/support/tickets/${id}/messages`, input),
};

/* ---------------- artist ---------------- */

export const artistApi = {
  settings: () => api.get<ArtistSettings>('/artist/settings'),
  dashboard: () => api.get<ArtistDashboard>('/artist/dashboard'),

  // Verification (A2)
  verification: () => api.get<Verification>('/artist/verification'),
  submitCheck: (key: VerificationCheckKey, input: VerificationCheckSubmission) =>
    api.put<Verification>(`/artist/verification/checks/${key}`, input),
  /** Remove the single photo from a document section and set it back to pending. */
  removeCheckDocument: (key: VerificationCheckKey) =>
    api.delete<Verification>(`/artist/verification/checks/${key}/document`),
  /** After every section is uploaded: send all of them for admin review. */
  confirmVerification: () => api.post<Verification>('/artist/verification/confirm'),

  // Artworks (A4-A6)
  artworks: () => api.get<ArtistArtworkList>('/artist/artworks'),
  artwork: (id: string) => api.get<Artwork>(`/artist/artworks/${id}`),
  createArtwork: (input: ArtworkInput) => api.post<Artwork>('/artist/artworks', input),
  updateArtwork: (id: string, input: ArtworkInput) => api.patch<Artwork>(`/artist/artworks/${id}`, input),
  deleteArtwork: (id: string) => api.delete<void>(`/artist/artworks/${id}`),
  submitArtwork: (id: string) => api.post<Artwork>(`/artist/artworks/${id}/submit`),
  pricePreview: (input: PricePreviewInput) => api.post<PriceBreakdown>('/artist/pricing/preview', input),
  suggestCategory: (input: CategorySuggestionInput) => api.post<CategorySuggestion>('/artist/categories/suggest', input),
  categorySuggestions: () => api.get<CategorySuggestion[]>('/artist/categories/suggestions'),

  // Orders (A7-A8)
  orders: (tab?: 'pickup' | 'in_transit' | 'completed' | 'other') => api.get<ArtistOrderList>('/artist/orders', { tab }),
  order: (id: string) => api.get<ArtistOrder>(`/artist/orders/${encodeURIComponent(id)}`),
  updatePacking: (id: string, input: PackingUpdate) => api.put<ArtistOrder>(`/artist/orders/${id}/packing`, input),
  markReady: (id: string) => api.post<ArtistOrder>(`/artist/orders/${id}/ready`),

  // Wallet + payouts (A9-A10)
  wallet: () => api.get<Wallet>('/artist/wallet'),
  walletEntries: () => api.get<LedgerEntry[]>('/artist/wallet/entries'),
  requestPayout: (input: PayoutRequestInput = {}) => api.post<Payout>('/artist/payouts', input),
  payouts: () => api.get<Payout[]>('/artist/payouts'),
  payout: (id: string) => api.get<Payout>(`/artist/payouts/${id}`),
  /** Months with activity, newest first ("2026-09"). */
  statementMonths: () => api.get<string[]>('/artist/statements'),
  statement: (month: string) => api.get<Statement>(`/artist/statements/${month}`),
  commissionInvoice: (month: string) => api.get<Invoice>(`/artist/statements/${month}/commission-invoice`),
  payoutMethods: () => api.get<PayoutMethod[]>('/artist/me/payout-methods'),
  addPayoutMethod: (input: PayoutMethodInput) => api.post<PayoutMethod[]>('/artist/me/payout-methods', input),
  deletePayoutMethod: (id: string) => api.delete<PayoutMethod[]>(`/artist/me/payout-methods/${id}`),
  setDefaultPayoutMethod: (id: string) => api.post<PayoutMethod[]>(`/artist/me/payout-methods/${id}/default`),

  // Reviews (A12)
  reviews: () => api.get<ArtistReviewsView>('/artist/reviews'),
  sendThanks: (reviewId: string, message: string) => api.post<Review>(`/artist/reviews/${reviewId}/thanks`, { message }),

  // Kala Katha story (A-SIG1)
  story: () => api.get<Story>('/artist/story'),
  saveChapter: (key: StoryChapterKey, input: StoryChapterInput) => api.put<Story>(`/artist/story/${key}`, input),

  // Support (A11)
  tickets: () => api.get<SupportTicket[]>('/artist/support/tickets'),
  ticket: (id: string) => api.get<SupportTicket>(`/artist/support/tickets/${id}`),
  openTicket: (input: TicketCreate) => api.post<SupportTicket>('/artist/support/tickets', input),
  replyTicket: (id: string, input: TicketMessageInput) =>
    api.post<SupportTicket>(`/artist/support/tickets/${id}/messages`, input),
};

/* ---------------- uploads ---------------- */

export const uploadApi = {
  /**
   * Uploads one file (JPEG/PNG/WebP; PDF for document/support) and returns the
   * stored URL. Multipart field `file`, form field `kind`.
   */
  file: (file: UploadFile, kind: UploadKind = 'artwork'): Promise<UploadResult> => uploadFile(file, kind),
};
