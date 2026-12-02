/**
 * Sample data from design-concepts/v2/DATA.md, shaped like shared/src/types/api.ts.
 * "Today" is Fri 16 Oct 2026. Images use `mock:<key>` strings; render them
 * through toImageSource().
 *
 * Pricing note: DATA.md amounts are the artist's prices. Following decision 4
 * in docs/BUILD_PLAN.md, buyers see price + 5% GST (₹15,000 -> ₹15,750).
 * Commission (10%) and artist net are on the artist's price only, so every
 * artist-side figure (net ₹13,500, wallet buckets, payouts) matches DATA.md.
 */
import type {
  Address,
  ArtistArtworkList,
  ArtistCard,
  ArtistDashboard,
  ArtistOrder,
  ArtistOrderList,
  ArtistPassport,
  ArtistPublicProfile,
  ArtistReviewsView,
  ArtistSettings,
  Artwork,
  ArtworkCard,
  ArtworkDetail,
  BuyerPricing,
  Category,
  CategoryList,
  ConsumerOrder,
  HomeFeed,
  LedgerEntry,
  Me,
  MoneyChip,
  OrderArtwork,
  OrderStatus,
  OrderStep,
  PackingChecklist,
  Payout,
  PayoutMethod,
  PriceBreakdown,
  Review,
  ReviewSummary,
  ShelfView,
  ShippingAddress,
  ShippingMode,
  Statement,
  Story,
  StoryChapter,
  SupportTicket,
  Verification,
  VerificationCheck,
  Wallet,
  WalletBuckets,
  WishlistView,
} from '../api/types';
import { ORDER_STATUS_LABELS } from '../api/types';

export const TODAY = '2026-10-16T09:41:00+05:30';

export const SETTINGS: ArtistSettings = {
  gstPercent: 5,
  payoutHoldDays: 7,
  damageWindowHours: 48,
  shippingSmall: 450,
  shippingLarge: 600,
  smallMaxInches: 24,
  supportEmail: 'support@kalasetuco.com',
  supportPhone: null,
  otpMode: 'test',
  paymentsMode: 'mock',
  commissionPercent: 10,
  minPayoutAmount: 0,
};

/* ---------------- money helpers (same rules as backend money.py) ---------------- */

export const gstOf = (price: number) => Math.round((price * SETTINGS.gstPercent) / 100);
export const commissionOf = (price: number) => Math.round((price * SETTINGS.commissionPercent) / 100);

export const buyerPricing = (price: number, mode: ShippingMode, fee: number, previous?: number): BuyerPricing => {
  const gst = gstOf(price);
  const shippingFee = mode === 'included' ? 0 : fee;
  return {
    buyerPrice: price + gst,
    gstIncluded: gst,
    shippingMode: mode,
    shippingFee,
    total: price + gst + shippingFee,
    previousBuyerPrice: previous ? previous + gstOf(previous) : null,
  };
};

export const priceBreakdown = (price: number, mode: ShippingMode, widthIn: number, heightIn: number): PriceBreakdown => {
  const sizeClass = Math.max(widthIn, heightIn) <= SETTINGS.smallMaxInches ? 'small' : 'large';
  const fee = mode === 'included' ? 0 : sizeClass === 'small' ? SETTINGS.shippingSmall : SETTINGS.shippingLarge;
  const gst = gstOf(price);
  const commission = commissionOf(price);
  return {
    price,
    gstPercent: SETTINGS.gstPercent,
    gst,
    buyerPrice: price + gst,
    shippingMode: mode,
    sizeClass,
    shippingFee: fee,
    total: price + gst + fee,
    commissionPercent: SETTINGS.commissionPercent,
    commission,
    artistNet: price - commission,
  };
};

/* ---------------- categories ---------------- */

const artForm = (id: string, name: string, region: string, order: number, workCount: number): Category => ({
  id,
  kind: 'art_form',
  name,
  slug: id,
  region,
  order,
  visible: true,
  workCount,
});
const style = (id: string, name: string, order: number): Category => ({
  id,
  kind: 'style',
  name,
  slug: id,
  order,
  visible: true,
  workCount: 0,
});

export const CATEGORIES: CategoryList = {
  artForms: [
    artForm('madhubani', 'Madhubani', 'Bihar', 1, 31),
    artForm('warli', 'Warli', 'Maharashtra', 2, 22),
    artForm('tanjore', 'Tanjore', 'Tamil Nadu', 3, 17),
    artForm('patachitra', 'Patachitra', 'West Bengal and Odisha', 4, 24),
    artForm('gond', 'Gond', 'Madhya Pradesh', 5, 14),
    artForm('kalamkari', 'Kalamkari', 'Andhra Pradesh', 6, 9),
    artForm('pichwai', 'Pichwai', 'Rajasthan', 7, 6),
    artForm('miniature', 'Miniature', 'Rajasthan', 8, 5),
  ],
  styles: [
    style('traditional', 'Traditional', 1),
    style('contemporary', 'Contemporary', 2),
    style('abstract', 'Abstract', 3),
    style('portraits', 'Portraits', 4),
    style('mural-embroidery', 'Mural / Embroidery', 5),
    style('nature', 'Nature and animals', 6),
    style('devotional', 'Devotional', 7),
    style('folk-scenes', 'Folk scenes', 8),
  ],
  mediums: [
    { value: 'acrylic', label: 'Acrylic' },
    { value: 'oils', label: 'Oils' },
    { value: 'watercolour', label: 'Watercolour' },
    { value: 'charcoal', label: 'Charcoal' },
    { value: 'natural_pigments', label: 'Natural pigments' },
    { value: 'other', label: 'Other' },
  ],
};

/* ---------------- artists ---------------- */

const stats = (works: number, sold: number, rating: number, reviewCount: number) => ({
  works,
  liveWorks: works - sold,
  sold,
  rating,
  reviewCount,
});

