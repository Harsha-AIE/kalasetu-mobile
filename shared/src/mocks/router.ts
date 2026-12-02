/**
 * In-memory mock backend for EXPO_PUBLIC_USE_MOCKS=1. Mirrors the routes in
 * docs/API_CONTRACT.md (same paths and shapes as shared/src/api/endpoints.ts)
 * and serves the DATA.md fixtures.
 *
 * Mock logins: the OTP is always 123456 (same as backend OTP test mode).
 * Artist app: any number signs in as Rajesh Kumar Jha (verified), except a
 * number ending in 00005, which signs in as Lakshmi Devi (3 of 5 checks,
 * not verified) so the verification gate can be tried.
 * Consumer checkout: the mock payment always succeeds unless the signature
 * passed to /consumer/payments/verify is "fail".
 */
import { ApiError } from '../utils/api';
import type {
  ArtistOrder,
  ArtworkCard,
  ArtworkQuery,
  AuthResponse,
  CheckoutInput,
  CheckoutSession,
  ConsumerOrder,
  Me,
  Page,
  Payment,
  PayoutMethod,
  Quote,
  Story,
  SupportTicket,
  Verification,
} from '../api/types';
import { ORDER_STATUS_LABELS } from '../api/types';
import * as F from './fixtures';

const LATENCY_MS = 250;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const now = () => new Date().toISOString();

/* ---------------- mutable mock state ---------------- */

const state = {
  artistUnverified: false,
  saved: [...F.SAVED_IDS],
  following: new Set<string>(),
  consumerOrders: clone(F.CONSUMER_ORDERS) as ConsumerOrder[],
  artistOrders: clone(F.ARTIST_ORDERS) as ArtistOrder[],
  payments: new Map<string, { payment: Payment; artworkIds: string[]; input: CheckoutInput }>(),
  addresses: [clone(F.MEERA_ADDRESS)],
  /** Kept mutable so a payout method added in the app survives the next refresh. */
  payoutMethods: clone(F.PAYOUT_METHODS) as PayoutMethod[],
  /** Kept mutable so verification sections uploaded/confirmed survive refreshes. */
  artistVerification: clone(F.RAJESH_VERIFICATION) as Verification,
  story: clone(F.RAJESH_STORY) as Story,
  consumerTickets: clone(F.CONSUMER_TICKETS) as SupportTicket[],
  artistTickets: clone(F.ARTIST_TICKETS) as SupportTicket[],
  artworks: clone(F.RAJESH_ARTWORKS),
  nextOrder: 9840,
  nextTicket: 2050,
};

const page = <T>(items: T[], total = items.length): Page<T> => ({ items, total, page: 1, pageSize: Math.max(items.length, 20) });
const notFound = (what: string) => new ApiError(404, 'not_found', `${what} not found.`);
const withSaved = (c: ArtworkCard): ArtworkCard => ({ ...c, saved: state.saved.includes(c.id) });
const notVerified = () =>
  new ApiError(403, 'artist_not_verified', 'Finish all 5 verification checks before uploading artwork.');

/** The mock /artist/me must reflect payout methods added during this session. */
const withMockPayoutMethods = (me: Me): Me =>
  me.artistProfile ? { ...me, artistProfile: { ...me.artistProfile, payoutMethods: clone(state.payoutMethods) } } : me;

const authResponse = (role: 'consumer' | 'artist', phone: string): AuthResponse => {
  const user = role === 'consumer' ? clone(F.CONSUMER_ME) : F.artistMe(state.artistUnverified);
  const digits = phone.replace(/\D/g, '').slice(-10);
  return {
    accessToken: `mock-${role}-access`,
    refreshToken: `mock-${role}-refresh`,
    tokenType: 'bearer',
    expiresIn: 86400,
    user: { ...user, phone: digits ? `+91${digits}` : user.phone },
    isNewUser: false,
    needsName: false,
  };
};

const quoteFor = (artworkIds: string[]): Quote => {
  const lines = artworkIds.map((id) => {
    const c = F.cardById(id);
    if (!c) {
      return {
        artworkId: id,
        title: id,
        artistName: '',
        pricing: F.buyerPricing(0, 'included', 0),
        available: false,
        unavailableReason: 'not_live',
      };
    }
    return { artworkId: c.id, title: c.title, artistName: c.artistName, imageUrl: c.imageUrl, pricing: c.pricing, available: true };
  });
  const ok = lines.filter((l) => l.available);
  return {
    lines,
    artworkTotal: ok.reduce((s, l) => s + l.pricing.buyerPrice, 0),
    gstIncluded: ok.reduce((s, l) => s + l.pricing.gstIncluded, 0),
    shippingTotal: ok.reduce((s, l) => s + l.pricing.shippingFee, 0),
    total: ok.reduce((s, l) => s + l.pricing.total, 0),
  };
};

