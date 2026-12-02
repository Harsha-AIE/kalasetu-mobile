/**
 * KalaSetu API types. Mirrors the backend Pydantic schemas in backend/app/schemas/*.py
 * and docs/API_CONTRACT.md. Keep the three in sync: when a router changes a shape,
 * update the schema, the contract and this file together.
 *
 * Conventions
 * - Money is integer rupees (`Rupees`).
 * - Dates are ISO 8601 strings in UTC (`ISODate`).
 * - Every document has `id: string`.
 * - Errors: `{ error: { code, message, details? } }` (see ApiError).
 */

export type Rupees = number;
export type ISODate = string;

// ---------------------------------------------------------------------------
// Common
// ---------------------------------------------------------------------------

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface OkResponse {
  ok: boolean;
}

export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
}

export type AppLanguage = 'en' | 'hi' | 'ta' | 'bn' | 'mr' | 'mai';

/** Kala Raksha money chip shown next to any amount. */
export type MoneyChip = 'held' | 'released' | 'requested' | 'paid' | 'frozen' | 'refunded' | 'cancelled';

export interface Address {
  id: string;
  label?: string | null;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  area?: string | null;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export type AddressInput = Omit<Address, 'id' | 'isDefault'> & { isDefault?: boolean };

export interface ReasonInput {
  reason: string;
}

export interface NoteInput {
  note: string;
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export interface PlatformSettings {
  commissionPercent: number;
  gstPercent: number;
  commissionGstPercent: number;
  payoutHoldDays: number;
  damageWindowHours: number;
  shippingSmall: Rupees;
  shippingLarge: Rupees;
  smallMaxInches: number;
  gstin: string;
  legalName: string;
  registeredAddress: string;
  supportEmail: string;
  supportPhone?: string | null;
  minPayoutAmount: Rupees;
  updatedAt?: ISODate | null;
  updatedBy?: string | null;
}

export type PlatformSettingsUpdate = Partial<Omit<PlatformSettings, 'updatedAt' | 'updatedBy'>>;

/** GET /public/settings. Never includes the commission rate. */
export interface PublicSettings {
  gstPercent: number;
  payoutHoldDays: number;
  damageWindowHours: number;
  shippingSmall: Rupees;
  shippingLarge: Rupees;
  smallMaxInches: number;
  supportEmail: string;
  supportPhone?: string | null;
  otpMode: 'test' | 'combirds';
  paymentsMode: 'mock' | 'live';
}

/** GET /artist/settings. */
export interface ArtistSettings extends PublicSettings {
  commissionPercent: number;
  minPayoutAmount: Rupees;
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export interface OtpRequest {
  phone: string;
}

export interface OtpRequestResponse {
  sent: boolean;
  phone: string;
  mode: 'test' | 'combirds';
  expiresInSeconds: number;
  resendInSeconds: number;
}

export interface OtpVerify {
  phone: string;
  code: string;
  name?: string;
  appLanguage?: AppLanguage;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  tokenType: 'bearer';
  /** Access token lifetime in seconds. */
  expiresIn: number;
}

export interface AuthResponse extends TokenPair {
  user: Me;
  isNewUser: boolean;
  /** Show the name step, then PATCH /{role}/me { name }. */
  needsName: boolean;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface PasswordRegister {
  name: string;
  phone: string;
  password: string;
}

export interface PasswordLogin {
  phone: string;
  password: string;
}

export interface AdminLogin {
  email: string;
  password: string;
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export type UserRole = 'consumer' | 'artist';
export type UserStatus = 'active' | 'suspended';

export type VerificationCheckKey = 'id_proof' | 'bank' | 'art_sample' | 'address_proof' | 'video_call';
export type CheckStatus = 'pending' | 'uploaded' | 'submitted' | 'verified' | 'rejected';
export type VerificationStatus = 'not_started' | 'in_progress' | 'info_requested' | 'verified' | 'rejected';

export interface DocumentRef {
  url: string;
  name?: string | null;
  uploadedAt?: ISODate | null;
}

export interface VerificationCheck {
  key: VerificationCheckKey;
  label: string;
  status: CheckStatus;
  documents: DocumentRef[];
  details: Record<string, unknown>;
  note?: string | null;
  uploadedAt?: ISODate | null;
  submittedAt?: ISODate | null;
  verifiedAt?: ISODate | null;
}

export interface Verification {
  status: VerificationStatus;
  checksDone: number; // admin-verified checks
  checksTotal: number;
  uploadedChecks: number; // sections the artist has uploaded
  submittedChecks: number; // sections confirmed for review
  checks: VerificationCheck[];
  verifiedAt?: ISODate | null;
  infoRequest?: string | null;
  rejectReason?: string | null;
  /** True while the admin desk is reviewing: the artist cannot edit. */
  underReview: boolean;
}

export interface VerificationCheckSubmission {
  documents?: DocumentRef[];
  details?: Record<string, unknown>;
  note?: string;
}

export interface VerificationCheckDecision {
  status: CheckStatus;
  note?: string;
}

export interface VerificationInfoRequest {
  message: string;
  check?: VerificationCheckKey;
}

export interface PayoutMethod {
  id: string;
  type: 'bank' | 'upi';
  /** Masked, e.g. "SBI ····4417" or "rajesh.jha@okaxis". */
  label: string;
  bankName?: string | null;
  accountLast4?: string | null;
  ifsc?: string | null;
  accountHolder?: string | null;
  upiId?: string | null;
  verified: boolean;
  isDefault: boolean;
}

export interface PayoutMethodInput {
  type: 'bank' | 'upi';
  bankName?: string;
  accountNumber?: string;
  ifsc?: string;
  accountHolder?: string;
  upiId?: string;
  isDefault?: boolean;
}

export interface ArtistStats {
  works: number;
  liveWorks: number;
  sold: number;
  rating: number;
  reviewCount: number;
}

export interface ArtistProfile {
  slug?: string | null;
  artFormId?: string | null;
  artForm?: string | null;
  artFormStyle?: string | null;
  styleCategoryIds: string[];
  village?: string | null;
  district?: string | null;
  state?: string | null;
  lineage?: string | null;
  guruName?: string | null;
  practisingSince?: number | null;
  languages: string[];
  bio?: string | null;
  quote?: string | null;
  coverUrl?: string | null;
  awards: string[];
  gstin?: string | null;
  verification: Verification;
  payoutMethods: PayoutMethod[];
  stats: ArtistStats;
  featured: boolean;
  sponsored: boolean;
  sponsoredUntil?: ISODate | null;
}

export type ArtistProfileUpdate = Partial<
  Pick<
    ArtistProfile,
    | 'artFormId'
    | 'artFormStyle'
    | 'styleCategoryIds'
    | 'village'
    | 'district'
    | 'state'
    | 'lineage'
    | 'guruName'
    | 'practisingSince'
    | 'languages'
    | 'bio'
    | 'quote'
    | 'coverUrl'
    | 'awards'
    | 'gstin'
  >
>;

/** GET /consumer/me, GET /artist/me. */
export interface Me {
  id: string;
  role: UserRole;
  phone: string;
  name?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  city?: string | null;
  state?: string | null;
  appLanguage: AppLanguage;
  status: UserStatus;
  profileComplete: boolean;
  hasPassword: boolean;
  /** Consumers only. */
  addresses: Address[];
  /** Artists only. */
  artistProfile?: ArtistProfile | null;
  createdAt?: ISODate | null;
}

export interface MeUpdate {
  name?: string;
  email?: string;
  avatarUrl?: string;
  city?: string;
  state?: string;
  appLanguage?: AppLanguage;
  artistProfile?: ArtistProfileUpdate;
}

export interface SetPasswordInput {
  password: string;
  currentPassword?: string;
}

// ---------------------------------------------------------------------------
// Public artists
// ---------------------------------------------------------------------------

export interface ArtistCard {
  id: string;
  slug: string;
  name: string;
  avatarUrl?: string | null;
  artForm?: string | null;
  artFormStyle?: string | null;
  village?: string | null;
  state?: string | null;
  practisingSince?: number | null;
  verified: boolean;
  stats: ArtistStats;
  featured: boolean;
  sponsored: boolean;
}

export interface ArtistPassport extends ArtistCard {
  district?: string | null;
  lineage?: string | null;
  guruName?: string | null;
  yearsPractising?: number | null;
  languages: string[];
  bio?: string | null;
  quote?: string | null;
  coverUrl?: string | null;
  awards: string[];
  verifiedAt?: ISODate | null;
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export type CategoryKind = 'art_form' | 'style';
export type SuggestionStatus = 'pending' | 'approved' | 'rejected';

export interface Category {
  id: string;
  kind: CategoryKind;
  name: string;
  slug: string;
  region?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  order: number;
  visible: boolean;
  workCount: number;
}

export interface CategoryInput {
  kind: CategoryKind;
  name: string;
  region?: string;
  description?: string;
  imageUrl?: string;
  visible?: boolean;
}

export type CategoryUpdate = Partial<Omit<CategoryInput, 'kind'>>;

export interface CategoryReorder {
  kind: CategoryKind;
  ids: string[];
}

export interface MediumOption {
  value: Medium;
  label: string;
}

export interface CategoryList {
  artForms: Category[];
  styles: Category[];
  mediums: MediumOption[];
}

export interface CategorySuggestionInput {
  kind: CategoryKind;
  name: string;
  note?: string;
}

export interface CategorySuggestion {
  id: string;
  kind: CategoryKind;
  name: string;
  note?: string | null;
  artistId: string;
  artistName?: string | null;
  status: SuggestionStatus;
  decisionNote?: string | null;
  decidedBy?: string | null;
  decidedAt?: ISODate | null;
  createdAt?: ISODate | null;
}

// ---------------------------------------------------------------------------
// Artworks
// ---------------------------------------------------------------------------

export type ArtworkStatus = 'draft' | 'pending_review' | 'live' | 'edit_required' | 'rejected' | 'sold';
export type Medium = 'acrylic' | 'oils' | 'watercolour' | 'charcoal' | 'natural_pigments' | 'other';
export type ShippingMode = 'included' | 'at_checkout';
export type SizeClass = 'small' | 'large';
export type PhotoRole = 'front' | 'detail' | 'signature' | 'making_of';

export interface ArtworkPhoto {
  url: string;
  role: PhotoRole;
  width?: number | null;
  height?: number | null;
  caption?: string | null;
}

export interface MakingOfStep {
  day?: number | null;
  label: string;
  photoUrl: string;
  caption?: string | null;
}

/**
 * Full price breakdown (artist, order and admin views).
 * buyerPrice = price + gst; total = buyerPrice + shippingFee;
 * commission = commissionPercent of price; artistNet = price - commission.
 */
export interface PriceBreakdown {
  price: Rupees;
  gstPercent: number;
  gst: Rupees;
  buyerPrice: Rupees;
  shippingMode: ShippingMode;
  sizeClass: SizeClass;
  shippingFee: Rupees;
  total: Rupees;
  commissionPercent: number;
  commission: Rupees;
  artistNet: Rupees;
}

/** Buyer-facing price; never contains the commission. */
export interface BuyerPricing {
  buyerPrice: Rupees;
  gstIncluded: Rupees;
  shippingMode: ShippingMode;
  shippingFee: Rupees;
  total: Rupees;
  previousBuyerPrice?: Rupees | null;
}

export interface PriceSanity {
  flag: 'sane' | 'check_price';
  message: string;
}

export interface Artwork {
  id: string;
  code: string;
  slug: string;
  title: string;
  description?: string | null;
  tagline?: string | null;
  artistId: string;
  artistName: string;
  artFormId?: string | null;
  artForm?: string | null;
  artFormStyle?: string | null;
  styleCategoryId?: string | null;
  styleCategory?: string | null;
  medium?: Medium | null;
  materials?: string | null;
  widthIn?: number | null;
  heightIn?: number | null;
  sizeClass?: SizeClass | null;
  price?: Rupees | null;
  previousPrice?: Rupees | null;
  priceDroppedAt?: ISODate | null;
  shippingMode: ShippingMode;
  pricing?: PriceBreakdown | null;
  photos: ArtworkPhoto[];
  makingOf: MakingOfStep[];
  quote?: string | null;
  status: ArtworkStatus;
  reviewNote?: string | null;
  featured: boolean;
  featuredScore: number;
  sponsored: boolean;
  sponsoredUntil?: ISODate | null;
  certificateId?: string | null;
  views: number;
  saves: number;
  completeness: number;
  missing: string[];
  /** Admin views only. */
  priceSanity?: PriceSanity | null;
  createdAt?: ISODate | null;
  updatedAt?: ISODate | null;
  submittedAt?: ISODate | null;
  publishedAt?: ISODate | null;
  soldAt?: ISODate | null;
}

export interface ArtworkInput {
  title?: string;
  description?: string;
  tagline?: string;
  artFormId?: string;
  artFormStyle?: string;
  styleCategoryId?: string;
  medium?: Medium;
  materials?: string;
  widthIn?: number;
  heightIn?: number;
  price?: Rupees;
  shippingMode?: ShippingMode;
  photos?: ArtworkPhoto[];
  makingOf?: MakingOfStep[];
  quote?: string;
}

export interface ArtworkFlags {
  featured?: boolean;
  sponsored?: boolean;
  sponsoredUntil?: ISODate | null;
}

export type ArtworkStatusCounts = Record<ArtworkStatus, number>;

export interface ArtistArtworkList {
  items: Artwork[];
  counts: ArtworkStatusCounts;
}

export interface PricePreviewInput {
  price: Rupees;
  shippingMode?: ShippingMode;
  widthIn?: number;
  heightIn?: number;
}

export interface ArtworkCard {
  id: string;
  code: string;
  slug: string;
  title: string;
  tagline?: string | null;
  artistId: string;
  artistSlug?: string | null;
  artistName: string;
  artistPlace?: string | null;
  artistVerified: boolean;
  artForm?: string | null;
  widthIn?: number | null;
  heightIn?: number | null;
  imageUrl?: string | null;
  pricing: BuyerPricing;
  priceDropped: boolean;
  status: 'live' | 'sold';
  hasMakingOf: boolean;
  featured: boolean;
  sponsored: boolean;
  rating?: number | null;
  saved: boolean;
}

export interface TrustCheck {
  label: string;
  done: boolean;
}

export interface ArtworkDetail extends ArtworkCard {
  description?: string | null;
  medium?: Medium | null;
  materials?: string | null;
  artFormStyle?: string | null;
  styleCategory?: string | null;
  photos: ArtworkPhoto[];
  makingOf: MakingOfStep[];
  quote?: string | null;
  certificateId?: string | null;
  trustChecks: TrustCheck[];
  damageWindowHours: number;
  artist: ArtistPassport;
  moreByArtist: ArtworkCard[];
}

export type ArtworkSort = 'newest' | 'price_asc' | 'price_desc' | 'popular' | 'top_rated';
export type ArtistSort = 'newest_verified' | 'top_rated' | 'most_sold' | 'satisfaction';

export interface ArtworkQuery {
  q?: string;
  artForm?: string;
  style?: string;
  medium?: Medium;
  minPrice?: Rupees;
  maxPrice?: Rupees;
  size?: 'upto_18' | '18_24' | 'over_24';
  region?: string;
  shippingIncluded?: boolean;
  hasMakingOf?: boolean;
  artistId?: string;
  featured?: boolean;
  sponsored?: boolean;
  sort?: ArtworkSort;
  page?: number;
  pageSize?: number;
}

export interface ArtistQuery {
  q?: string;
  artForm?: string;
  state?: string;
  featured?: boolean;
  sponsored?: boolean;
  sort?: ArtistSort;
  page?: number;
  pageSize?: number;
}

// ---------------------------------------------------------------------------
// Orders, checkout, payments
// ---------------------------------------------------------------------------

export type OrderStatus =
  | 'placed'
  | 'pickup_scheduled'
  | 'ready_for_pickup'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'completed'
  | 'damage_claim'
  | 'cancelled';

export const ORDER_FLOW: OrderStatus[] = [
  'placed',
  'pickup_scheduled',
  'ready_for_pickup',
  'in_transit',
  'out_for_delivery',
  'delivered',
  'completed',
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  placed: 'Placed',
  pickup_scheduled: 'Awaiting pickup',
  ready_for_pickup: 'Ready for pickup',
  in_transit: 'In transit',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  completed: 'Completed',
  damage_claim: 'Damage claim',
  cancelled: 'Cancelled',
};

export type PaymentMethod = 'upi' | 'card' | 'netbanking';
export type PaymentStatus = 'created' | 'paid' | 'failed' | 'cancelled' | 'refunded' | 'partially_refunded';

export interface ShippingAddress {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  area?: string | null;
  city: string;
  state: string;
  pincode: string;
}

export interface OrderArtwork {
  id: string;
  code: string;
  slug: string;
  title: string;
  imageUrl?: string | null;
  widthIn?: number | null;
  heightIn?: number | null;
  artForm?: string | null;
}

export interface TimelineEvent {
  status: OrderStatus;
  at: ISODate;
  note?: string | null;
  by?: string | null;
}

export interface OrderStep {
  status: OrderStatus;
  label: string;
  at?: ISODate | null;
  note?: string | null;
  done: boolean;
  current: boolean;
  moneyChip?: MoneyChip | null;
}

export interface PickupInfo {
  windowStart?: ISODate | null;
  windowEnd?: ISODate | null;
  code?: string | null;
  partner?: string | null;
  trackingId?: string | null;
  collectedAt?: ISODate | null;
}

export interface PackingChecklist {
  dry: boolean;
  signedAndStickered: boolean;
  wrappedFlat: boolean;
  photosTaken: boolean;
  photoUrls: string[];
  completedAt?: ISODate | null;
}

export interface PackingUpdate {
  dry?: boolean;
  signedAndStickered?: boolean;
  wrappedFlat?: boolean;
  photoUrls?: string[];
}

export interface OrderPayment {
  paymentId: string;
  method?: PaymentMethod | null;
  provider: 'razorpay' | 'mock';
  providerPaymentId?: string | null;
  status: PaymentStatus;
  paidAt?: ISODate | null;
}

export interface TicketRef {
  id: string;
  code: string;
  subject: string;
  status: string;
}

export interface ClaimRef {
  id: string;
  status: string;
  ticketCode?: string | null;
  openedAt?: ISODate | null;
}

/** Full order, admin only (contains buyer contact data). */
export interface Order {
  id: string;
  code: string;
  status: OrderStatus;
  artwork: OrderArtwork;
  artistId: string;
  artistName: string;
  buyerId: string;
  buyerName: string;
  buyerFirstName: string;
  buyerCity: string;
  buyerPhone?: string | null;
  shippingAddress: ShippingAddress;
  pricing: PriceBreakdown;
  payment?: OrderPayment | null;
  pickup: PickupInfo;
  packing: PackingChecklist;
  timeline: TimelineEvent[];
  steps: OrderStep[];
  moneyChip?: MoneyChip | null;
  ledgerState?: LedgerState | null;
  expectedDeliveryAt?: ISODate | null;
  deliveredAt?: ISODate | null;
  damageWindowEndsAt?: ISODate | null;
  holdUntil?: ISODate | null;
  completedAt?: ISODate | null;
  cancelledAt?: ISODate | null;
  cancelReason?: string | null;
  claim?: ClaimRef | null;
  tickets: TicketRef[];
  certificateId?: string | null;
  invoiceNumber?: string | null;
  createdAt: ISODate;
}

export interface ConsumerOrderPricing {
  artworkPrice: Rupees;
  gstIncluded: Rupees;
  shippingMode: ShippingMode;
  shippingFee: Rupees;
  total: Rupees;
}

export interface ConsumerOrder {
  id: string;
  code: string;
  status: OrderStatus;
  statusLabel: string;
  artwork: OrderArtwork;
  artistId: string;
  artistName: string;
  artistPlace?: string | null;
  pricing: ConsumerOrderPricing;
  payment?: OrderPayment | null;
  shippingAddress: ShippingAddress;
  steps: OrderStep[];
  moneyChip?: MoneyChip | null;
  expectedDeliveryAt?: ISODate | null;
  deliveredAt?: ISODate | null;
  damageWindowEndsAt?: ISODate | null;
  canReportDamage: boolean;
  canReview: boolean;
  reviewed: boolean;
  claim?: ClaimRef | null;
  tickets: TicketRef[];
  certificateId?: string | null;
  invoiceNumber?: string | null;
  createdAt: ISODate;
}

export interface ArtistOrderPricing {
  price: Rupees;
  commissionPercent: number;
  commission: Rupees;
  artistNet: Rupees;
  shippingMode: ShippingMode;
  shippingFee: Rupees;
}

/** Artist view: buyer first name + city only. */
export interface ArtistOrder {
  id: string;
  code: string;
  status: OrderStatus;
  statusLabel: string;
  artwork: OrderArtwork;
  buyerFirstName: string;
  buyerCity: string;
  pricing: ArtistOrderPricing;
  pickup: PickupInfo;
  packing: PackingChecklist;
  canMarkReady: boolean;
  steps: OrderStep[];
  moneyChip?: MoneyChip | null;
  ledgerState?: LedgerState | null;
  holdUntil?: ISODate | null;
  expectedDeliveryAt?: ISODate | null;
  deliveredAt?: ISODate | null;
  createdAt: ISODate;
}

export interface ArtistOrderList {
  items: ArtistOrder[];
  counts: { pickup: number; in_transit: number; completed: number; other: number };
}

export interface OrderStatusUpdate {
  status: OrderStatus;
  note?: string;
  at?: ISODate;
  expectedDeliveryAt?: ISODate;
}

export interface PickupSchedule {
  windowStart: ISODate;
  windowEnd: ISODate;
  partner?: string;
  trackingId?: string;
}

export interface OrderCancel {
  reason: string;
  refund?: boolean;
}

export interface CheckoutQuoteInput {
  artworkIds: string[];
}

export interface QuoteLine {
  artworkId: string;
  title: string;
  artistName: string;
  imageUrl?: string | null;
  pricing: BuyerPricing;
  available: boolean;
  unavailableReason?: 'sold' | 'not_live' | 'reserved' | string | null;
}

export interface Quote {
  lines: QuoteLine[];
  artworkTotal: Rupees;
  gstIncluded: Rupees;
  shippingTotal: Rupees;
  total: Rupees;
}

export interface CheckoutInput {
  artworkIds: string[];
  addressId?: string;
  address?: AddressInput;
  paymentMethod?: PaymentMethod;
}

export interface CheckoutSession {
  paymentId: string;
  provider: 'razorpay' | 'mock';
  razorpayKeyId?: string | null;
  razorpayOrderId: string;
  amount: Rupees;
  amountPaise: number;
  currency: 'INR';
  expiresAt: ISODate;
  quote: Quote;
  prefill: { name?: string | null; contact?: string | null; email?: string | null };
}

export interface PaymentVerifyInput {
  paymentId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface Payment {
  id: string;
  buyerId: string;
  artworkIds: string[];
  orderIds: string[];
  amount: Rupees;
  currency: 'INR';
  provider: 'razorpay' | 'mock';
  providerOrderId?: string | null;
  providerPaymentId?: string | null;
  method?: PaymentMethod | null;
  status: PaymentStatus;
  refundedAmount: Rupees;
  createdAt: ISODate;
  paidAt?: ISODate | null;
}

export interface PaymentResult {
  payment: Payment;
  orders: ConsumerOrder[];
}

export interface InvoiceLine {
  description: string;
  hsn?: string | null;
  quantity: number;
  taxable: Rupees;
  gstPercent: number;
  gst: Rupees;
  amount: Rupees;
}

export interface InvoiceParty {
  name: string;
  address?: string | null;
  gstin?: string | null;
}

export interface Invoice {
  invoiceNumber: string;
  kind: 'purchase' | 'commission';
  issuedAt: ISODate;
  seller: InvoiceParty;
  buyer: InvoiceParty;
  orderCode?: string | null;
  period?: string | null;
  lines: InvoiceLine[];
  taxableTotal: Rupees;
  gstTotal: Rupees;
  total: Rupees;
}

// ---------------------------------------------------------------------------
// Ledger, wallet, payouts
// ---------------------------------------------------------------------------

export type LedgerState = 'on_hold' | 'available' | 'requested' | 'paid' | 'frozen' | 'cancelled';
export type HoldPhase = 'awaiting_delivery' | 'hold_period';
export type PayoutStatus = 'requested' | 'paid' | 'rejected';

export interface LedgerEvent {
  state: LedgerState;
  at: ISODate;
  by?: string | null;
  note?: string | null;
}

export interface LedgerEntry {
  id: string;
  artistId: string;
  artistName?: string | null;
  orderId: string;
  orderCode: string;
  artworkTitle: string;
  gross: Rupees;
  buyerPaid?: Rupees | null;
  /** A9 breakdown: shipping never carries commission. */
  shippingFee: Rupees;
  commissionPercent: number;
  commission: Rupees;
  amount: Rupees;
  state: LedgerState;
  phase?: HoldPhase | null;
  moneyChip: MoneyChip;
  deliveredAt?: ISODate | null;
  holdUntil?: ISODate | null;
  availableAt?: ISODate | null;
  payoutId?: string | null;
  paidAt?: ISODate | null;
  utr?: string | null;
  frozenByClaimId?: string | null;
  history: LedgerEvent[];
  createdAt: ISODate;
}

export interface WalletBuckets {
  upcoming: Rupees;
  onHold: Rupees;
  available: Rupees;
  requested: Rupees;
  paidThisYear: Rupees;
  frozen: Rupees;
}

export interface Wallet {
  buckets: WalletBuckets;
  totalEarned: Rupees;
  remainingPayments: Rupees;
  lifetimePaid: Rupees;
  lifetimeSales: number;
  commissionPercent: number;
  entries: LedgerEntry[];
  defaultPayoutMethod?: PayoutMethod | null;
  canRequestPayout: boolean;
  payoutBlockedReason?: 'nothing_available' | 'payout_already_requested' | 'no_payout_method' | 'below_min_payout' | null;
  minPayoutAmount: Rupees;
  /** Earliest holdUntil among on-hold entries, and how much releases then. */
  nextReleaseAt?: ISODate | null;
  nextReleaseAmount: Rupees;
}

export interface Payout {
  id: string;
  artistId: string;
  artistName?: string | null;
  amount: Rupees;
  entryIds: string[];
  orderCodes: string[];
  method: PayoutMethod;
  status: PayoutStatus;
  utr?: string | null;
  requestedAt: ISODate;
  decidedAt?: ISODate | null;
  decidedBy?: string | null;
  rejectReason?: string | null;
}

export interface PayoutRequestInput {
  payoutMethodId?: string;
}

export interface PayoutApprove {
  utr: string;
}

export interface StatementLine {
  orderCode: string;
  artworkTitle: string;
  date: ISODate;
  price: Rupees;
  commission: Rupees;
  net: Rupees;
}

export interface StatementDownload {
  label: string;
  kind: 'statement' | 'commission_invoice' | 'payout_receipt';
  url: string;
}

export interface Statement {
  month: string;
  lines: StatementLine[];
  salesTotal: Rupees;
  commissionTotal: Rupees;
  netTotal: Rupees;
  paidTotal: Rupees;
  payouts: Payout[];
  downloads: StatementDownload[];
}

export interface EscrowBucket {
  amount: Rupees;
  count: number;
}

export interface EscrowSummary {
  heldInEscrow: Rupees;
  heldBeforeDelivery: EscrowBucket;
  onHold: EscrowBucket;
  frozen: EscrowBucket;
  available: EscrowBucket;
  requested: EscrowBucket;
  paidThisMonth: EscrowBucket;
  asOf: ISODate;
}

// ---------------------------------------------------------------------------
// Support and damage claims
// ---------------------------------------------------------------------------

export type TicketCategory =
  | 'damage'
  | 'pickup_delay'
  | 'payout'
  | 'address_change'
  | 'certificate'
  | 'order'
  | 'find_request'
  | 'artist_question'
  | 'other';
export type TicketPriority = 'low' | 'normal' | 'urgent';
export type TicketStatus = 'open' | 'replied' | 'resolved' | 'closed';
export type RequesterType = 'consumer' | 'artist' | 'guest';
export type ClaimStatus = 'open' | 'approved' | 'rejected';

export interface TicketMessage {
  id: string;
  authorType: 'requester' | 'support' | 'system';
  authorName: string;
  body: string;
  attachments: string[];
  internal: boolean;
  at: ISODate;
}

export interface SupportTicket {
  id: string;
  code: string;
  requesterType: RequesterType;
  requesterId?: string | null;
  requesterName: string;
  requesterCity?: string | null;
  contactEmail?: string | null;
  category: TicketCategory;
  subject: string;
  orderId?: string | null;
  orderCode?: string | null;
  priority: TicketPriority;
  status: TicketStatus;
  assignedToId?: string | null;
  assignedToName?: string | null;
  claimId?: string | null;
  messages: TicketMessage[];
  lastMessageAt?: ISODate | null;
  createdAt: ISODate;
  updatedAt?: ISODate | null;
}

export interface TicketCreate {
  category: TicketCategory;
  orderId?: string;
  subject?: string;
  message: string;
  attachments?: string[];
}

export interface TicketMessageInput {
  body: string;
  attachments?: string[];
}

export interface AdminTicketMessageInput extends TicketMessageInput {
  internal?: boolean;
}

export interface TicketUpdate {
  status?: TicketStatus;
  priority?: TicketPriority;
  assignedToId?: string;
}

export interface GuestContactInput {
  name: string;
  email: string;
  phone?: string;
  category?: TicketCategory;
  orderCode?: string;
  message: string;
}

export interface TicketList {
  items: SupportTicket[];
  total: number;
  counts: { open: number; urgent: number; damage: number; pickup_delay: number; payout: number };
}

export interface DamageClaimInput {
  description: string;
  photoUrls: string[];
}

export interface ClaimRefund {
  amount: Rupees;
  status: 'pending' | 'processed' | 'failed';
  processedAt?: ISODate | null;
}

export interface DamageClaim {
  id: string;
  orderId: string;
  orderCode: string;
  ticketId: string;
  ticketCode: string;
  buyerId: string;
  buyerName: string;
  artistId: string;
  artistName: string;
  artworkTitle: string;
  description: string;
  photoUrls: string[];
  status: ClaimStatus;
  frozenAmount: Rupees;
  openedAt: ISODate;
  hoursAfterDelivery?: number | null;
  decidedAt?: ISODate | null;
  decidedBy?: string | null;
  decisionNote?: string | null;
  refund?: ClaimRefund | null;
}

export interface ClaimDecision {
  decision: 'approve' | 'reject';
  note: string;
}

// ---------------------------------------------------------------------------
// Reviews, wishlist, follows, story
// ---------------------------------------------------------------------------

export type ReviewStatus = 'visible' | 'hidden';

export interface Review {
  id: string;
  orderId?: string | null;
  artworkId: string;
  artworkTitle: string;
  artworkImageUrl?: string | null;
  artistId: string;
  artistName: string;
  buyerFirstName: string;
  buyerCity: string;
  rating: number;
  comment?: string | null;
  homePhotoUrl?: string | null;
  thankYouNote?: string | null;
  artistThanks?: string | null;
  verifiedPurchase: boolean;
  status: ReviewStatus;
  createdAt: ISODate;
}

export interface ReviewInput {
  orderId: string;
  rating: number;
  comment?: string;
  homePhotoUrl?: string;
  thankYouNote?: string;
}

export interface ThanksInput {
  message: string;
}

export interface ReviewSummary {
  average: number;
  count: number;
  distribution: Record<'5' | '4' | '3' | '2' | '1', number>;
}

export interface ReviewList {
  summary: ReviewSummary;
  items: Review[];
}

export interface ArtistReviewsView extends ReviewList {
  thankYouNotes: Review[];
}

export interface ReviewModeration {
  status: ReviewStatus;
}

export interface WishlistItem {
  artwork: ArtworkCard;
  savedAt: ISODate;
  priceAtSave?: Rupees | null;
  priceDropped: boolean;
}

export interface WishlistView {
  items: WishlistItem[];
  priceDrops: number;
}

export interface FollowItem {
  artist: ArtistCard;
  followedAt: ISODate;
}

export type StoryChapterKey = 'roots' | 'guru' | 'process' | 'signature';

export interface StoryChapter {
  key: StoryChapterKey;
  order: number;
  title: string;
  prompt: string;
  body?: string | null;
  guruName?: string | null;
  artworkId?: string | null;
  photos: string[];
  status: 'empty' | 'draft' | 'published';
  updatedAt?: ISODate | null;
}

export interface Story {
  chapters: StoryChapter[];
  chaptersDone: number;
  progressPercent: number;
}

export interface StoryChapterInput {
  title?: string;
  body: string;
  guruName?: string;
  artworkId?: string;
  photos?: string[];
  publish?: boolean;
}

// ---------------------------------------------------------------------------
// Waitlist and content
// ---------------------------------------------------------------------------

export type WaitlistType = 'artist' | 'buyer';
export type WaitlistStatus = 'new' | 'contacted' | 'verified';
export type BannerPlacement = 'website_hero' | 'app_home' | 'today_story';
export type BannerStatus = 'draft' | 'live' | 'ended';
export type FaqAudience = 'buyer' | 'artist' | 'all';

export interface WaitlistInput {
  type: WaitlistType;
  name: string;
  email: string;
  phone?: string;
  state?: string;
  artForm?: string;
  source?: string;
}

export interface WaitlistJoined {
  ok: boolean;
  alreadyJoined: boolean;
}

export interface WaitlistStats {
  total: number;
  artists: number;
  buyers: number;
  weekGrowthPercent?: number | null;
}

export interface WaitlistEntry {
  id: string;
  type: WaitlistType;
  /** Masked unless revealed. */
  name: string;
  email: string;
  phone?: string | null;
  state?: string | null;
  artForm?: string | null;
  source?: string | null;
  status: WaitlistStatus;
  createdAt: ISODate;
}

export interface WaitlistPage extends Page<WaitlistEntry> {
  counts: { all: number; artists: number; buyers: number };
}

export interface WaitlistStatusUpdate {
  status: WaitlistStatus;
}

export interface WaitlistBulkUpdate {
  ids: string[];
  status: WaitlistStatus;
}

export interface RevealInput {
  reason: string;
}

export interface RevealedContact {
  email?: string | null;
  phone?: string | null;
  address?: string | null;
}

export interface Banner {
  id: string;
  placement: BannerPlacement;
  title: string;
  headline: string;
  subtitle?: string | null;
  buttonText?: string | null;
  buttonUrl?: string | null;
  imageUrl?: string | null;
  artistId?: string | null;
  status: BannerStatus;
  startsAt?: ISODate | null;
  endsAt?: ISODate | null;
  publishedBy?: string | null;
  publishedAt?: ISODate | null;
  updatedAt?: ISODate | null;
}

export interface BannerInput {
  placement: BannerPlacement;
  title: string;
  headline: string;
  subtitle?: string;
  buttonText?: string;
  buttonUrl?: string;
  imageUrl?: string;
  artistId?: string;
  startsAt?: ISODate;
  endsAt?: ISODate;
}

export type BannerUpdate = Partial<Omit<BannerInput, 'placement'>>;

export interface Faq {
  id: string;
  question: string;
  answer: string;
  category: string;
  audience: FaqAudience;
  order: number;
  visible: boolean;
}

export type FaqInput = Omit<Faq, 'id' | 'audience' | 'order' | 'visible'> &
  Partial<Pick<Faq, 'audience' | 'order' | 'visible'>>;
export type FaqUpdate = Partial<Omit<Faq, 'id'>>;

export interface PublicStats {
  liveArtworks: number;
  verifiedArtists: number;
  artForms: number;
  waitlist: WaitlistStats;
}

// ---------------------------------------------------------------------------
// Composite screen views
// ---------------------------------------------------------------------------

export interface TodayStory {
  artist: ArtistCard;
  headline: string;
  readMinutes: number;
  imageUrl?: string | null;
}

export interface HomeFeed {
  todayStory?: TodayStory | null;
  banners: Banner[];
  artForms: Category[];
  newlyVerifiedArtists: ArtistCard[];
  featured: ArtworkCard[];
  sponsored: ArtworkCard[];
  sponsoredArtists: ArtistCard[];
  newArrivals: ArtworkCard[];
  liveArtworkCount: number;
}

export interface ArtistPublicProfile {
  artist: ArtistPassport;
  chapters: StoryChapter[];
  works: ArtworkCard[];
  reviewSummary: ReviewSummary;
  reviews: Review[];
  following: boolean;
}

export interface CertificateView {
  certificateId: string;
  status: 'valid' | 'pending_delivery';
  artworkTitle: string;
  artworkCode: string;
  imageUrl?: string | null;
  signaturePhotoUrl?: string | null;
  artistName: string;
  artistSlug?: string | null;
  artForm?: string | null;
  widthIn?: number | null;
  heightIn?: number | null;
  issuedAt?: ISODate | null;
}

export interface OrderLookup {
  code: string;
  artworkTitle: string;
  status: OrderStatus;
  statusLabel: string;
  moneyChip?: MoneyChip | null;
  amount: Rupees;
  placedAt: ISODate;
  expectedDeliveryAt?: ISODate | null;
  deliveredAt?: ISODate | null;
  message: string;
}

export interface ShelfCertificate {
  certificateId: string;
  orderId: string;
  orderCode: string;
  artwork: ArtworkCard;
  status: 'valid' | 'pending_delivery';
  moneyChip?: MoneyChip | null;
  expectedDeliveryAt?: ISODate | null;
}

export interface ShelfStory {
  artistId: string;
  artistName: string;
  chapter: StoryChapter;
  isNew: boolean;
}

export interface ShelfView {
  certificates: ShelfCertificate[];
  stories: ShelfStory[];
  homePhotos: Review[];
  myWall: Review[];
  artistsSupported: number;
  isKalaPatron: boolean;
}

export interface ArtistDashboard {
  greetingName: string;
  tiles: { verified: boolean; listings: number; rating: number; reviewCount: number };
  verification: Verification;
  todayTask?: ArtistOrder | null;
  wallet: WalletBuckets;
  totalEarned: Rupees;
  remainingPayments: Rupees;
  storyProgressPercent: number;
  nextStoryChapter?: string | null;
  recentOrders: ArtistOrder[];
  artworks: Artwork[];
}

export interface UploadResult {
  url: string;
  key: string;
  filename: string;
  contentType: string;
  size: number;
  width?: number | null;
  height?: number | null;
}

export type UploadKind =
  | 'artwork'
  | 'avatar'
  | 'document'
  | 'claim'
  | 'support'
  | 'review'
  | 'packing'
  | 'story'
  | 'content';

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export type AdminRole = 'super' | 'support' | 'sales' | 'marketing' | 'operations';
export type AdminStatus = 'active' | 'disabled';

export type Permission =
  | 'dashboard.view'
  | 'analytics.view'
  | 'waitlist.view'
  | 'waitlist.manage'
  | 'waitlist.export'
  | 'contacts.reveal'
  | 'artists.view'
  | 'artists.verify'
  | 'artists.manage'
  | 'artworks.view'
  | 'artworks.review'
  | 'artworks.edit'
  | 'artworks.feature'
  | 'orders.view'
  | 'orders.manage'
  | 'escrow.view'
  | 'escrow.freeze'
  | 'payouts.approve'
  | 'claims.decide'
  | 'support.manage'
  | 'buyers.view'
  | 'reviews.moderate'
  | 'categories.manage'
  | 'content.manage'
  | 'settings.view'
  | 'settings.manage'
  | 'admins.manage'
  | 'audit.view';

export interface Admin {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  status: AdminStatus;
  lastLoginAt?: ISODate | null;
  createdAt?: ISODate | null;
}

export interface AdminMe extends Admin {
  permissions: Permission[];
}

export interface AdminAuthResponse extends TokenPair {
  admin: AdminMe;
}

export interface AdminCreate {
  name: string;
  email: string;
  role: AdminRole;
  password: string;
}

export interface AdminUpdate {
  name?: string;
  role?: AdminRole;
  status?: AdminStatus;
}

export interface AdminPasswordChange {
  currentPassword: string;
  newPassword: string;
}

export interface AdminPasswordReset {
  newPassword: string;
}

export interface RolesMatrix {
  roles: { role: AdminRole; permissions: Permission[] }[];
  allPermissions: Permission[];
}

export interface AuditEntry {
  id: string;
  at: ISODate;
  actorType: 'admin' | 'consumer' | 'artist' | 'system';
  actorId?: string | null;
  actorName: string;
  actorRole?: string | null;
  action: string;
  area: string;
  entityType?: string | null;
  entityId?: string | null;
  summary: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  ip?: string | null;
}

export interface Kpi {
  key: string;
  label: string;
  value: number;
  display: string;
  hint?: string | null;
}

export interface AttentionItem {
  kind: 'claim' | 'payouts' | 'verification' | 'pickup' | 'artwork_review' | 'ticket';
  severity: 'urgent' | 'normal';
  title: string;
  detail: string;
  actionLabel: string;
  link: string;
}

export interface SeriesPoint {
  label: string;
  value: number;
  secondary?: number | null;
}

export interface AdminDashboard {
  kpis: Kpi[];
  attention: AttentionItem[];
  pipeline: Partial<Record<OrderStatus, number>>;
  waitlistWeekly: SeriesPoint[];
  salesDaily: SeriesPoint[];
  waitlistSources: SeriesPoint[];
  navCounts: Record<string, number>;
}

export interface VerificationQueueItem {
  artistId: string;
  name: string;
  initials: string;
  avatarUrl?: string | null;
  artForm?: string | null;
  place?: string | null;
  checksDone: number;
  waitingDays: number;
  status: string;
}

export interface VerificationDesk {
  artist: ArtistPassport;
  phoneMasked: string;
  drafts: number;
  liveWorks: number;
  verification: Verification;
  checks: VerificationCheck[];
  canApprove: boolean;
}

export interface AdminArtistRow {
  id: string;
  name: string;
  slug?: string | null;
  artForm?: string | null;
  place?: string | null;
  phoneMasked: string;
  verificationStatus: string;
  checksDone: number;
  stats: Record<string, number>;
  featured: boolean;
  sponsored: boolean;
  status: string;
  createdAt?: ISODate | null;
}

export interface AdminArtistUpdate {
  featured?: boolean;
  sponsored?: boolean;
  sponsoredUntil?: ISODate | null;
  status?: 'active' | 'suspended';
}

export interface AdminBuyerRow {
  id: string;
  name: string;
  city?: string | null;
  emailMasked?: string | null;
  phoneMasked: string;
  orders: number;
  spend: Rupees;
  isKalaPatron: boolean;
  hasOpenClaim: boolean;
  status: string;
}

export interface AdminBuyerDetail extends AdminBuyerRow {
  defaultAddress?: string | null;
  recentOrders: ConsumerOrder[];
  openTickets: Record<string, unknown>[];
  certificates: string[];
}

export interface AdminOrderDetail {
  order: Order;
  ledger?: LedgerEntry | null;
  claim?: DamageClaim | null;
  audit: AuditEntry[];
}

export interface SalesReport {
  fromDate: ISODate;
  toDate: ISODate;
  orders: number;
  gross: Rupees;
  commission: Rupees;
  gstCollected: Rupees;
  shippingCollected: Rupees;
  averageOrder: Rupees;
  daily: SeriesPoint[];
  byArtForm: SeriesPoint[];
}