export const ARTISTS: ArtistPassport[] = [
  {
    id: 'rajesh-kumar-jha',
    slug: 'rajesh-kumar-jha',
    name: 'Rajesh Kumar Jha',
    avatarUrl: 'mock:artist-rajesh',
    artForm: 'Madhubani',
    artFormStyle: 'Bharni style',
    village: 'Ranti village',
    district: 'Madhubani',
    state: 'Bihar',
    practisingSince: 1998,
    yearsPractising: 28,
    verified: true,
    stats: stats(18, 14, 4.8, 36),
    featured: true,
    sponsored: false,
    lineage: 'Dulari Devi tradition',
    guruName: 'Kamala Devi',
    languages: ['Maithili', 'Hindi'],
    bio: 'I paint what my mother taught me, so it is never forgotten.',
    quote: 'The tree is my family. Each leaf is somebody I remember.',
    coverUrl: 'mock:tree-of-life',
    awards: ['National Handicraft Award 2018', 'Bihar State Award 2014'],
    verifiedAt: '2026-08-09T12:00:00+05:30',
  },
  {
    id: 'sunita-mashe',
    slug: 'sunita-mashe',
    name: 'Sunita Mashe',
    avatarUrl: 'mock:artist-sunita',
    artForm: 'Warli',
    artFormStyle: null,
    village: 'Ganjad village',
    district: 'Dahanu, Palghar',
    state: 'Maharashtra',
    practisingSince: 2004,
    yearsPractising: 22,
    verified: true,
    stats: stats(11, 9, 4.9, 21),
    featured: false,
    sponsored: false,
    lineage: null,
    guruName: null,
    languages: ['Marathi', 'Hindi'],
    bio: 'Sunita paints harvest dances in rice-paste white on geru-red cloth.',
    quote: null,
    coverUrl: 'mock:harvest-dance',
    awards: ['Tribal Art Innovation Award'],
    verifiedAt: '2026-10-02T12:00:00+05:30',
  },
  {
    id: 'priya-lakshmi',
    slug: 'priya-lakshmi',
    name: 'Priya Lakshmi',
    avatarUrl: 'mock:artist-priya',
    artForm: 'Tanjore',
    artFormStyle: null,
    village: 'Thanjavur',
    district: 'Thanjavur',
    state: 'Tamil Nadu',
    practisingSince: 2008,
    yearsPractising: 18,
    verified: true,
    stats: stats(9, 6, 4.7, 15),
    featured: false,
    sponsored: true,
    lineage: null,
    guruName: null,
    languages: ['Tamil', 'English'],
    bio: 'Priya works in 22-carat gold foil, gesso and stones on teak board.',
    quote: null,
    coverUrl: 'mock:gopala-in-gold',
    awards: ['South Indian Art Excellence 2021'],
    verifiedAt: '2026-09-28T12:00:00+05:30',
  },
  {
    id: 'amit-chitrakar',
    slug: 'amit-chitrakar',
    name: 'Amit Chitrakar',
    avatarUrl: 'mock:artist-amit',
    artForm: 'Patachitra',
    artFormStyle: 'Bengal scroll painting',
    village: 'Naya village',
    district: 'Pingla, Paschim Medinipur',
    state: 'West Bengal',
    practisingSince: 1990,
    yearsPractising: 36,
    verified: true,
    stats: stats(24, 19, 4.9, 40),
    featured: true,
    sponsored: false,
    lineage: null,
    guruName: null,
    languages: ['Bengali', 'Hindi'],
    bio: 'Amit paints and sings Bengal Patachitra scrolls, as his family has for generations.',
    quote: null,
    coverUrl: 'mock:raas-leela',
    awards: ['Master Craftsman 2010'],
    verifiedAt: '2026-09-20T12:00:00+05:30',
  },
];

/** Lakshmi Devi: pending verification (3 of 5), no photo (initials "LD"). */
export const LAKSHMI_DEVI: ArtistCard = {
  id: 'lakshmi-devi',
  slug: 'lakshmi-devi',
  name: 'Lakshmi Devi',
  avatarUrl: null,
  artForm: 'Gond',
  village: 'Patangarh',
  state: 'Madhya Pradesh',
  practisingSince: 2011,
  verified: false,
  stats: { works: 4, liveWorks: 0, sold: 0, rating: 0, reviewCount: 0 },
  featured: false,
  sponsored: false,
};

const toCard = (a: ArtistPassport): ArtistCard => ({
  id: a.id,
  slug: a.slug,
  name: a.name,
  avatarUrl: a.avatarUrl,
  artForm: a.artForm,
  artFormStyle: a.artFormStyle,
  village: a.village,
  state: a.state,
  practisingSince: a.practisingSince,
  verified: a.verified,
  stats: a.stats,
  featured: a.featured,
  sponsored: a.sponsored,
});

export const ARTIST_CARDS: ArtistCard[] = ARTISTS.map(toCard);
export const artistById = (id: string) => ARTISTS.find((a) => a.id === id || a.slug === id);

/* ---------------- artworks ---------------- */

interface Seed {
  id: string;
  code: string;
  title: string;
  artistId: string;
  artForm: string;
  materials: string;
  medium: ArtworkDetail['medium'];
  w: number;
  h: number;
  price: number;
  previous?: number;
  mode: ShippingMode;
  fee: number;
  image: string;
  place: string;
  rating: number;
  tagline: string;
  featured?: boolean;
  sponsored?: boolean;
  certificateId?: string;
}

const SEEDS: Seed[] = [
  {
    id: 'tree-of-life', code: 'KS-A101', title: 'Tree of Life', artistId: 'rajesh-kumar-jha', artForm: 'Madhubani',
    materials: 'Natural pigments on handmade paper', medium: 'natural_pigments', w: 22, h: 30, price: 15000,
    mode: 'included', fee: 0, image: 'mock:tree-of-life', place: 'Ranti, Bihar', rating: 4.8,
    tagline: 'Painted over 3 weeks in Ranti', featured: true, certificateId: 'KS-AC-2026-04417',
  },
  {
    id: 'peacock-tree', code: 'KS-A102', title: 'Peacock Tree', artistId: 'rajesh-kumar-jha', artForm: 'Madhubani',
    materials: 'Natural pigments on handmade paper', medium: 'natural_pigments', w: 18, h: 24, price: 9800,
    previous: 10500, mode: 'included', fee: 0, image: 'mock:peacock-tree', place: 'Ranti, Bihar', rating: 4.8,
    tagline: 'Two peacocks guard the tree', featured: true,
  },
  {
    id: 'harvest-dance', code: 'KS-A103', title: 'Harvest Dance', artistId: 'sunita-mashe', artForm: 'Warli',
    materials: 'Rice-paste white on geru-red cloth', medium: 'other', w: 24, h: 36, price: 12500,
    mode: 'included', fee: 0, image: 'mock:harvest-dance', place: 'Dahanu, Maharashtra', rating: 4.9,
    tagline: 'The tarpa dance after harvest',
  },
  {
    id: 'gopala-in-gold', code: 'KS-A104', title: 'Gopala in Gold', artistId: 'priya-lakshmi', artForm: 'Tanjore',
    materials: '22-carat gold foil, gesso and stones on teak board, framed', medium: 'other', w: 18, h: 24, price: 24000,
    mode: 'at_checkout', fee: 600, image: 'mock:gopala-in-gold', place: 'Thanjavur, Tamil Nadu', rating: 4.7,
    tagline: 'Gold that catches the evening light', sponsored: true,
  },
  {
    id: 'raas-leela', code: 'KS-A105', title: 'Raas Leela', artistId: 'amit-chitrakar', artForm: 'Patachitra',
    materials: 'Natural pigments on cloth-backed paper', medium: 'natural_pigments', w: 30, h: 22, price: 18500,
    mode: 'at_checkout', fee: 450, image: 'mock:raas-leela', place: 'Pingla, West Bengal', rating: 4.9,
    tagline: 'A scroll that is also a song',
  },
];