const filterArtworks = (q: Record<string, string>): ArtworkCard[] => {
  let list = F.ARTWORK_CARDS.map(withSaved);
  if (q.q) {
    const term = q.q.toLowerCase();
    list = list.filter((c) =>
      [c.title, c.artistName, c.artForm, c.artistPlace].some((v) => v?.toLowerCase().includes(term)),
    );
  }
  if (q.artForm) list = list.filter((c) => c.artForm?.toLowerCase() === q.artForm.toLowerCase());
  if (q.artistId) list = list.filter((c) => c.artistId === q.artistId);
  if (q.minPrice) list = list.filter((c) => c.pricing.buyerPrice >= Number(q.minPrice));
  if (q.maxPrice) list = list.filter((c) => c.pricing.buyerPrice <= Number(q.maxPrice));
  if (q.shippingIncluded === 'true') list = list.filter((c) => c.pricing.shippingMode === 'included');
  if (q.hasMakingOf === 'true') list = list.filter((c) => c.hasMakingOf);
  if (q.featured === 'true') list = list.filter((c) => c.featured);
  if (q.sponsored === 'true') list = list.filter((c) => c.sponsored);
  const sort = q.sort as ArtworkQuery['sort'];
  if (sort === 'price_asc') list.sort((a, b) => a.pricing.buyerPrice - b.pricing.buyerPrice);
  if (sort === 'price_desc') list.sort((a, b) => b.pricing.buyerPrice - a.pricing.buyerPrice);
  if (sort === 'top_rated') list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  return list;
};

const parseQuery = (path: string): [string, Record<string, string>] => {
  const [p, query = ''] = path.split('?');
  const params: Record<string, string> = {};
  query
    .split('&')
    .filter(Boolean)
    .forEach((kv) => {
      const [k, v = ''] = kv.split('=');
      params[decodeURIComponent(k)] = decodeURIComponent(v);
    });
  return [p, params];
};

type Handler = (m: RegExpMatchArray, body: any, query: Record<string, string>) => unknown;
const routes: [string, RegExp, Handler][] = [];
const on = (method: string, pattern: string, handler: Handler) => {
  const re = new RegExp(`^${pattern.replace(/:(\w+)/g, '([^/]+)')}$`);
  routes.push([method, re, handler]);
};

/* ---------------- auth + me ---------------- */

on('POST', '/(consumer|artist)/auth/otp/request', (m, body) => {
  if (m[1] === 'artist') {
    state.artistUnverified = /00005$/.test(String(body?.phone ?? '').replace(/\D/g, ''));
    state.payoutMethods = state.artistUnverified ? [] : clone(F.PAYOUT_METHODS);
    state.artistVerification = state.artistUnverified ? clone(F.LAKSHMI_VERIFICATION) : clone(F.RAJESH_VERIFICATION);
  }
  return { sent: true, phone: `+91${String(body?.phone ?? '').replace(/\D/g, '').slice(-10)}`, mode: 'test', expiresInSeconds: 300, resendInSeconds: 30 };
});
on('POST', '/(consumer|artist)/auth/otp/verify', (m, body) => {
  if (String(body?.code) !== '123456') {
    throw new ApiError(400, 'otp_invalid', 'That code does not match. In test mode the code is 123456.');
  }
  if (m[1] === 'artist') {
    state.artistUnverified = /00005$/.test(String(body?.phone ?? '').replace(/\D/g, ''));
    state.payoutMethods = state.artistUnverified ? [] : clone(F.PAYOUT_METHODS);
    state.artistVerification = state.artistUnverified ? clone(F.LAKSHMI_VERIFICATION) : clone(F.RAJESH_VERIFICATION);
  }
  return authResponse(m[1] as 'consumer' | 'artist', String(body?.phone ?? ''));
});
on('POST', '/(consumer|artist)/auth/(login|register)', (m, body) => authResponse(m[1] as 'consumer' | 'artist', String(body?.phone ?? '')));
on('POST', '/(consumer|artist)/auth/refresh', (m) => ({
  accessToken: `mock-${m[1]}-access`,
  refreshToken: `mock-${m[1]}-refresh`,
  tokenType: 'bearer',
  expiresIn: 86400,
}));
on('POST', '/(consumer|artist)/auth/logout', () => undefined);
on('GET', '/consumer/me', () => ({ ...clone(F.CONSUMER_ME), addresses: clone(state.addresses) }));
on('GET', '/artist/me', () => withMockPayoutMethods(F.artistMe(state.artistUnverified)));
on('PATCH', '/(consumer|artist)/me', (m, body) => {
  const base = m[1] === 'consumer' ? clone(F.CONSUMER_ME) : withMockPayoutMethods(F.artistMe(state.artistUnverified));
  const me = { ...base, ...body, artistProfile: base.artistProfile ? { ...base.artistProfile, ...(body?.artistProfile ?? {}) } : null };
  if (me.artistProfile) me.artistProfile.payoutMethods = clone(state.payoutMethods);
  return me;
});
on('GET', '/consumer/me/addresses', () => clone(state.addresses));
on('POST', '/consumer/me/addresses', (_m, body) => {
  state.addresses.push({ ...body, id: `addr-${Date.now()}`, isDefault: state.addresses.length === 0 });
  return clone(state.addresses);
});
on('PATCH', '/consumer/me/addresses/:id', (m, body) => {
  state.addresses = state.addresses.map((a) => (a.id === m[1] ? { ...a, ...body } : a));
  return clone(state.addresses);
});
on('DELETE', '/consumer/me/addresses/:id', (m) => {
  state.addresses = state.addresses.filter((a) => a.id !== m[1]);
  return clone(state.addresses);
});
on('POST', '/consumer/me/addresses/:id/default', (m) => {
  state.addresses = state.addresses.map((a) => ({ ...a, isDefault: a.id === m[1] }));
  return clone(state.addresses);
});
on('GET', '/artist/me/payout-methods', () => clone(state.payoutMethods));
on('POST', '/artist/me/payout-methods', (_m, body) => {
  const method = {
    id: `pm-${Date.now()}`,
    type: body.type,
    label: body.upiId ?? `${body.bankName ?? 'Bank'} ····${String(body.accountNumber ?? '').slice(-4)}`,
    upiId: body.upiId ?? null,
    bankName: body.bankName ?? null,
    accountLast4: body.accountNumber ? String(body.accountNumber).slice(-4) : null,
    ifsc: body.ifsc ?? null,
    accountHolder: body.accountHolder ?? null,
    verified: false,
    isDefault: false,
  };
  const makeDefault = !!body.isDefault || state.payoutMethods.length === 0;
  if (makeDefault) state.payoutMethods = state.payoutMethods.map((m) => ({ ...m, isDefault: false }));
  method.isDefault = makeDefault;
  state.payoutMethods.push(method);
  return clone(state.payoutMethods);
});
on('DELETE', '/artist/me/payout-methods/:id', (m) => {
  state.payoutMethods = state.payoutMethods.filter((x) => x.id !== m[1]);
  if (state.payoutMethods.length && !state.payoutMethods.some((x) => x.isDefault)) {
    state.payoutMethods[0].isDefault = true;
  }
  return clone(state.payoutMethods);
});
on('POST', '/artist/me/payout-methods/:id/default', (m) => {
  if (!state.payoutMethods.some((x) => x.id === m[1])) throw notFound('Payout method');
  state.payoutMethods = state.payoutMethods.map((x) => ({ ...x, isDefault: x.id === m[1] }));
  return clone(state.payoutMethods);
});