/** DATA.md: 128 live artworks on the platform; the 5 above have full records. */
export const TOTAL_LIVE_ARTWORKS = 128;

const cardFromSeed = (s: Seed): ArtworkCard => {
  const a = artistById(s.artistId)!;
  return {
    id: s.id,
    code: s.code,
    slug: s.id,
    title: s.title,
    tagline: s.tagline,
    artistId: a.id,
    artistSlug: a.slug,
    artistName: a.name,
    artistPlace: s.place,
    artistVerified: true,
    artForm: s.artForm,
    widthIn: s.w,
    heightIn: s.h,
    imageUrl: s.image,
    pricing: buyerPricing(s.price, s.mode, s.fee, s.previous),
    priceDropped: !!s.previous,
    status: 'live',
    hasMakingOf: s.id === 'tree-of-life',
    featured: !!s.featured,
    sponsored: !!s.sponsored,
    rating: s.rating,
    saved: false,
  };
};

export const ARTWORK_CARDS: ArtworkCard[] = SEEDS.map(cardFromSeed);
export const cardById = (id: string) => ARTWORK_CARDS.find((c) => c.id === id || c.code === id);

export const artworkDetail = (idOrSlug: string): ArtworkDetail | undefined => {
  const s = SEEDS.find((x) => x.id === idOrSlug || x.code === idOrSlug);
  if (!s) return undefined;
  const card = cardFromSeed(s);
  const artist = artistById(s.artistId)!;
  const makingOf =
    s.id === 'tree-of-life'
      ? [
          { day: 1, label: 'Day 1 · Sketch', photoUrl: s.image },
          { day: 9, label: 'Day 9 · Colour', photoUrl: s.image },
          { day: 16, label: 'Day 16 · Lines', photoUrl: s.image },
          { day: 21, label: 'Day 21 · Done', photoUrl: s.image },
        ]
      : [];
  return {
    ...card,
    description:
      s.id === 'tree-of-life'
        ? 'A Bharni-style Madhubani Tree of Life, filled with natural pigments on handmade paper. Every leaf stands for someone Rajesh remembers.'
        : `${s.title} by ${artist.name}. ${s.materials}.`,
    medium: s.medium,
    materials: s.materials,
    artFormStyle: artist.artFormStyle,
    styleCategory: 'Traditional',
    photos: [
      { url: s.image, role: 'front' },
      { url: s.image, role: 'detail' },
      { url: s.image, role: 'signature' },
    ],
    makingOf,
    quote: s.id === 'tree-of-life' ? artist.quote : null,
    certificateId: s.certificateId ?? null,
    trustChecks: [
      { label: 'Artist identity checked', done: true },
      { label: 'Piece inspected by KalaSetu', done: true },
      { label: makingOf.length ? 'Making photos matched, 4 of 4' : 'Photos matched to the piece', done: true },
    ],
    damageWindowHours: SETTINGS.damageWindowHours,
    artist,
    moreByArtist: ARTWORK_CARDS.filter((c) => c.artistId === s.artistId && c.id !== s.id),
  };
};

/* ---------------- consumer: Meera Nair ---------------- */

export const MEERA_ADDRESS: Address = {
  id: 'addr-meera-home',
  label: 'Home',
  fullName: 'Meera Nair',
  phone: '+919876543210',
  line1: '14, 3rd Cross',
  line2: null,
  area: 'Indiranagar',
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560038',
  isDefault: true,
};

export const MEERA_SHIPPING: ShippingAddress = {
  fullName: MEERA_ADDRESS.fullName,
  phone: MEERA_ADDRESS.phone,
  line1: MEERA_ADDRESS.line1,
  area: MEERA_ADDRESS.area,
  city: MEERA_ADDRESS.city,
  state: MEERA_ADDRESS.state,
  pincode: MEERA_ADDRESS.pincode,
};

export const CONSUMER_ME: Me = {
  id: 'user-meera',
  role: 'consumer',
  phone: '+919876543210',
  name: 'Meera Nair',
  email: null,
  avatarUrl: 'mock:avatar-female',
  city: 'Bengaluru',
  state: 'Karnataka',
  appLanguage: 'en',
  status: 'active',
  profileComplete: true,
  hasPassword: false,
  addresses: [MEERA_ADDRESS],
  artistProfile: null,
  createdAt: '2026-09-02T10:00:00+05:30',
};

export const HOME_FEED: HomeFeed = {
  todayStory: {
    artist: ARTISTS[0],
    headline: 'Rajesh paints the tree his mother drew',
    readMinutes: 4,
    imageUrl: 'mock:artist-rajesh',
  },
  banners: [],
  artForms: CATEGORIES.artForms.slice(0, 5),
  newlyVerifiedArtists: [ARTIST_CARDS[1], ARTIST_CARDS[2], ARTIST_CARDS[3], ARTIST_CARDS[0]],
  featured: ARTWORK_CARDS.filter((c) => c.featured),
  sponsored: ARTWORK_CARDS.filter((c) => c.sponsored),
  sponsoredArtists: ARTIST_CARDS.filter((a) => a.sponsored),
  newArrivals: ARTWORK_CARDS.filter((c) => ['harvest-dance', 'raas-leela', 'gopala-in-gold'].includes(c.id)),
  liveArtworkCount: TOTAL_LIVE_ARTWORKS,
};

export const orderArtwork = (id: string, title?: string, image?: string): OrderArtwork => {
  const c = cardById(id);
  return {
    id,
    code: c?.code ?? id.toUpperCase(),
    slug: id,
    title: title ?? c?.title ?? id,
    imageUrl: image ?? c?.imageUrl ?? null,
    widthIn: c?.widthIn ?? null,
    heightIn: c?.heightIn ?? null,
    artForm: c?.artForm ?? 'Madhubani',
  };
};

const step = (
  status: OrderStatus,
  label: string,
  at: string | null,
  note: string,
  state: 'done' | 'now' | 'future',
  moneyChip: MoneyChip,
): OrderStep => ({ status, label, at, note, done: state === 'done', current: state === 'now', moneyChip });

/** KS-9823: Meera's Tree of Life, in transit (C10). */
export const ORDER_9823: ConsumerOrder = {
  id: 'KS-9823',
  code: 'KS-9823',
  status: 'in_transit',
  statusLabel: ORDER_STATUS_LABELS.in_transit,
  artwork: orderArtwork('tree-of-life'),
  artistId: 'rajesh-kumar-jha',
  artistName: 'Rajesh Kumar Jha',
  artistPlace: 'Ranti, Bihar',
  pricing: { artworkPrice: 15750, gstIncluded: 750, shippingMode: 'included', shippingFee: 0, total: 15750 },
  payment: { paymentId: 'pay-9823', method: 'upi', provider: 'mock', status: 'paid', paidAt: '2026-10-12T10:24:00+05:30' },
  shippingAddress: MEERA_SHIPPING,
  steps: [
    step('placed', 'Placed', '2026-10-12T10:24:00+05:30', 'You paid ₹15,750.', 'done', 'held'),
    step('pickup_scheduled', 'Awaiting pickup', '2026-10-12T15:00:00+05:30', 'Rajesh packed it, partner booked.', 'done', 'held'),
    step('ready_for_pickup', 'Collected', '2026-10-13T11:30:00+05:30', 'Picked up from Ranti by our partner.', 'done', 'held'),
    step('in_transit', 'In transit', '2026-10-15T18:40:00+05:30', 'Reached the Bengaluru hub.', 'now', 'held'),
    step('out_for_delivery', 'Out for delivery', null, 'Expected Sat 17 Oct.', 'future', 'held'),
    step('delivered', 'Delivered', null, '48 hours to report damage. A 7-day safety hold follows.', 'future', 'held'),
    step('completed', 'Rajesh is paid ₹13,500', null, 'Released, then sent to his bank.', 'future', 'released'),
  ],
  moneyChip: 'held',
  expectedDeliveryAt: '2026-10-17T18:00:00+05:30',
  deliveredAt: null,
  damageWindowEndsAt: null,
  canReportDamage: false,
  canReview: false,
  reviewed: false,
  claim: null,
  tickets: [{ id: 'SUP-2032', code: 'SUP-2032', subject: 'Change delivery address', status: 'open' }],
  certificateId: 'KS-AC-2026-04417',
  invoiceNumber: 'KS-INV-2026-00823',
  createdAt: '2026-10-12T10:24:00+05:30',
};

export const CONSUMER_ORDERS: ConsumerOrder[] = [ORDER_9823];

export const ticket = (
  code: string,
  requesterType: 'consumer' | 'artist',
  requesterName: string,
  requesterCity: string,
  category: SupportTicket['category'],
  subject: string,
  status: SupportTicket['status'],
  orderCode: string | null,
  messages: [author: 'requester' | 'support', body: string, at: string][],
): SupportTicket => ({
  id: code,
  code,
  requesterType,
  requesterId: null,
  requesterName,
  requesterCity,
  category,
  subject,
  orderId: orderCode,
  orderCode,
  priority: category === 'damage' ? 'urgent' : 'normal',
  status,
  claimId: null,
  messages: messages.map(([author, body, at], i) => ({
    id: `${code}-m${i + 1}`,
    authorType: author,
    authorName: author === 'support' ? 'KalaSetu support' : requesterName,
    body,
    attachments: [],
    internal: false,
    at,
  })),
  lastMessageAt: messages[messages.length - 1]?.[2] ?? null,
  createdAt: messages[0]?.[2] ?? TODAY,
});

export const CONSUMER_TICKETS: SupportTicket[] = [
  ticket('SUP-2032', 'consumer', 'Meera Nair', 'Bengaluru', 'address_change', 'Change delivery address', 'open', 'KS-9823', [
    ['requester', 'Can the parcel come to my office in Indiranagar instead?', '2026-10-12T16:00:00+05:30'],
  ]),
];

/** C6: Saved 3 originals, with the Peacock Tree price drop. */
export const SAVED_IDS = ['peacock-tree', 'gopala-in-gold', 'harvest-dance'];

export const wishlistView = (ids: string[]): WishlistView => {
  const items = ids
    .map((id) => cardById(id))
    .filter((c): c is ArtworkCard => !!c)
    .map((c) => ({
      artwork: { ...c, saved: true },
      savedAt: '2026-10-05T20:00:00+05:30',
      priceAtSave: c.pricing.previousBuyerPrice ?? c.pricing.buyerPrice,
      priceDropped: c.priceDropped,
    }));
  return { items, priceDrops: items.filter((i) => i.priceDropped).length };
};

/* ---------------- artist: Rajesh Kumar Jha ---------------- */

const check = (
  key: VerificationCheck['key'],
  label: string,
  status: VerificationCheck['status'],
  date: string | null,
  note?: string,
): VerificationCheck => ({
  key,
  label,
  status,
  documents: [],
  details: {},
  note: note ?? null,
  uploadedAt: date,
  submittedAt: date,
  verifiedAt: status === 'verified' ? date : null,
});

export const RAJESH_VERIFICATION: Verification = {
  status: 'verified',
  checksDone: 5,
  checksTotal: 5,
  uploadedChecks: 5,
  submittedChecks: 5,
  underReview: false,
  checks: [
    check('id_proof', 'ID proof', 'verified', '2026-08-04T12:00:00+05:30'),
    check('bank', 'Bank account', 'verified', '2026-08-04T12:00:00+05:30', 'SBI ····4417'),
    check('art_sample', 'Art sample', 'verified', '2026-08-05T12:00:00+05:30'),
    check('address_proof', 'Address proof', 'verified', '2026-08-07T12:00:00+05:30'),
    check('video_call', 'Video call', 'verified', '2026-08-09T12:00:00+05:30'),
  ],
  verifiedAt: '2026-08-09T12:00:00+05:30',
};