/* ---------------- settings + public ---------------- */

on('GET', '/public/settings', () => {
  const { commissionPercent, minPayoutAmount, ...pub } = F.SETTINGS;
  return pub;
});
on('GET', '/artist/settings', () => clone(F.SETTINGS));
on('GET', '/public/categories', () => clone(F.CATEGORIES));
on('GET', '/public/home', () => {
  const h = clone(F.HOME_FEED);
  return { ...h, featured: h.featured.map(withSaved), sponsored: h.sponsored.map(withSaved), newArrivals: h.newArrivals.map(withSaved) };
});
on('GET', '/public/artworks', (_m, _b, q) => {
  const list = filterArtworks(q);
  const filtered = ['q', 'artForm', 'artistId', 'minPrice', 'maxPrice', 'shippingIncluded', 'hasMakingOf', 'featured', 'sponsored'].some((k) => q[k]);
  // DATA.md: 128 live artworks in total; only 5 have full records.
  return page(list, filtered ? list.length : F.TOTAL_LIVE_ARTWORKS);
});
on('GET', '/public/artworks/:id', (m) => {
  const d = F.artworkDetail(decodeURIComponent(m[1]));
  if (!d) throw notFound('Artwork');
  return { ...d, saved: state.saved.includes(d.id) };
});
on('GET', '/public/artists', (_m, _b, q) => {
  let list = clone(F.ARTIST_CARDS);
  if (q.sort === 'top_rated') list.sort((a, b) => b.stats.rating - a.stats.rating);
  if (q.sort === 'most_sold') list.sort((a, b) => b.stats.sold - a.stats.sold);
  if (q.sort === 'satisfaction') list.sort((a, b) => b.stats.reviewCount - a.stats.reviewCount);
  if (q.q) list = list.filter((a) => a.name.toLowerCase().includes(q.q.toLowerCase()));
  if (q.artForm) list = list.filter((a) => a.artForm?.toLowerCase() === q.artForm.toLowerCase());
  return page(list);
});
on('GET', '/public/artists/:id', (m) => {
  const p = F.artistProfile(decodeURIComponent(m[1]));
  if (!p) throw notFound('Artist');
  return { ...clone(p), works: p.works.map(withSaved), following: state.following.has(p.artist.id) };
});
on('GET', '/public/artists/:id/reviews', (m) => {
  const p = F.artistProfile(decodeURIComponent(m[1]));
  if (!p) throw notFound('Artist');
  return { summary: p.reviewSummary, items: p.reviews };
});
on('GET', '/public/certificates/:id', (m) => {
  if (decodeURIComponent(m[1]) !== 'KS-AC-2026-04417') throw notFound('Certificate');
  return {
    certificateId: 'KS-AC-2026-04417',
    status: 'pending_delivery',
    artworkTitle: 'Tree of Life',
    artworkCode: 'KS-A101',
    imageUrl: 'mock:tree-of-life',
    signaturePhotoUrl: 'mock:tree-of-life',
    artistName: 'Rajesh Kumar Jha',
    artistSlug: 'rajesh-kumar-jha',
    artForm: 'Madhubani',
    widthIn: 22,
    heightIn: 30,
    issuedAt: null,
  };
});