/** Lakshmi Devi: ID, bank and art sample done; address proof and video call pending. */
export const LAKSHMI_VERIFICATION: Verification = {
  status: 'in_progress',
  checksDone: 3,
  checksTotal: 5,
  uploadedChecks: 3,
  submittedChecks: 3,
  underReview: false,
  checks: [
    check('id_proof', 'ID proof', 'verified', '2026-10-08T12:00:00+05:30'),
    check('bank', 'Bank account', 'verified', '2026-10-08T12:00:00+05:30'),
    check('art_sample', 'Art sample', 'verified', '2026-10-10T12:00:00+05:30'),
    check('address_proof', 'Address proof', 'pending', null),
    check('video_call', 'Video call', 'pending', null),
  ],
};

const RAJESH = ARTISTS[0];

export const PAYOUT_METHODS: PayoutMethod[] = [
  {
    id: 'pm-bank',
    type: 'bank',
    label: 'SBI ····4417',
    bankName: 'State Bank of India',
    accountLast4: '4417',
    ifsc: 'SBIN0001234',
    accountHolder: 'Rajesh Kumar Jha',
    verified: true,
    isDefault: true,
  },
  { id: 'pm-upi', type: 'upi', label: 'rajesh.jha@okaxis', upiId: 'rajesh.jha@okaxis', verified: true, isDefault: false },
];

export const artistMe = (unverified = false): Me => ({
  id: unverified ? 'user-lakshmi' : 'user-rajesh',
  role: 'artist',
  phone: unverified ? '+919876500005' : '+919876500001',
  name: unverified ? 'Lakshmi Devi' : 'Rajesh Kumar Jha',
  email: null,
  avatarUrl: unverified ? null : 'mock:artist-rajesh',
  city: unverified ? 'Dindori' : 'Madhubani',
  state: unverified ? 'Madhya Pradesh' : 'Bihar',
  appLanguage: 'en',
  status: 'active',
  profileComplete: true,
  hasPassword: false,
  addresses: [],
  artistProfile: {
    slug: unverified ? 'lakshmi-devi' : RAJESH.slug,
    artFormId: unverified ? 'gond' : 'madhubani',
    artForm: unverified ? 'Gond' : 'Madhubani',
    artFormStyle: unverified ? null : 'Bharni style',
    styleCategoryIds: ['traditional'],
    village: unverified ? 'Patangarh' : 'Ranti village',
    district: unverified ? 'Dindori' : 'Madhubani',
    state: unverified ? 'Madhya Pradesh' : 'Bihar',
    lineage: unverified ? null : RAJESH.lineage,
    guruName: unverified ? null : RAJESH.guruName,
    practisingSince: unverified ? 2011 : 1998,
    languages: unverified ? ['Hindi'] : RAJESH.languages,
    bio: unverified ? null : RAJESH.bio,
    quote: unverified ? null : RAJESH.quote,
    coverUrl: null,
    awards: unverified ? [] : ['National Handicraft Award 2018'],
    gstin: null,
    verification: unverified ? LAKSHMI_VERIFICATION : RAJESH_VERIFICATION,
    payoutMethods: unverified ? [] : PAYOUT_METHODS,
    stats: unverified ? LAKSHMI_DEVI.stats : RAJESH.stats,
    featured: !unverified,
    sponsored: false,
  },
  createdAt: unverified ? '2026-10-06T10:00:00+05:30' : '2026-08-01T10:00:00+05:30',
});

const own = (
  id: string,
  title: string,
  status: Artwork['status'],
  price: number | null,
  w: number,
  h: number,
  image: string,
  extra: Partial<Artwork> = {},
): Artwork => ({
  id,
  code: `KS-${id.toUpperCase()}`,
  slug: id,
  title,
  description: null,
  tagline: null,
  artistId: RAJESH.id,
  artistName: RAJESH.name,
  artFormId: 'madhubani',
  artForm: 'Madhubani',
  artFormStyle: 'Bharni style',
  styleCategoryId: 'traditional',
  styleCategory: 'Traditional',
  medium: 'natural_pigments',
  materials: 'Natural pigments on handmade paper',
  widthIn: w,
  heightIn: h,
  sizeClass: Math.max(w, h) <= SETTINGS.smallMaxInches ? 'small' : 'large',
  price,
  previousPrice: null,
  shippingMode: 'included',
  pricing: price ? priceBreakdown(price, 'included', w, h) : null,
  photos: image
    ? [
        { url: image, role: 'front' },
        { url: image, role: 'detail' },
        { url: image, role: 'signature' },
      ]
    : [],
  makingOf: [],
  quote: null,
  status,
  reviewNote: null,
  featured: false,
  featuredScore: 0,
  sponsored: false,
  certificateId: null,
  views: 0,
  saves: 0,
  completeness: 100,
  missing: [],
  createdAt: '2026-09-15T10:00:00+05:30',
  updatedAt: '2026-10-14T10:00:00+05:30',
  ...extra,
});

/** A6 "My artworks": Live 2 · In review 1 · Drafts 2 · Sold 14 (4 of them with records). */
export const RAJESH_ARTWORKS: Artwork[] = [
  own('lotus-pond', 'Lotus Pond', 'live', 8500, 18, 24, 'mock:peacock-tree', { views: 38, saves: 5 }),
  own('sun-and-fish', 'Sun and Fish', 'live', 6500, 12, 16, 'mock:tree-of-life', { views: 21, saves: 2 }),
  own('kohbar-panel', 'Kohbar Panel', 'pending_review', 12000, 18, 24, 'mock:peacock-tree', {
    reviewNote: 'KalaSetu is checking the photos.',
  }),
  own('draft-bharni', 'Untitled · Bharni', 'draft', null, 14, 20, '', {
    completeness: 60,
    missing: ['price', 'signature photo'],
    photos: [
      { url: 'mock:tree-of-life', role: 'front' },
      { url: 'mock:tree-of-life', role: 'detail' },
    ],
  }),
  own('draft-kachni', 'Untitled · Kachni', 'draft', null, 12, 16, '', {
    artFormStyle: 'Kachni style',
    completeness: 30,
    missing: ['photos'],
  }),
  own('tree-of-life', 'Tree of Life', 'sold', 15000, 22, 30, 'mock:tree-of-life', { certificateId: 'KS-AC-2026-04417' }),
  own('peacock-tree', 'Peacock Tree', 'sold', 9800, 18, 24, 'mock:peacock-tree', { previousPrice: 10500 }),
  own('bharni-fish-pair', 'Bharni Fish Pair', 'sold', 7200, 12, 16, 'mock:peacock-tree'),
  own('mithila-wedding', 'Mithila Wedding', 'sold', 11000, 18, 24, 'mock:peacock-tree'),
];