/* ---------------- consumer ---------------- */

on('GET', '/consumer/wishlist', () => F.wishlistView(state.saved));
on('PUT', '/consumer/wishlist/:id', (m) => {
  if (!state.saved.includes(m[1])) state.saved.push(m[1]);
  return F.wishlistView(state.saved);
});
on('DELETE', '/consumer/wishlist/:id', (m) => {
  state.saved = state.saved.filter((id) => id !== m[1]);
  return F.wishlistView(state.saved);
});
on('GET', '/consumer/follows', () =>
  F.ARTIST_CARDS.filter((a) => state.following.has(a.id)).map((artist) => ({ artist, followedAt: now() })),
);
on('PUT', '/consumer/follows/:id', (m) => {
  state.following.add(m[1]);
});
on('DELETE', '/consumer/follows/:id', (m) => {
  state.following.delete(m[1]);
});

on('POST', '/consumer/checkout/quote', (_m, body) => quoteFor(body?.artworkIds ?? []));
on('POST', '/consumer/checkout', (_m, body: CheckoutInput): CheckoutSession => {
  const quote = quoteFor(body.artworkIds);
  const paymentId = `pay_mock_${Date.now()}`;
  const payment: Payment = {
    id: paymentId,
    buyerId: F.CONSUMER_ME.id,
    artworkIds: body.artworkIds,
    orderIds: [],
    amount: quote.total,
    currency: 'INR',
    provider: 'mock',
    providerOrderId: `order_mock_${paymentId}`,
    method: body.paymentMethod ?? 'upi',
    status: 'created',
    refundedAmount: 0,
    createdAt: now(),
  };
  state.payments.set(paymentId, { payment, artworkIds: body.artworkIds, input: body });
  return {
    paymentId,
    provider: 'mock',
    razorpayKeyId: null,
    razorpayOrderId: `order_mock_${paymentId}`,
    amount: quote.total,
    amountPaise: quote.total * 100,
    currency: 'INR',
    expiresAt: new Date(Date.now() + 15 * 60000).toISOString(),
    quote,
    prefill: { name: F.CONSUMER_ME.name, contact: F.CONSUMER_ME.phone, email: null },
  };
});
on('POST', '/consumer/payments/verify', (_m, body) => {
  const rec = state.payments.get(body?.paymentId);
  if (!rec) throw notFound('Payment');
  if (body?.razorpaySignature === 'fail') {
    rec.payment.status = 'failed';
    throw new ApiError(402, 'payment_failed', 'The payment did not go through. No money was taken.');
  }
  const address = rec.input.address ?? state.addresses.find((a) => a.id === rec.input.addressId) ?? state.addresses[0];
  const orders: ConsumerOrder[] = rec.artworkIds.map((id) => {
    const card = F.cardById(id)!;
    const code = `KS-${state.nextOrder++}`;
    const order: ConsumerOrder = {
      ...clone(F.ORDER_9823),
      id: code,
      code,
      status: 'placed',
      statusLabel: ORDER_STATUS_LABELS.placed,
      artwork: F.orderArtwork(id),
      artistId: card.artistId,
      artistName: card.artistName,
      artistPlace: card.artistPlace,
      pricing: {
        artworkPrice: card.pricing.buyerPrice,
        gstIncluded: card.pricing.gstIncluded,
        shippingMode: card.pricing.shippingMode,
        shippingFee: card.pricing.shippingFee,
        total: card.pricing.total,
      },
      payment: { paymentId: rec.payment.id, method: rec.payment.method, provider: 'mock', status: 'paid', paidAt: now() },
      shippingAddress: {
        fullName: address.fullName,
        phone: address.phone,
        line1: address.line1,
        line2: address.line2,
        area: address.area,
        city: address.city,
        state: address.state,
        pincode: address.pincode,
      },
      steps: clone(F.ORDER_9823.steps).map((s, i) => ({
        ...s,
        at: i === 0 ? now() : null,
        done: false,
        current: i === 0,
        note: i === 0 ? `You paid ₹${card.pricing.total}.` : s.note,
        label: s.status === 'completed' ? `${card.artistName.split(' ')[0]} is paid` : s.label,
      })),
      expectedDeliveryAt: null,
      tickets: [],
      certificateId: null,
      invoiceNumber: null,
      createdAt: now(),
    };
    return order;
  });
  state.consumerOrders.unshift(...orders);
  state.saved = state.saved.filter((id) => !rec.artworkIds.includes(id));
  rec.payment = { ...rec.payment, status: 'paid', paidAt: now(), orderIds: orders.map((o) => o.id), providerPaymentId: body.razorpayPaymentId };
  return { payment: rec.payment, orders };
});
on('POST', '/consumer/payments/:id/cancel', (m) => {
  const rec = state.payments.get(m[1]);
  if (!rec) throw notFound('Payment');
  rec.payment.status = 'cancelled';
  return rec.payment;
});
on('GET', '/consumer/payments/:id', (m) => {
  const rec = state.payments.get(m[1]);
  if (!rec) throw notFound('Payment');
  return rec.payment;
});

const findConsumerOrder = (id: string) => {
  const o = state.consumerOrders.find((x) => x.id === id || x.code === id);
  if (!o) throw notFound('Order');
  return o;
};
on('GET', '/consumer/orders', (_m, _b, q) => {
  let list = state.consumerOrders;
  if (q.view === 'active') list = list.filter((o) => !['completed', 'cancelled'].includes(o.status));
  if (q.view === 'past') list = list.filter((o) => ['completed', 'cancelled'].includes(o.status));
  return page(clone(list));
});
on('GET', '/consumer/orders/:id', (m) => clone(findConsumerOrder(decodeURIComponent(m[1]))));
on('GET', '/consumer/orders/:id/invoice', (m) => {
  const o = findConsumerOrder(decodeURIComponent(m[1]));
  return {
    invoiceNumber: o.invoiceNumber ?? `KS-INV-${o.code}`,
    kind: 'purchase',
    issuedAt: o.createdAt,
    seller: { name: o.artistName, address: o.artistPlace },
    buyer: { name: o.shippingAddress.fullName, address: `${o.shippingAddress.city} ${o.shippingAddress.pincode}` },
    orderCode: o.code,
    lines: [
      {
        description: o.artwork.title,
        quantity: 1,
        taxable: o.pricing.artworkPrice - o.pricing.gstIncluded,
        gstPercent: F.SETTINGS.gstPercent,
        gst: o.pricing.gstIncluded,
        amount: o.pricing.artworkPrice,
      },
    ],
    taxableTotal: o.pricing.artworkPrice - o.pricing.gstIncluded,
    gstTotal: o.pricing.gstIncluded,
    total: o.pricing.total,
  };
});
on('POST', '/consumer/orders/:id/damage-claim', (m, body) => {
  const o = findConsumerOrder(decodeURIComponent(m[1]));
  const ticketCode = `SUP-${state.nextTicket++}`;
  const claim = {
    id: `CLM-${Date.now()}`,
    orderId: o.id,
    orderCode: o.code,
    ticketId: ticketCode,
    ticketCode,
    buyerId: F.CONSUMER_ME.id,
    buyerName: F.CONSUMER_ME.name ?? 'Meera Nair',
    artistId: o.artistId,
    artistName: o.artistName,
    artworkTitle: o.artwork.title,
    description: body?.description ?? '',
    photoUrls: body?.photoUrls ?? [],
    status: 'open' as const,
    frozenAmount: o.pricing.artworkPrice - o.pricing.gstIncluded,
    openedAt: now(),
    hoursAfterDelivery: 2,
  };
  o.status = 'damage_claim';
  o.statusLabel = ORDER_STATUS_LABELS.damage_claim;
  o.moneyChip = 'frozen';
  o.claim = { id: claim.id, status: 'open', ticketCode, openedAt: claim.openedAt };
  return claim;
});
on('POST', '/consumer/reviews', (_m, body) => {
  const o = state.consumerOrders.find((x) => x.id === body?.orderId || x.code === body?.orderId);
  if (o) o.reviewed = true;
  return {
    id: `rev-${Date.now()}`,
    orderId: body?.orderId ?? null,
    artworkId: o?.artwork.id ?? '',
    artworkTitle: o?.artwork.title ?? '',
    artworkImageUrl: o?.artwork.imageUrl ?? null,
    artistId: o?.artistId ?? '',
    artistName: o?.artistName ?? '',
    buyerFirstName: 'Meera',
    buyerCity: 'Bengaluru',
    rating: body?.rating ?? 5,
    comment: body?.comment ?? null,
    homePhotoUrl: body?.homePhotoUrl ?? null,
    thankYouNote: body?.thankYouNote ?? null,
    artistThanks: null,
    verifiedPurchase: true,
    status: 'visible',
    createdAt: now(),
  };
});
on('GET', '/consumer/reviews', () => []);
on('GET', '/consumer/shelf', () => clone(F.SHELF));

/* ---------------- support (both roles) ---------------- */