export const RAJESH_ARTWORK_LIST: ArtistArtworkList = {
  items: RAJESH_ARTWORKS,
  counts: { live: 2, pending_review: 1, draft: 2, edit_required: 0, rejected: 0, sold: 14 },
};

const packing = (done: boolean, partial = 0): PackingChecklist => ({
  dry: done || partial >= 1,
  signedAndStickered: done || partial >= 2,
  wrappedFlat: done || partial >= 3,
  photosTaken: done,
  photoUrls: done ? ['mock:tree-of-life', 'mock:tree-of-life', 'mock:tree-of-life'] : [],
  completedAt: done ? '2026-10-13T09:00:00+05:30' : null,
});

/** A8 packing checklist rows, in the order the design shows them. */
export const PACKING_LABELS: { key: 'dry' | 'signedAndStickered' | 'wrappedFlat' | 'photosTaken'; label: string }[] = [
  { key: 'dry', label: 'Painting is dry' },
  { key: 'signedAndStickered', label: 'Signature and certificate sticker on the back' },
  { key: 'wrappedFlat', label: 'Wrapped flat in the cloth, no rolling' },
  { key: 'photosTaken', label: '3 photos taken: front, back, signature' },
];

const artistPricing = (price: number) => ({
  price,
  commissionPercent: SETTINGS.commissionPercent,
  commission: commissionOf(price),
  artistNet: price - commissionOf(price),
  shippingMode: 'included' as const,
  shippingFee: 0,
});

export const ARTIST_ORDERS: ArtistOrder[] = [
  {
    id: 'KS-9834',
    code: 'KS-9834',
    status: 'pickup_scheduled',
    statusLabel: ORDER_STATUS_LABELS.pickup_scheduled,
    artwork: orderArtwork('peacock-tree'),
    buyerFirstName: 'Arjun',
    buyerCity: 'Pune',
    pricing: artistPricing(9800),
    pickup: {
      windowStart: '2026-10-17T10:00:00+05:30',
      windowEnd: '2026-10-17T13:00:00+05:30',
      code: '4821',
      partner: 'KalaSetu logistics partner',
    },
    packing: packing(false, 3),
    canMarkReady: false,
    steps: [
      step('placed', 'Placed', '2026-10-16T08:12:00+05:30', 'Buyer paid. KalaSetu holds the money.', 'done', 'held'),
      step('pickup_scheduled', 'Pickup scheduled', '2026-10-16T09:00:00+05:30', 'Sat 17 Oct, 10 am to 1 pm.', 'now', 'held'),
      step('ready_for_pickup', 'Ready for pickup', null, 'Finish the packing checklist.', 'future', 'held'),
      step('in_transit', 'In transit', null, '', 'future', 'held'),
      step('delivered', 'Delivered', null, 'A 7-day safety hold follows.', 'future', 'held'),
      step('completed', 'Available to withdraw', null, '', 'future', 'released'),
    ],
    moneyChip: 'held',
    ledgerState: 'on_hold',
    createdAt: '2026-10-16T08:12:00+05:30',
  },
  {
    id: 'KS-9823',
    code: 'KS-9823',
    status: 'in_transit',
    statusLabel: ORDER_STATUS_LABELS.in_transit,
    artwork: orderArtwork('tree-of-life'),
    buyerFirstName: 'Meera',
    buyerCity: 'Bengaluru',
    pricing: artistPricing(15000),
    pickup: {
      windowStart: '2026-10-13T10:00:00+05:30',
      windowEnd: '2026-10-13T13:00:00+05:30',
      code: '2291',
      partner: 'KalaSetu logistics partner',
      collectedAt: '2026-10-13T11:30:00+05:30',
    },
    packing: packing(true),
    canMarkReady: false,
    steps: ORDER_9823.steps.map((s) => (s.status === 'completed' ? { ...s, label: 'Available to withdraw' } : s)),
    moneyChip: 'held',
    ledgerState: 'on_hold',
    expectedDeliveryAt: '2026-10-17T18:00:00+05:30',
    createdAt: '2026-10-12T10:24:00+05:30',
  },
  {
    id: 'KS-9715',
    code: 'KS-9715',
    status: 'completed',
    statusLabel: ORDER_STATUS_LABELS.completed,
    artwork: orderArtwork('bharni-fish-pair', 'Bharni Fish Pair', 'mock:peacock-tree'),
    buyerFirstName: 'Kavya',
    buyerCity: 'Kochi',
    pricing: artistPricing(7200),
    pickup: {},
    packing: packing(true),
    canMarkReady: false,
    steps: [],
    moneyChip: 'released',
    ledgerState: 'available',
    holdUntil: '2026-10-09T15:00:00+05:30',
    deliveredAt: '2026-10-02T15:00:00+05:30',
    createdAt: '2026-09-27T11:00:00+05:30',
  },
  {
    id: 'KS-9688',
    code: 'KS-9688',
    status: 'completed',
    statusLabel: ORDER_STATUS_LABELS.completed,
    artwork: orderArtwork('mithila-wedding', 'Mithila Wedding', 'mock:peacock-tree'),
    buyerFirstName: 'Sneha',
    buyerCity: 'Mumbai',
    pricing: artistPricing(11000),
    pickup: {},
    packing: packing(true),
    canMarkReady: false,
    steps: [],
    moneyChip: 'paid',
    ledgerState: 'paid',
    deliveredAt: '2026-09-14T15:00:00+05:30',
    createdAt: '2026-09-08T11:00:00+05:30',
  },
];

export const artistOrderList = (orders: ArtistOrder[], tab?: string): ArtistOrderList => {
  const groups = {
    pickup: orders.filter((o) => ['placed', 'pickup_scheduled', 'ready_for_pickup'].includes(o.status)),
    in_transit: orders.filter((o) => ['in_transit', 'out_for_delivery', 'delivered'].includes(o.status)),
    completed: orders.filter((o) => o.status === 'completed'),
    other: orders.filter((o) => ['damage_claim', 'cancelled'].includes(o.status)),
  };
  return {
    items: tab && tab in groups ? groups[tab as keyof typeof groups] : orders,
    counts: {
      pickup: groups.pickup.length,
      in_transit: groups.in_transit.length,
      completed: groups.completed.length,
      other: groups.other.length,
    },
  };
};