const tickets = (role: string) => (role === 'consumer' ? state.consumerTickets : state.artistTickets);
const findTicket = (role: string, id: string) => {
  const t = tickets(role).find((x) => x.id === id || x.code === id);
  if (!t) throw notFound('Ticket');
  return t;
};
on('GET', '/(consumer|artist)/support/tickets', (m) => clone(tickets(m[1])));
on('GET', '/(consumer|artist)/support/tickets/:id', (m) => clone(findTicket(m[1], m[2])));
on('POST', '/(consumer|artist)/support/tickets', (m, body) => {
  const code = `SUP-${state.nextTicket++}`;
  const isConsumer = m[1] === 'consumer';
  const t = F.ticket(
    code,
    isConsumer ? 'consumer' : 'artist',
    isConsumer ? 'Meera Nair' : 'Rajesh Kumar Jha',
    isConsumer ? 'Bengaluru' : 'Madhubani',
    body.category,
    body.subject ?? body.category,
    'open',
    body.orderId ?? null,
    [['requester', body.message, now()]],
  );
  t.messages[0].attachments = body.attachments ?? [];
  tickets(m[1]).unshift(t);
  return t;
});
on('POST', '/(consumer|artist)/support/tickets/:id/messages', (m, body) => {
  const t = findTicket(m[1], m[2]);
  t.messages.push({
    id: `${t.code}-m${t.messages.length + 1}`,
    authorType: 'requester',
    authorName: t.requesterName,
    body: body.body,
    attachments: body.attachments ?? [],
    internal: false,
    at: now(),
  });
  t.lastMessageAt = now();
  return clone(t);
});

/* ---------------- artist ---------------- */

on('GET', '/artist/dashboard', () => clone(state.artistUnverified ? F.LAKSHMI_DASHBOARD : F.RAJESH_DASHBOARD));
on('GET', '/artist/verification', () => clone(state.artistVerification));
on('PUT', '/artist/verification/checks/:key', (m, body) => {
  const v = clone(state.artistVerification);
  const c = v.checks.find((x) => x.key === m[1]);
  if (!c) throw notFound('Check');
  if (v.status === 'verified') throw new ApiError(409, 'already_verified', 'You are already verified.');
  if (v.underReview) throw new ApiError(409, 'verification_locked', 'KalaSetu is reviewing your details. You can edit them again when the review finishes.');
  if (c.status === 'verified') throw new ApiError(409, 'check_already_verified', 'This check is already verified.');
  const docs = ((body?.documents ?? []) as unknown[]).slice(0, 1);
  if (['id_proof', 'bank', 'art_sample', 'address_proof'].includes(m[1]) && !docs.length) {
    throw new ApiError(400, 'documents_required', 'Upload at least one document or photo for this check.');
  }
  if (m[1] === 'bank' && !state.payoutMethods.length) {
    throw new ApiError(400, 'payout_method_required', 'Add your bank account or UPI ID first.');
  }
  if (m[1] === 'video_call' && !(body?.details?.preferredSlots?.length)) {
    throw new ApiError(400, 'invalid_slots', 'Pick 1 to 3 times that suit you for the video call.');
  }
  const details: Record<string, unknown> = { ...(body?.details ?? {}) };
  if (m[1] === 'bank') {
    const pm = state.payoutMethods.find((p) => p.isDefault) ?? state.payoutMethods[0];
    details.payoutMethodId = pm.id;
    details.label = pm.label;
    details.type = pm.type;
  }
  c.status = 'uploaded';
  c.documents = docs as Verification['checks'][number]['documents'];
  c.details = details;
  c.note = null;
  c.uploadedAt = now();
  c.submittedAt = null;
  c.verifiedAt = null;
  v.uploadedChecks = v.checks.filter((x) => x.status === 'uploaded').length;
  state.artistVerification = v;
  return clone(v);
});
on('DELETE', '/artist/verification/checks/:key/document', (m) => {
  const v = clone(state.artistVerification);
  const c = v.checks.find((x) => x.key === m[1]);
  if (!c) throw notFound('Check');
  if (v.status === 'verified') throw new ApiError(409, 'already_verified', 'You are already verified.');
  if (v.underReview) throw new ApiError(409, 'verification_locked', 'KalaSetu is reviewing your details. You can edit them again when the review finishes.');
  if (c.status === 'verified') throw new ApiError(409, 'check_already_verified', 'This check is already verified.');
  if (!['id_proof', 'bank', 'art_sample', 'address_proof'].includes(m[1])) {
    throw new ApiError(400, 'no_documents', 'This section has no photo to remove.');
  }
  c.status = 'pending';
  c.documents = [];
  c.uploadedAt = null;
  c.submittedAt = null;
  c.verifiedAt = null;
  v.uploadedChecks = v.checks.filter((x) => x.status === 'uploaded').length;
  v.submittedChecks = v.checks.filter((x) => x.status === 'submitted' || x.status === 'verified').length;
  state.artistVerification = v;
  return clone(v);
});
on('POST', '/artist/verification/confirm', () => {
  const v = clone(state.artistVerification);
  if (v.status === 'verified') throw new ApiError(409, 'already_verified', 'You are already verified.');
  if (v.underReview) throw new ApiError(409, 'verification_locked', 'KalaSetu is reviewing your details. You can edit them again when the review finishes.');
  const problems: string[] = [];
  for (const c of v.checks) {
    if (!['uploaded', 'submitted', 'verified'].includes(c.status)) {
      problems.push(`${c.label}: not uploaded yet`);
      continue;
    }
    if (['id_proof', 'bank', 'art_sample', 'address_proof'].includes(c.key) && !c.documents.length) {
      problems.push(`${c.label}: upload at least one photo`);
    }
    if (c.key === 'bank' && !c.details?.payoutMethodId) problems.push('Bank account: add a bank account or UPI ID first');
    if (c.key === 'video_call' && !((c.details?.preferredSlots as unknown[] | undefined)?.length)) {
      problems.push('Video call: pick a day and a time');
    }
  }
  if (problems.length) {
    throw new ApiError(400, 'verification_incomplete', `Finish these sections before sending for review: ${problems.join('; ')}.`);
  }
  for (const c of v.checks) {
    if (c.status !== 'verified') {
      c.status = 'submitted';
      c.submittedAt = now();
    }
  }
  v.status = 'in_progress';
  v.infoRequest = null;
  v.rejectReason = null;
  v.uploadedChecks = 0;
  v.submittedChecks = v.checks.filter((x) => x.status === 'submitted' || x.status === 'verified').length;
  state.artistVerification = v;
  return clone(v);
});

on('POST', '/artist/pricing/preview', (_m, body) =>
  F.priceBreakdown(Number(body?.price ?? 0), body?.shippingMode ?? 'included', Number(body?.widthIn ?? 12), Number(body?.heightIn ?? 12)),
);
on('GET', '/artist/artworks', () => {
  if (state.artistUnverified) {
    return { items: [], counts: { live: 0, pending_review: 0, draft: 0, edit_required: 0, rejected: 0, sold: 0 } };
  }
  return { ...clone(F.RAJESH_ARTWORK_LIST), items: clone(state.artworks) };
});
on('GET', '/artist/artworks/:id', (m) => {
  const a = state.artworks.find((x) => x.id === m[1]);
  if (!a) throw notFound('Artwork');
  return clone(a);
});
on('POST', '/artist/artworks', (_m, body) => {
  if (state.artistUnverified) throw notVerified();
  const id = `art-${Date.now()}`;
  const a = {
    ...clone(state.artworks[4]),
    title: 'Untitled',
    photos: [],
    completeness: 0,
    missing: ['photos', 'price'],
    ...body,
    id,
    code: `KS-${id.toUpperCase()}`,
    slug: id,
    status: 'draft' as const,
  };
  state.artworks.unshift(a);
  return clone(a);
});
on('PATCH', '/artist/artworks/:id', (m, body) => {
  if (state.artistUnverified) throw notVerified();
  const a = state.artworks.find((x) => x.id === m[1]);
  if (!a) throw notFound('Artwork');
  Object.assign(a, body);
  if (a.price && a.widthIn && a.heightIn) a.pricing = F.priceBreakdown(a.price, a.shippingMode, a.widthIn, a.heightIn);
  return clone(a);
});
on('DELETE', '/artist/artworks/:id', (m) => {
  state.artworks = state.artworks.filter((x) => x.id !== m[1]);
});
on('POST', '/artist/artworks/:id/submit', (m) => {
  if (state.artistUnverified) throw notVerified();
  const a = state.artworks.find((x) => x.id === m[1]);
  if (!a) throw notFound('Artwork');
  const missing: string[] = [];
  if (!a.price) missing.push('price');
  for (const role of ['front', 'detail', 'signature', 'making_of']) {
    if (!a.photos.some((p) => p.role === role)) missing.push(`${role} photo`);
  }
  if (missing.length) {
    throw new ApiError(400, 'missing_fields', `Add ${missing.join(', ')} before sending for review.`);
  }
  a.status = 'pending_review';
  a.submittedAt = now();
  return clone(a);
});
on('POST', '/artist/categories/suggest', (_m, body) => ({
  ...body,
  id: `sug-${Date.now()}`,
  artistId: 'rajesh-kumar-jha',
  artistName: 'Rajesh Kumar Jha',
  status: 'pending',
  createdAt: now(),
}));
on('GET', '/artist/categories/suggestions', () => []);