const entry = (o: ArtistOrder, extra: Partial<LedgerEntry>): LedgerEntry => ({
  id: `led-${o.code}`,
  artistId: RAJESH.id,
  artistName: RAJESH.name,
  orderId: o.id,
  orderCode: o.code,
  artworkTitle: o.artwork.title,
  gross: o.pricing.price,
  buyerPaid: o.pricing.price + gstOf(o.pricing.price),
  commissionPercent: o.pricing.commissionPercent,
  commission: o.pricing.commission,
  amount: o.pricing.artistNet,
  shippingFee: o.pricing.shippingFee ?? 0,
  state: 'on_hold',
  phase: null,
  moneyChip: 'held',
  history: [],
  createdAt: o.createdAt,
  ...extra,
});

export const LEDGER: LedgerEntry[] = [
  entry(ARTIST_ORDERS[0], { state: 'on_hold', phase: 'awaiting_delivery', moneyChip: 'held' }),
  entry(ARTIST_ORDERS[1], { state: 'on_hold', phase: 'awaiting_delivery', moneyChip: 'held' }),
  entry(ARTIST_ORDERS[2], {
    state: 'available',
    moneyChip: 'released',
    holdUntil: '2026-10-09T15:00:00+05:30',
    availableAt: '2026-10-09T15:00:00+05:30',
  }),
  entry(ARTIST_ORDERS[3], {
    state: 'paid',
    moneyChip: 'paid',
    payoutId: 'PO-1047',
    paidAt: '2026-09-28T16:00:00+05:30',
    utr: '6281 0044 1923',
  }),
];

/** DATA.md wallet: on hold ₹13,500 (KS-9823) · upcoming ₹8,820 (KS-9834) · available ₹6,480 · paid this year ₹1,42,650. */
export const WALLET_BUCKETS: WalletBuckets = {
  upcoming: 8820,
  onHold: 13500,
  available: 6480,
  requested: 0,
  paidThisYear: 142650,
  frozen: 0,
};

export const WALLET: Wallet = {
  buckets: WALLET_BUCKETS,
  totalEarned: 142650 + 13500 + 8820 + 6480,
  remainingPayments: 13500 + 8820 + 6480,
  lifetimePaid: 142650,
  lifetimeSales: 14,
  commissionPercent: SETTINGS.commissionPercent,
  entries: LEDGER,
  defaultPayoutMethod: PAYOUT_METHODS[0],
  canRequestPayout: true,
  minPayoutAmount: 500,
  nextReleaseAt: null,
  nextReleaseAmount: 0,
};

const payout = (id: string, amount: number, utr: string, orderCodes: string[], paidAt: string): Payout => ({
  id,
  artistId: RAJESH.id,
  artistName: RAJESH.name,
  amount,
  entryIds: orderCodes.map((c) => `led-${c}`),
  orderCodes,
  method: PAYOUT_METHODS[0],
  status: 'paid',
  utr,
  requestedAt: paidAt,
  decidedAt: paidAt,
  decidedBy: 'Anita Rao',
});

/** A10 rows; the last two are filler so "Paid this year" totals ₹1,42,650. */
export const PAYOUTS: Payout[] = [
  payout('PO-1047', 9900, '6281 0044 1923', ['KS-9688'], '2026-09-28T16:00:00+05:30'),
  payout('PO-1033', 31500, '6194 7781 0022', ['KS-9561', 'KS-9540'], '2026-08-12T16:00:00+05:30'),
  payout('PO-1021', 27000, '6102 3358 7740', ['KS-9433', 'KS-9401'], '2026-06-20T16:00:00+05:30'),
  payout('PO-1012', 38250, '5871 0093 2265', ['KS-9310', 'KS-9288', 'KS-9270'], '2026-04-15T16:00:00+05:30'),
  payout('PO-1004', 36000, '5640 2218 9051', ['KS-9188', 'KS-9160'], '2026-02-10T16:00:00+05:30'),
];

export const STATEMENT_MONTHS = ['2026-10', '2026-09', '2026-08', '2026-07'];

export const statementFor = (month: string): Statement => {
  if (month === '2026-09') {
    return {
      month,
      lines: [
        { orderCode: 'KS-9688', artworkTitle: 'Mithila Wedding', date: '2026-09-14T15:00:00+05:30', price: 11000, commission: 1100, net: 9900 },
      ],
      salesTotal: 11000,
      commissionTotal: 1100,
      netTotal: 9900,
      paidTotal: 9900,
      payouts: [PAYOUTS[0]],
      downloads: [
        { label: 'Statement, Sep 2026', kind: 'statement', url: 'https://kalasetuco.com/statements/2026-09.pdf' },
        { label: 'GST invoice for commission', kind: 'commission_invoice', url: 'https://kalasetuco.com/invoices/commission-2026-09.pdf' },
        { label: 'Payout receipt, KS-9688', kind: 'payout_receipt', url: 'https://kalasetuco.com/receipts/PO-1047.pdf' },
      ],
    };
  }
  return { month, lines: [], salesTotal: 0, commissionTotal: 0, netTotal: 0, paidTotal: 0, payouts: [], downloads: [] };
};

const review = (
  id: string,
  artworkId: string,
  artworkTitle: string,
  image: string,
  artistId: string,
  artistName: string,
  buyerFirstName: string,
  buyerCity: string,
  rating: number,
  comment: string | null,
  createdAt: string,
  extra: Partial<Review> = {},
): Review => ({
  id,
  orderId: null,
  artworkId,
  artworkTitle,
  artworkImageUrl: image,
  artistId,
  artistName,
  buyerFirstName,
  buyerCity,
  rating,
  comment,
  homePhotoUrl: null,
  thankYouNote: null,
  artistThanks: null,
  verifiedPurchase: true,
  status: 'visible',
  createdAt,
  ...extra,
});