const findArtistOrder = (id: string) => {
  const o = state.artistOrders.find((x) => x.id === id || x.code === id);
  if (!o) throw notFound('Order');
  return o;
};
on('GET', '/artist/orders', (_m, _b, q) =>
  F.artistOrderList(state.artistUnverified ? [] : clone(state.artistOrders), q.tab),
);
on('GET', '/artist/orders/:id', (m) => clone(findArtistOrder(decodeURIComponent(m[1]))));
on('PUT', '/artist/orders/:id/packing', (m, body) => {
  const o = findArtistOrder(decodeURIComponent(m[1]));
  o.packing = { ...o.packing, ...body };
  o.packing.photosTaken = o.packing.photoUrls.length >= 3;
  const complete = o.packing.dry && o.packing.signedAndStickered && o.packing.wrappedFlat && o.packing.photosTaken;
  o.canMarkReady = complete && o.status === 'pickup_scheduled';
  return clone(o);
});
on('POST', '/artist/orders/:id/ready', (m) => {
  const o = findArtistOrder(decodeURIComponent(m[1]));
  if (!o.canMarkReady) throw new ApiError(400, 'checklist_incomplete', 'Finish the packing checklist first.');
  o.status = 'ready_for_pickup';
  o.statusLabel = ORDER_STATUS_LABELS.ready_for_pickup;
  o.canMarkReady = false;
  o.steps = o.steps.map((s) => ({
    ...s,
    done: s.status === 'placed' || s.status === 'pickup_scheduled',
    current: s.status === 'ready_for_pickup',
    at: s.status === 'ready_for_pickup' ? now() : s.at,
  }));
  return clone(o);
});

on('GET', '/artist/wallet', () =>
  state.artistUnverified
    ? { ...clone(F.WALLET), buckets: F.LAKSHMI_DASHBOARD.wallet, totalEarned: 0, remainingPayments: 0, lifetimePaid: 0, lifetimeSales: 0, entries: [], defaultPayoutMethod: null, canRequestPayout: false }
    : clone(F.WALLET),
);
on('GET', '/artist/wallet/entries', (_m, _b, q) => clone(F.LEDGER.filter((e) => !q.state || e.state === q.state)));
on('POST', '/artist/payouts', () => ({
  id: `PO-${1050 + (Date.now() % 100)}`,
  artistId: 'rajesh-kumar-jha',
  artistName: 'Rajesh Kumar Jha',
  amount: F.WALLET_BUCKETS.available,
  entryIds: ['led-KS-9715'],
  orderCodes: ['KS-9715'],
  method: F.PAYOUT_METHODS[0],
  status: 'requested',
  utr: null,
  requestedAt: now(),
}));
on('GET', '/artist/payouts', () => clone(F.PAYOUTS));
on('GET', '/artist/payouts/:id', (m) => {
  const p = F.PAYOUTS.find((x) => x.id === m[1]);
  if (!p) throw notFound('Payout');
  return clone(p);
});
on('GET', '/artist/statements', () => [...F.STATEMENT_MONTHS]);
on('GET', '/artist/statements/:month', (m) => F.statementFor(m[1]));
on('GET', '/artist/statements/:month/commission-invoice', (m) => {
  const s = F.statementFor(m[1]);
  const taxable = s.commissionTotal;
  const gst = Math.round(taxable * 0.18);
  return {
    invoiceNumber: `KS-COM-${m[1]}`,
    kind: 'commission',
    issuedAt: now(),
    seller: { name: 'KalaSetu', gstin: '29AABCK0000X1Z5' },
    buyer: { name: 'Rajesh Kumar Jha' },
    period: m[1],
    lines: [{ description: 'Platform commission', quantity: 1, taxable, gstPercent: 18, gst, amount: taxable + gst }],
    taxableTotal: taxable,
    gstTotal: gst,
    total: taxable + gst,
  };
});

on('GET', '/artist/reviews', () => clone(F.RAJESH_REVIEWS));
on('POST', '/artist/reviews/:id/thanks', (m, body) => {
  const r = [...F.RAJESH_REVIEWS.items, ...F.RAJESH_REVIEWS.thankYouNotes].find((x) => x.id === m[1]);
  if (!r) throw notFound('Review');
  return { ...clone(r), artistThanks: body?.message ?? '' };
});

on('GET', '/artist/story', () => clone(state.story));
on('PUT', '/artist/story/:key', (m, body) => {
  const c = state.story.chapters.find((x) => x.key === m[1]);
  if (!c) throw notFound('Chapter');
  Object.assign(c, {
    body: body?.body ?? c.body,
    title: body?.title ?? c.title,
    guruName: body?.guruName ?? c.guruName,
    artworkId: body?.artworkId ?? c.artworkId,
    photos: body?.photos ?? c.photos,
    status: body?.body?.trim() ? (body?.publish ? 'published' : 'draft') : 'empty',
    updatedAt: now(),
  });
  const done = state.story.chapters.filter((x) => x.status === 'published').length;
  const started = state.story.chapters.filter((x) => x.status !== 'empty').length;
  state.story.chaptersDone = done;
  state.story.progressPercent = Math.round(((done + (started - done) * 0.5) / 4) * 100);
  return clone(state.story);
});

/* ---------------- dispatcher ---------------- */

export async function mockRequest(method: string, fullPath: string, body: unknown): Promise<unknown> {
  await sleep(LATENCY_MS);
  const [path, query] = parseQuery(fullPath);
  for (const [m, re, handler] of routes) {
    if (m !== method) continue;
    const match = path.match(re);
    if (match) {
      const result = handler(match, body, query);
      return result === undefined ? {} : result;
    }
  }
  throw new ApiError(404, 'mock_route_missing', `No mock for ${method} ${path}`);
}