export const REVIEW_ROHAN = review(
  'rev-rohan', 'raas-leela', 'Raas Leela', 'mock:raas-leela', 'amit-chitrakar', 'Amit Chitrakar', 'Rohan', 'Kolkata', 5,
  'The colours are even richer in person. Packed like a museum piece.', '2026-10-01T19:00:00+05:30',
  { orderId: 'KS-9790', homePhotoUrl: 'mock:raas-leela' },
);
export const REVIEW_ARJUN = review(
  'rev-arjun', 'gopala-in-gold', 'Gopala in Gold', 'mock:gopala-in-gold', 'priya-lakshmi', 'Priya Lakshmi', 'Arjun', 'Pune', 5,
  'The gold catches the evening light beautifully. Certificate came with it.', '2026-10-11T19:00:00+05:30',
  { orderId: 'KS-9811' },
);
export const REVIEW_KAVYA = review(
  'rev-kavya', 'bharni-fish-pair', 'Bharni Fish Pair', 'mock:peacock-tree', 'rajesh-kumar-jha', 'Rajesh Kumar Jha', 'Kavya', 'Kochi', 4,
  'Lovely linework. Took a day longer than shown, but arrived safe.', '2026-10-05T19:00:00+05:30',
  { orderId: 'KS-9715' },
);
/** A12 Dhanyavaad Note relayed by KalaSetu. */
export const NOTE_SNEHA = review(
  'rev-sneha', 'mithila-wedding', 'Mithila Wedding', 'mock:peacock-tree', 'rajesh-kumar-jha', 'Rajesh Kumar Jha', 'Sneha', 'Mumbai', 5,
  null, '2026-09-20T19:00:00+05:30',
  { orderId: 'KS-9688', thankYouNote: 'The fish swim across our hall now. Dhanyavaad.' },
);

export const RAJESH_REVIEW_SUMMARY: ReviewSummary = {
  average: 4.8,
  count: 36,
  distribution: { '5': 29, '4': 6, '3': 1, '2': 0, '1': 0 },
};

export const RAJESH_REVIEWS: ArtistReviewsView = {
  summary: RAJESH_REVIEW_SUMMARY,
  items: [REVIEW_KAVYA],
  thankYouNotes: [NOTE_SNEHA],
};

const chapter = (
  key: StoryChapter['key'],
  order: number,
  title: string,
  prompt: string,
  body: string | null,
  status: StoryChapter['status'],
  extra: Partial<StoryChapter> = {},
): StoryChapter => ({
  key,
  order,
  title,
  prompt,
  body,
  photos: [],
  status,
  updatedAt: body ? '2026-10-14T18:00:00+05:30' : null,
  ...extra,
});

/** A-SIG1: 4 chapters, text only. Roots done, Guru in draft: 40% told. */
export const RAJESH_STORY: Story = {
  chaptersDone: 1,
  progressPercent: 40,
  chapters: [
    chapter('roots', 1, 'Roots', 'Where do you come from, and who painted before you?',
      'Rajesh was nine when his mother, Kamala Devi, handed him a bamboo nib. The courtyard walls of Ranti were his first canvas, repainted every festival.',
      'published'),
    chapter('guru', 2, 'Guru', 'Who taught you to paint?',
      'I learned from my mother, Kamala Devi, in our courtyard in Ranti, and later from the Dulari Devi tradition.',
      'draft', { guruName: 'Kamala Devi' }),
    chapter('process', 3, 'Process', 'How do you make a painting, from first line to last?', null, 'empty'),
    chapter('signature', 4, 'Signature piece', 'Which of your works means the most to you, and why?', null, 'empty'),
  ],
};

export const ARTIST_TICKETS: SupportTicket[] = [
  ticket('SUP-2035', 'artist', 'Rajesh Kumar Jha', 'Madhubani', 'payout', 'Payout question', 'replied', null, [
    ['requester', 'When will the Bharni Fish Pair money reach my bank?', '2026-10-13T11:00:00+05:30'],
    ['support', 'Your ₹6,480 for KS-9715 is Available. Tap Request payout in your wallet.', '2026-10-13T12:10:00+05:30'],
  ]),
];

export const RAJESH_DASHBOARD: ArtistDashboard = {
  greetingName: 'Rajesh',
  tiles: { verified: true, listings: 2, rating: 4.8, reviewCount: 36 },
  verification: RAJESH_VERIFICATION,
  todayTask: ARTIST_ORDERS[0],
  wallet: WALLET_BUCKETS,
  totalEarned: WALLET.totalEarned,
  remainingPayments: WALLET.remainingPayments,
  storyProgressPercent: 40,
  nextStoryChapter: 'Guru',
  recentOrders: [ARTIST_ORDERS[0], ARTIST_ORDERS[1], ARTIST_ORDERS[2]],
  artworks: RAJESH_ARTWORKS.filter((a) => ['live', 'pending_review'].includes(a.status)),
};

export const LAKSHMI_DASHBOARD: ArtistDashboard = {
  greetingName: 'Lakshmi',
  tiles: { verified: false, listings: 0, rating: 0, reviewCount: 0 },
  verification: LAKSHMI_VERIFICATION,
  todayTask: null,
  wallet: { upcoming: 0, onHold: 0, available: 0, requested: 0, paidThisYear: 0, frozen: 0 },
  totalEarned: 0,
  remainingPayments: 0,
  storyProgressPercent: 0,
  nextStoryChapter: 'Roots',
  recentOrders: [],
  artworks: [],
};

/* ---------------- composite consumer views ---------------- */

export const artistProfile = (idOrSlug: string): ArtistPublicProfile | undefined => {
  const artist = artistById(idOrSlug);
  if (!artist) return undefined;
  const isRajesh = artist.id === RAJESH.id;
  return {
    artist,
    chapters: isRajesh ? RAJESH_STORY.chapters.filter((c) => c.status === 'published') : [],
    works: ARTWORK_CARDS.filter((c) => c.artistId === artist.id),
    reviewSummary: isRajesh
      ? RAJESH_REVIEW_SUMMARY
      : {
          average: artist.stats.rating,
          count: artist.stats.reviewCount,
          distribution: { '5': artist.stats.reviewCount, '4': 0, '3': 0, '2': 0, '1': 0 },
        },
    reviews: [REVIEW_ROHAN, REVIEW_ARJUN, REVIEW_KAVYA].filter((r) => r.artistId === artist.id),
    following: false,
  };
};

export const SHELF: ShelfView = {
  certificates: [
    {
      certificateId: 'KS-AC-2026-04417',
      orderId: 'KS-9823',
      orderCode: 'KS-9823',
      artwork: cardById('tree-of-life')!,
      status: 'pending_delivery',
      moneyChip: 'held',
      expectedDeliveryAt: '2026-10-17T18:00:00+05:30',
    },
  ],
  stories: RAJESH_STORY.chapters
    .filter((c) => c.body)
    .map((c) => ({ artistId: RAJESH.id, artistName: RAJESH.name, chapter: c, isNew: c.key === 'guru' })),
  homePhotos: [REVIEW_ROHAN],
  myWall: [],
  artistsSupported: 1,
  isKalaPatron: true,
};
