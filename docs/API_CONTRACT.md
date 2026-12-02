# KalaSetu API contract

The single list of every endpoint the consumer app, artist app, website and admin panel use.

- **Shapes:** request and response types are named here and defined twice, kept identical:
  - Python: `backend/app/schemas/*.py` (source of truth for validation)
  - TypeScript: `shared/src/types/api.ts` (apps); the web admin keeps its own copy in `apps/web/lib/api/types.ts`
- **Rule:** when a router changes a shape, update the schema, this file and `api.ts` in the same change.
- **Live docs:** Swagger at `http://localhost:8000/docs` shows every route below with its exact fields.
- **Status column:** **Done** = implemented in phase 1. **501** = stub that returns `501 not_implemented` until its phase-2 owner implements it.

## 1. Conventions

### Base URL and auth
- Base: `http://<host>:8000/api/v1` (apps read `EXPO_PUBLIC_API_URL`, the web reads `NEXT_PUBLIC_API_URL`).
- Send `Authorization: Bearer <accessToken>` on every authenticated call.
- Token kinds: consumer, artist and admin tokens are not interchangeable. A consumer token on an artist route returns `403 artist_only`; a user token on an admin route returns `403 admin_only`.
- Access tokens last `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` (default 24 h). On `401 token_expired`, call the matching `/refresh` once with the stored refresh token, store the new pair, and retry. On `401 session_revoked` (or a failed refresh), sign the user out.
- Refresh tokens rotate: every `/refresh` returns a new pair and the old refresh token stops working. Re-using an old one ends the session.

### Errors
Every error has one shape:
```json
{ "error": { "code": "otp_invalid", "message": "That code does not match...", "details": [{ "field": "phone", "message": "..." }] } }
```
- `message` is safe to show to the user. `details` appears only on `422 validation_error`.
- Common codes: `not_authenticated`, `token_expired`, `invalid_token`, `session_revoked`, `account_suspended`, `forbidden`, `permission_denied`, `consumer_only`, `artist_only`, `admin_only`, `artist_not_verified`, `not_found`, `conflict`, `validation_error`, `rate_limited`, `not_implemented`, `internal_error`.

### Data
- JSON fields are **camelCase**. Every document has `id` (string). Human codes sit beside ids: orders `KS-9834`, artworks `KS-A101`, tickets `SUP-2041`, certificates `KS-AC-2026-04417`. Routes that take `{order_id}`, `{ticket_id}` or `{id_or_slug}` accept the id or the code / slug.
- **Money is integer rupees.** Dates are ISO 8601 UTC strings.
- Lists are either a plain array or `Page<T>` = `{ items, total, page, pageSize }` (query `page`, `pageSize`).

### Money rules (all math in `backend/app/services/money.py`)
| Item | Rule |
|---|---|
| GST | `gstPercent` (setting, 5) **added** to the artist's price: `buyerPrice = price + gst` |
| Shipping | per artwork: `included` (fee 0) or `at_checkout`: ₹450 small / ₹600 large (longest side ≤ `smallMaxInches` = 24 in). No GST, no commission on shipping |
| Buyer total | `total = buyerPrice + shippingFee` |
| Commission | `commissionPercent` (setting, 10) of `price` only, taken **once** |
| Artist net | `artistNet = price − commission` |
| Snapshot | orders store their `PriceBreakdown` at checkout; later setting changes never alter them |
| Commission invoice | GST on commission at `commissionGstPercent` (setting, 18) |
| Rounding | half-up to whole rupees |

Buyer-facing responses use `BuyerPricing` (no commission). The public website must never show the commission rate, so `GET /public/settings` leaves it out; artists read it from `GET /artist/settings`.

### Order flow
`placed → pickup_scheduled → ready_for_pickup → in_transit → out_for_delivery → delivered → completed`, plus `damage_claim` and `cancelled`.
- Labels: Placed, Awaiting pickup, Ready for pickup, In transit, Out for delivery, Delivered, Completed (`ORDER_STATUS_LABELS`).
- Only KalaSetu ops/admin move logistics. The artist only marks `ready_for_pickup`, after the packing checklist.
- `delivered` opens the damage window (`damageWindowHours`, 48) and starts the payout hold (`payoutHoldDays`, 7). `completed` when the window closes with no claim, or a claim is rejected.

### Ledger (Raksha Ledger) and money chips
- Entry states: `on_hold → available → requested → paid`, plus `frozen` (open damage claim) and `cancelled`.
- `on_hold` has a `phase`: `awaiting_delivery` (wallet "Coming") then `hold_period` (wallet "On hold") until `holdUntil`.
- Money chips (`MoneyChip`): `held`, `released` (= available), `requested`, `paid`, `frozen`, `refunded`, `cancelled`.
- Payouts need admin approval with a UTR: `requested → paid` (or `rejected`, entries go back to `available`).

### Privacy (enforced by response shapes)
- Artists see buyer **first name + city** only (`ArtistOrder`). Never phone, email or address.
- Buyers never see artist phone or address (`ArtistPassport` has no contact fields).
- No buyer–artist messaging. Support threads are requester ↔ KalaSetu; thank-you notes are relayed.
- Admin lists mask contacts; unmasking goes through a `/reveal` endpoint that needs a reason and is audited.

### Verification gate
Artists can't create, edit or submit artwork until all 5 checks (`id_proof`, `bank`, `art_sample`, `address_proof`, `video_call`) are verified: those routes return `403 artist_not_verified`. Listing their own artworks and everything else still works.

### Uploads
`POST /storage/upload` (multipart: `file`, optional `kind`) with any consumer, artist or admin token. Returns `UploadResult.url`; send that URL in later JSON bodies.
- Images: JPEG, PNG, WebP (checked from the bytes, not the filename). PDF also for `kind=document|support`.
- Max `MAX_UPLOAD_MB` (10 MB). `kind=artwork` needs ≥ 1200 px on the long side.
- Kinds: `artwork`, `avatar`, `document`, `claim`, `support`, `review`, `packing`, `story`, `content`.

### Admin roles and permissions
Enforced on the backend by `require_permission()`; `GET /admin/me` returns `permissions[]` so the web can filter the nav. Full matrix: `GET /admin/roles`, source `backend/app/core/permissions.py`.

| Permission | super | support | sales | marketing | operations |
|---|---|---|---|---|---|
| dashboard.view, settings.view, artists.view, artworks.view | ✓ | ✓ | ✓ | ✓ | ✓ |
| analytics.view | ✓ | | ✓ | ✓ | |
| waitlist.view / waitlist.export | ✓ | | ✓ | ✓ | |
| waitlist.manage | ✓ | | | ✓ | |
| contacts.reveal | ✓ | ✓ | | | |
| artists.verify, artists.manage, artworks.review, artworks.edit, orders.manage | ✓ | | | | ✓ |
| artworks.feature, categories.manage, content.manage | ✓ | | | ✓ | |
| orders.view, escrow.view | ✓ | ✓ | ✓ | | ✓ |
| escrow.freeze, claims.decide | ✓ | ✓ | | | |
| support.manage | ✓ | ✓ | | | ✓ |
| buyers.view | ✓ | ✓ | ✓ | | |
| reviews.moderate | ✓ | ✓ | | ✓ | |
| payouts.approve, settings.manage, admins.manage, audit.view | ✓ | | | | |

### Screen codes
Consumer C1–C13 + C-SIG1, artist A1–A13 + A-SIG1, admin D1–D12, website W1–W8 (see `design-concepts/v2/kala-katha/*.html`).

## 2. Ownership

| Router file (`backend/app/api/v1/…`) | Prefix | Owner | Status |
|---|---|---|---|
| `auth.py` (mounted twice) | `/consumer/auth`, `/artist/auth` | BE-CORE | Done |
| `me.py` (mounted twice) | `/consumer/me`, `/artist/me` | BE-CORE | Done |
| `storage.py` | `/storage` | BE-CORE | Done |
| `settings.py` | `/public/settings`, `/artist/settings`, `/admin/settings` | BE-CORE | Done |
| `admin/auth.py` | `/admin/auth`, `/admin/me` | BE-CORE | Done |
| `public/catalog.py` | `/public` (home, categories, artworks, artists, certificates) | BE-CATALOG | Done |
| `consumer/wishlist.py` | `/consumer/wishlist`, `/consumer/follows` | BE-CATALOG | Done |
| `consumer/reviews.py` | `/consumer/reviews` | BE-CATALOG | Done |
| `consumer/shelf.py` | `/consumer/shelf` | BE-CATALOG | Done |
| `support.py` (mounted twice) | `/consumer/support`, `/artist/support` | BE-CATALOG | Done |
| `artist/artworks.py` | `/artist/artworks`, `/artist/categories`, `/artist/pricing` | BE-CATALOG | Done |
| `artist/verification.py` | `/artist/verification` | BE-CATALOG | Done |
| `artist/story.py` | `/artist/story` | BE-CATALOG | Done |
| `artist/reviews.py` | `/artist/reviews` | BE-CATALOG | Done |
| `consumer/payments.py` | `/consumer/checkout`, `/consumer/payments` | BE-MONEY | Done |
| `consumer/orders.py` | `/consumer/orders`, `/consumer/claims` | BE-MONEY | Done |
| `artist/orders.py` | `/artist/orders` | BE-MONEY | Done |
| `artist/wallet.py` | `/artist/dashboard`, `/artist/wallet`, `/artist/payouts`, `/artist/statements` | BE-MONEY | Done (PDF routes 501 `pdf_unavailable` until ReportLab is installed) |
| `public/webhooks.py` | `/public/webhooks` | BE-MONEY | Done |
| `services/orders.py`, `services/ledger.py`, `services/payments.py` | (service layer used by admin + dev routes; see 3.33) | BE-MONEY | Done |
| `public/site.py` | `/public` (waitlist, stats, banners, faqs, order lookup, contact) | BE-ADMIN | Done |
| `admin/*.py` except `auth.py` | `/admin/*` | BE-ADMIN | Done |
| `dev/ops.py` | `/dev/*` (ENV=dev only) | BE-ADMIN | Done |
| `seed.py` (logic in `services/seed_data.py`) | DATA.md sample data | BE-ADMIN | Done |

Admin routes change orders and money only through `services/orders.py` and `services/ledger.py` (BE-MONEY), so one place owns each transition. Every admin or ops change calls `services.audit.audit()`.

## 3. Endpoints

Auth column: **none** = public; **opt-consumer** = public, personalised with a consumer token; **consumer** / **artist** / **verified-artist** = that token; **admin:perm** = admin token holding that permission; **any** = consumer, artist or admin token.

### 3.1 `auth.py`: consumer and artist sign-in (BE-CORE, Done)
Same routes under `/consumer/auth` and `/artist/auth`. Users are unique per (phone, role): one phone can hold a consumer and an artist account.

| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| POST | `/{role}/auth/otp/request` | none | `OtpRequest` | `OtpRequestResponse` | C1, A1, W7 | Test mode sends nothing; code is `123456`. Resend cooldown 30 s; 5 sends/hour |
| POST | `/{role}/auth/otp/verify` | none | `OtpVerify` | `AuthResponse` | C1, A1, W7 | Creates the account on first verify (`isNewUser`). `needsName` → name step |
| POST | `/{role}/auth/refresh` | none | `RefreshRequest` | `TokenPair` | all | Rotates the pair |
| POST | `/{role}/auth/logout` | none | `RefreshRequest` | 204 | C13, A13 | Ends the session |
| POST | `/{role}/auth/register` | none | `PasswordRegister` | `AuthResponse` | fallback | Password sign-up; 409 `account_exists` |
| POST | `/{role}/auth/login` | none | `PasswordLogin` | `AuthResponse` | fallback | 401 `invalid_credentials` |

OTP errors: `invalid_phone` (400), `otp_invalid` (400, message says tries left), `otp_expired` (400), `otp_locked` / `otp_resend_too_soon` / `rate_limited` (429), `otp_send_failed` (502).

### 3.2 `me.py`: own profile (BE-CORE, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| GET | `/{role}/me` | consumer / artist | | `Me` | C13, A2, A13 | Artists get `artistProfile` (verification, masked payout methods, stats) |
| PATCH | `/{role}/me` | consumer / artist | `MeUpdate` | `Me` | C1 name step, C13, A1 name step, A13 | Artists may send `artistProfile` fields; `artFormId` must be an art-form category. Setting the name creates the artist slug |
| POST | `/{role}/me/password` | consumer / artist | `SetPasswordInput` | 204 | C13, A13 | Set or change the fallback password |
| GET | `/consumer/me/addresses` | consumer | | `Address[]` | C8, C13, W6 | |
| POST | `/consumer/me/addresses` | consumer | `AddressInput` | `Address[]` (201) | C8, C13, W6 | Max 10; first one is default |
| PATCH | `/consumer/me/addresses/{id}` | consumer | `AddressInput` | `Address[]` | C13 | |
| DELETE | `/consumer/me/addresses/{id}` | consumer | | `Address[]` | C13 | |
| POST | `/consumer/me/addresses/{id}/default` | consumer | | `Address[]` | C8, C13 | |
| GET | `/artist/me/payout-methods` | artist | | `PayoutMethod[]` | A9, A13 | Masked |
| POST | `/artist/me/payout-methods` | artist | `PayoutMethodInput` | `PayoutMethod[]` (201) | A2, A13 | Bank needs accountNumber + IFSC + holder; UPI needs upiId. New methods are unverified |
| DELETE | `/artist/me/payout-methods/{id}` | artist | | `PayoutMethod[]` | A13 | |
| POST | `/artist/me/payout-methods/{id}/default` | artist | | `PayoutMethod[]` | A13 | |

### 3.3 `storage.py` (BE-CORE, Done)
| Method | Path | Auth | Request | Response | Screens |
|---|---|---|---|---|---|
| POST | `/storage/upload` | any | multipart `file`, `kind` | `UploadResult` | A2, A4, A8, A-SIG1, C11, C12, A11, C13 avatar, D10 |

Errors: `not_authenticated` (401), `payload_too_large` (413), `unsupported_media_type` (415), `invalid_image`, `image_too_small`, `empty_file` (400), `storage_failed` (502).

### 3.4 `settings.py` (BE-CORE, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| GET | `/public/settings` | none | | `PublicSettings` | C7, C8, C11, W4, W6, W8 | No commission rate. Includes `otpMode`, `paymentsMode` so apps show the test hint / mock sheet |
| GET | `/artist/settings` | artist | | `ArtistSettings` | A5, A9 | Adds `commissionPercent`, `minPayoutAmount` |
| GET | `/admin/settings` | admin:settings.view | | `PlatformSettings` | D11 | |
| PUT | `/admin/settings` | admin:settings.manage | `PlatformSettingsUpdate` | `PlatformSettings` | D11 | Partial update; audited with old and new values |

### 3.5 `admin/auth.py` (BE-CORE, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| POST | `/admin/auth/login` | none | `AdminLogin` | `AdminAuthResponse` | admin login | 10 failed tries lock the account for 15 min. Audited |
| POST | `/admin/auth/refresh` | none | `RefreshRequest` | `TokenPair` | admin | |
| POST | `/admin/auth/logout` | none | `RefreshRequest` | 204 | admin | |
| GET | `/admin/me` | admin | | `AdminMe` | every D screen (nav filter) | `permissions[]` |
| POST | `/admin/me/password` | admin | `AdminPasswordChange` | 204 | admin profile | Ends all sessions. Audited |

The first super admin is created on startup from `ADMIN_BOOTSTRAP_*` when the `admins` collection is empty.

### 3.6 `public/catalog.py` (BE-CATALOG, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| GET | `/public/home` | opt-consumer | | `HomeFeed` | C2, W1, W2 | Today's story, banners, art forms, newly verified artists, featured (auto score + admin override), sponsored slot, new arrivals |
| GET | `/public/categories` | none | | `CategoryList` | C2, C3, A5, W1, W3 | Visible art forms + styles with `workCount`, mediums |
| GET | `/public/artworks` | opt-consumer | query `ArtworkQuery` | `Page<ArtworkCard>` | C3, C5, W3 | Filters: q, artForm, style, medium, minPrice/maxPrice (buyer price), size `upto_18`/`18_24`/`over_24`, region, shippingIncluded, hasMakingOf, artistId, featured, sponsored; sort `newest`/`price_asc`/`price_desc`/`popular`/`top_rated`. Discover tabs "Artworks" and "Top rated" |
| GET | `/public/artworks/{idOrSlug}` | opt-consumer | | `ArtworkDetail` | C4, W4 | Passport, making-of, certificate, trust checks, more by artist |
| GET | `/public/artists` | none | query `ArtistQuery` | `Page<ArtistCard>` | C2, C3, W1, W5 | sort `newest_verified`/`top_rated`/`most_sold`/`satisfaction`. Discover tabs "Artists", "Top rated", "Customer satisfaction" |
| GET | `/public/artists/{idOrSlug}` | opt-consumer | | `ArtistPublicProfile` | C5, W5 | Published story chapters, live + sold works, review summary, `following` |
| GET | `/public/artists/{idOrSlug}/reviews` | none | `page`, `pageSize` | `ReviewList` | C5, W5 | |
| GET | `/public/certificates/{certificateId}` | none | | `CertificateView` | QR scan, C4, C-SIG1 | |

Catalog notes: only `live` works of verified, active artists are listed (`sold` also shows on artist pages, detail and certificates). Featured = admin `featured` first, then score = artist rating × 20 + min(artist sold, 100) × 1.5 + saves × 0.5 + views × 0.02. `sponsored` honours `sponsoredUntil`. Discover "Customer satisfaction" sorts artists by a review-count-weighted rating. Storage: foreign ids (`artistId`, `buyerId`, `artworkId`, `userId`, `orderId`) are ObjectId strings.

### 3.7 `consumer/wishlist.py` (BE-CATALOG, Done)
| Method | Path | Auth | Request | Response | Screens |
|---|---|---|---|---|---|
| GET | `/consumer/wishlist` | consumer | | `WishlistView` | C6 (price-drop banner) |
| PUT | `/consumer/wishlist/{artworkId}` | consumer | | `WishlistView` | C4, C3 (heart) |
| DELETE | `/consumer/wishlist/{artworkId}` | consumer | | `WishlistView` | C6, C7 "Move to saved" |
| GET | `/consumer/follows` | consumer | | `FollowItem[]` | C13 |
| PUT | `/consumer/follows/{artistId}` | consumer | | 204 | C5 Follow |
| DELETE | `/consumer/follows/{artistId}` | consumer | | 204 | C5 |

### 3.8 `consumer/reviews.py` (BE-CATALOG, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| POST | `/consumer/reviews` | consumer | `ReviewInput` | `Review` (201) | C12 | One per delivered/completed order of the buyer (400 `order_not_delivered`, 409 `already_reviewed`). `orderId` takes the id or code. Optional Ghar Mein Kala photo and Dhanyavaad Note |
| GET | `/consumer/reviews` | consumer | | `Review[]` | C13 |

### 3.9 `consumer/shelf.py` (BE-CATALOG, Done)
| Method | Path | Auth | Request | Response | Screens |
|---|---|---|---|---|---|
| GET | `/consumer/shelf` | consumer | | `ShelfView` | C-SIG1, C13 (certificates row) |

### 3.10 `support.py`: buyer and artist tickets (BE-CATALOG, Done)
Same routes under `/consumer/support` and `/artist/support`.

| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| GET | `/{role}/support/tickets` | consumer / artist | query `status` | `SupportTicket[]` | C10, C13, A11 | Internal notes never returned |
| POST | `/{role}/support/tickets` | consumer / artist | `TicketCreate` | `SupportTicket` (201) | C3 "Ask KalaSetu to find it" (`find_request`), C5 question (`artist_question`), C10, A11 | `orderId` (id or code) must be the requester's (404 otherwise). Buyers sending `damage` get 400 `use_damage_claim` (use the order's damage-claim route) |
| GET | `/{role}/support/tickets/{idOrCode}` | consumer / artist | | `SupportTicket` | C10, A11 |
| POST | `/{role}/support/tickets/{idOrCode}/messages` | consumer / artist | `TicketMessageInput` | `SupportTicket` | C10, A11 |

### 3.11 `artist/artworks.py` (BE-CATALOG, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| POST | `/artist/pricing/preview` | artist | `PricePreviewInput` | `PriceBreakdown` | A5 "What you earn" | **Done** |
| GET | `/artist/artworks` | artist | query `status` | `ArtistArtworkList` | A3 slider, A6 | Includes counts per status tab |
| POST | `/artist/artworks` | verified-artist | `ArtworkInput` | `Artwork` (201) | A4 | Creates a draft |
| GET | `/artist/artworks/{id}` | artist | | `Artwork` | A4, A5, A6 | |
| PATCH | `/artist/artworks/{id}` | verified-artist | `ArtworkInput` | `Artwork` | A4, A5 | Only draft / edit_required / rejected; pending_review and sold → 409 `artwork_locked`. On a **live** work only `price` may change (other fields → 409 `artwork_locked`): a drop sets `previousPrice` + `priceDroppedAt` (buyer price-drop flag); a change above ±30% sends it back to `pending_review` |
| DELETE | `/artist/artworks/{id}` | verified-artist | | 204 | A6 | Draft or rejected only |
| POST | `/artist/artworks/{id}/submit` | verified-artist | | `Artwork` | A5 "Send for review" | → `pending_review`. Needs title, art form, medium, size, price, shipping and **all 4 photo roles** (front, detail, signature, making_of), plus a style category when any visible style exists; else 400 `artwork_incomplete` with `details[]`. Artists can never set `live` |
| POST | `/artist/categories/suggest` | artist | `CategorySuggestionInput` | `CategorySuggestion` (201) | A5 "Suggest a missing category" |
| GET | `/artist/categories/suggestions` | artist | | `CategorySuggestion[]` | A5 |

### 3.12 `artist/verification.py` (BE-CATALOG, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| GET | `/artist/verification` | artist | | `Verification` | A2, A3 | Check status: pending → uploaded → submitted → verified / rejected |
| PUT | `/artist/verification/checks/{check}` | artist | `VerificationCheckSubmission` | `Verification` | A2 | Uploads one section and sets it `uploaded` (still editable). check ∈ id_proof, bank, art_sample, address_proof, video_call. id_proof / bank / art_sample / address_proof each need one photo (`documents` capped to 1; 400 `documents_required` when empty); id_proof stores only `details.last4` (+ `idType`). bank uses `details.payoutMethodId` or the default payout method (400 `payout_method_required`). **Video-call request:** `details.preferredSlots` = 1–3 future ISO datetimes (400 `invalid_slots`). 409 `already_verified` / `check_already_verified` / `verification_locked` (admin desk is reviewing) |
| POST | `/artist/verification/confirm` | artist | | `Verification` | A2 | Requires every section `uploaded`/`submitted`/`verified` with its required details; sets all non-verified checks `submitted`, status `in_progress`, clears infoRequest / rejectReason. 400 `verification_incomplete` (missing sections), 409 `verification_locked` / `already_verified` |
| DELETE | `/artist/verification/checks/{check}/document` | artist | | `Verification` | A2 | Removes the single photo of a document section (id_proof / bank / art_sample / address_proof) and sets that section back to `pending`; `details` are kept. Idempotent when the section has no photo. 400 `no_documents` (video_call); 409 `already_verified` / `check_already_verified` / `verification_locked` |

### 3.13 `artist/story.py` (BE-CATALOG, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| GET | `/artist/story` | artist | | `Story` | A-SIG1, A3 progress, A13 | Always 4 chapters: roots, guru, process, signature. Text only |
| PUT | `/artist/story/{key}` | artist | `StoryChapterInput` | `Story` | A-SIG1 | |

### 3.14 `artist/reviews.py` (BE-CATALOG, Done)
| Method | Path | Auth | Request | Response | Screens |
|---|---|---|---|---|---|
| GET | `/artist/reviews` | artist | | `ArtistReviewsView` | A12 |
| POST | `/artist/reviews/{id}/thanks` | artist | `ThanksInput` | `Review` | A12 "Send thanks back through KalaSetu" |

### 3.15 `consumer/payments.py`: checkout (BE-MONEY, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| POST | `/consumer/checkout/quote` | consumer | `CheckoutQuoteInput` | `Quote` | C7, W6 | Unavailable lines flagged, not errors |
| POST | `/consumer/checkout` | consumer | `CheckoutInput` | `CheckoutSession` | C8, W6 | Reserves the artworks atomically for 15 min (`expiresAt`); a piece reserved by another buyer → `409 artwork_unavailable` (details list the artwork ids). Your own earlier unfinished checkout for the same pieces is cancelled. `provider: "mock"` → show the mock sheet |
| POST | `/consumer/payments/verify` | consumer | `PaymentVerifyInput` | `PaymentResult` | C8 → C9 | Creates one order per artwork. Mock: any `mock_pay_...` id + non-empty signature; live: HMAC-SHA256 of `order_id\|payment_id`. Idempotent (verify, webhook and `/dev/payments/{id}/succeed` share one path). A piece sold to someone else after the reservation lapsed is refunded, not ordered. Errors: `payment_verification_failed` (400), `payment_not_payable` (409) |
| POST | `/consumer/payments/{id}/cancel` | consumer | | `Payment` | C8 | Sheet closed; releases reservations |
| GET | `/consumer/payments/{id}` | consumer | | `Payment` | C9 | |

### 3.16 `consumer/orders.py` (BE-MONEY, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| GET | `/consumer/orders` | consumer | `view=active\|past`, `page`, `pageSize` | `Page<ConsumerOrder>` | Orders tab, C13 | |
| GET | `/consumer/orders/{idOrCode}` | consumer | | `ConsumerOrder` | C9, C10 | `steps` carry money chips; `canReportDamage`, `canReview` |
| GET | `/consumer/orders/{idOrCode}/invoice` | consumer | | `Invoice` | C10, C13 | GST purchase invoice |
| GET | `/consumer/orders/{idOrCode}/invoice/pdf` | consumer | | PDF | C10, C13 | 501 `pdf_unavailable` until ReportLab is installed |
| POST | `/consumer/orders/{idOrCode}/damage-claim` | consumer | `DamageClaimInput` | `DamageClaim` (201) | C11 | Within the damage window only; 1–3 photos. Opens an urgent ticket, freezes the ledger entry. Errors: `not_delivered`, `damage_window_closed` (400), `claim_exists` (409) |
| GET | `/consumer/claims/{id}` | consumer | | `DamageClaim` | C10, C11 | |

### 3.17 `artist/orders.py` (BE-MONEY, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| GET | `/artist/orders` | artist | `tab=pickup\|in_transit\|completed\|other` | `ArtistOrderList` | A3, A7 | Buyer first name + city only |
| GET | `/artist/orders/{idOrCode}` | artist | | `ArtistOrder` | A8 | Pickup window and code |
| PUT | `/artist/orders/{idOrCode}/packing` | artist | `PackingUpdate` | `ArtistOrder` | A8 | Photos: upload with `kind=packing`; `photosTaken` needs ≥ 3 photos. Only while `placed` / `pickup_scheduled` (`409 packing_closed`) |
| POST | `/artist/orders/{idOrCode}/ready` | artist | | `ArtistOrder` | A8 "Ready for pickup" | Only from `pickup_scheduled` (`409 invalid_transition`) with the checklist complete (`400 packing_incomplete`) |

### 3.18 `artist/wallet.py`: dashboard, wallet, payouts, statements (BE-MONEY, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| GET | `/artist/dashboard` | artist | | `ArtistDashboard` | A3 | Tiles, today's pickup, wallet (Total earned, Remaining payments + 4 buckets), story progress, recent orders, artwork slider |
| GET | `/artist/wallet` | artist | | `Wallet` | A9 | Releases due holds first. `payoutBlockedReason`: `nothing_available` / `payout_already_requested` / `no_payout_method` / `below_min_payout`. `nextReleaseAt` + `nextReleaseAmount` = earliest hold release |
| GET | `/artist/wallet/entries` | artist | query `state` | `LedgerEntry[]` | A9, A6 sold tab | |
| POST | `/artist/payouts` | artist | `PayoutRequestInput` | `Payout` (201) | A9 "Request payout" | All available entries; default payout method. Atomic per entry (no double withdrawal). Errors: `nothing_available`, `no_payout_method`, `payout_method_not_found`, `below_min_payout` (400), `payout_already_requested` (409) |
| GET | `/artist/payouts` | artist | | `Payout[]` | A10 | With UTR |
| GET | `/artist/payouts/{id}` | artist | | `Payout` | A10 receipt | |
| GET | `/artist/payouts/{id}/receipt.pdf` | artist | | PDF | A10 downloads | 501 `pdf_unavailable` until ReportLab is installed |
| GET | `/artist/statements` | artist | | `string[]` (`YYYY-MM`) | A10 month chips | |
| GET | `/artist/statements/{month}` | artist | | `Statement` | A10 | Sales = orders delivered in the month (India time); paid = payouts approved in the month. `downloads[].url` is relative to `/api/v1`: the PDF routes when PDFs are enabled, otherwise the JSON routes |
| GET | `/artist/statements/{month}/pdf` | artist | | PDF | A10 downloads | 501 `pdf_unavailable` until ReportLab is installed |
| GET | `/artist/statements/{month}/commission-invoice` | artist | | `Invoice` | A10 downloads | Taxable = commission, GST at `commissionGstPercent`. Stable invoice number per artist + month |
| GET | `/artist/statements/{month}/commission-invoice/pdf` | artist | | PDF | A10 downloads | 501 `pdf_unavailable` until ReportLab is installed |

### 3.19 `public/webhooks.py` (BE-MONEY, Done)
| Method | Path | Auth | Request | Response | Notes |
|---|---|---|---|---|---|
| POST | `/public/webhooks/razorpay` | `X-Razorpay-Signature` (HMAC-SHA256 of the raw body, `RAZORPAY_WEBHOOK_SECRET`) | raw Razorpay event | `OkResponse` | payment.captured / order.paid / payment.failed / refund.processed / refund.failed. Bad or missing signature → `400 invalid_signature`. Each `X-Razorpay-Event-Id` is processed once (`webhook_events` collection) |

### 3.20 `public/site.py` (BE-ADMIN, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| POST | `/public/waitlist` | none | `WaitlistInput` | `WaitlistJoined` (201) | W1, W2 | Idempotent per (email, type): a repeat answers 200 with `alreadyJoined: true`. 10 per IP per 10 min (`429 rate_limited`) |
| GET | `/public/waitlist/stats` | none | | `WaitlistStats` | W1 "248 people waiting" | |
| GET | `/public/stats` | none | | `PublicStats` | W1, W3 "View all 128" | |
| GET | `/public/banners` | none | `placement` | `Banner[]` | W1, C2 | Live only |
| GET | `/public/faqs` | none | `audience` | `Faq[]` | W1, W8 | |
| GET | `/public/orders/lookup` | none | `code`, `phone` | `OrderLookup` | W8 "Where is my money?" | Needs code + buyer phone (last 4 is enough). Wrong code and wrong phone give the same `404 not_found`. 20 per IP per 10 min |
| POST | `/public/support/contact` | none | `GuestContactInput` | `SupportTicket` (201) | W8 contact form | Guest ticket (`requesterType: guest`; `orderCode` stored as text, never linked). 5 per IP per 10 min |

### 3.21 `admin/dashboard.py` (BE-ADMIN, Done)
| Method | Path | Auth | Request | Response | Screens |
|---|---|---|---|---|---|
| GET | `/admin/dashboard` | admin:dashboard.view | | `AdminDashboard` | D1 (KPIs, needs attention, pipeline, waitlist + sales charts, nav badges) |
| GET | `/admin/reports/sales` | admin:analytics.view | `from`, `to` | `SalesReport` | D1 sales analytics |
| GET | `/admin/reports/gst` | admin:analytics.view | `month` | `Invoice[]` | GST reporting |

### 3.22 `admin/waitlist.py` (BE-ADMIN, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| GET | `/admin/waitlist` | admin:waitlist.view | `type`, `status`, `state`, `q`, `from`, `to`, `page`, `pageSize` | `WaitlistPage` | D2 | Contacts masked |
| GET | `/admin/waitlist/export.csv` | admin:waitlist.export | `type`, `status`, `ids` | CSV | D2 Export | Audited. Full contacts only for roles with `contacts.reveal`; others get masked values |
| PATCH | `/admin/waitlist/{id}` | admin:waitlist.manage | `WaitlistStatusUpdate` | `WaitlistEntry` | D2 | |
| POST | `/admin/waitlist/bulk` | admin:waitlist.manage | `WaitlistBulkUpdate` | `OkResponse` | D2 "Mark as contacted" | |
| POST | `/admin/waitlist/{id}/reveal` | admin:contacts.reveal | `RevealInput` | `RevealedContact` | D2 | Audited |

### 3.23 `admin/artists.py`: Verification Desk and artists (BE-ADMIN, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| GET | `/admin/verification/queue` | admin:artists.verify | | `VerificationQueueItem[]` | D3 queue, D1 | Oldest first |
| GET | `/admin/verification/{artistId}` | admin:artists.verify | | `VerificationDesk` | D3 | |
| PUT | `/admin/verification/{artistId}/checks/{check}` | admin:artists.verify | `VerificationCheckDecision` | `VerificationDesk` | D3 checklist | Audited |
| POST | `/admin/verification/{artistId}/lock` | admin:artists.verify | | `VerificationDesk` | D3 "Start verifying" | Sets `verification.underReview`; the artist cannot edit until unlocked / a final decision. Audited |
| POST | `/admin/verification/{artistId}/unlock` | admin:artists.verify | | `VerificationDesk` | D3 | Clears `underReview`; editing allowed again. Audited |
| POST | `/admin/verification/{artistId}/approve` | admin:artists.verify | | `VerificationDesk` | D3 "Approve and issue Passport" | Needs 5/5. Clears `underReview`. Audited |
| POST | `/admin/verification/{artistId}/request-info` | admin:artists.verify | `VerificationInfoRequest` | `VerificationDesk` | D3 | Clears `underReview`. Audited |
| POST | `/admin/verification/{artistId}/reject` | admin:artists.verify | `ReasonInput` | `VerificationDesk` | D3 | Clears `underReview`. Audited |
| GET | `/admin/artists` | admin:artists.view | `verification`, `status`, `q`, `page`, `pageSize` | `Page<AdminArtistRow>` | D3, D4 | |
| GET | `/admin/artists/{id}` | admin:artists.view | | `VerificationDesk` | D3 | |
| PATCH | `/admin/artists/{id}` | admin:artists.view (+ artworks.feature for featured/sponsored, artists.manage for status) | `AdminArtistUpdate` | `AdminArtistRow` | D4, D10 | Sponsored artists. Audited |
| POST | `/admin/artists/{id}/reveal` | admin:contacts.reveal | `RevealInput` | `RevealedContact` | D3 | Audited |
| POST | `/admin/artists/{id}/remind` | admin:artists.verify | query `check` | `OkResponse` | D3 "Send reminder" | Stores `remindedAt` on the check and audits it (no SMS/push channel yet) |

### 3.24 `admin/artworks.py` (BE-ADMIN, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| GET | `/admin/artworks` | admin:artworks.view | `status`, `artForm` (id or name), `artistId`, `flagged`, `q`, `page`, `pageSize` | `Page<Artwork>` | D4 | With `priceSanity` (price per sq in vs live works of the same art form: `check_price` above 5x or under 20% of the median) |
| GET | `/admin/artworks/{id}` | admin:artworks.view | | `Artwork` | D4 | |
| PATCH | `/admin/artworks/{id}` | admin:artworks.edit | `ArtworkInput` | `Artwork` | D4 Edit | Audited old/new |
| POST | `/admin/artworks/{id}/approve` | admin:artworks.review | | `Artwork` | D4, D1 | → live, issues certificate |
| POST | `/admin/artworks/{id}/request-edit` | admin:artworks.review | `NoteInput` | `Artwork` | D4 | → edit_required |
| POST | `/admin/artworks/{id}/reject` | admin:artworks.review | `NoteInput` | `Artwork` | D4 | → rejected |
| POST | `/admin/artworks/{id}/unpublish` | admin:artworks.review | `NoteInput` | `Artwork` | D4 | live → edit_required |
| PATCH | `/admin/artworks/{id}/flags` | admin:artworks.feature | `ArtworkFlags` | `Artwork` | D4, D10 | Featured override, sponsored |

### 3.25 `admin/orders.py`: orders and damage claims (BE-ADMIN, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| GET | `/admin/orders` | admin:orders.view | `status`, `money` (ledger state), `q`, `from`, `to`, `page`, `pageSize` | `Page<Order>` | D5 | |
| GET | `/admin/orders/export.csv` | admin:orders.view | `status`, `from`, `to` | CSV | D5 Export | |
| GET | `/admin/orders/{idOrCode}` | admin:orders.view | | `AdminOrderDetail` | D6 | Order + ledger + claim + audit trail |
| POST | `/admin/orders/{idOrCode}/pickup` | admin:orders.manage | `PickupSchedule` | `Order` | D6, D1 | → pickup_scheduled, generates the Pickup Code |
| POST | `/admin/orders/{idOrCode}/status` | admin:orders.manage | `OrderStatusUpdate` | `Order` | D6 | Logistics moves |
| POST | `/admin/orders/{idOrCode}/cancel` | admin:orders.manage | `OrderCancel` | `Order` | D6 | Refund + cancel ledger entry |
| GET | `/admin/orders/{idOrCode}/invoice` | admin:orders.view | | `Invoice` | D6 | |
| GET | `/admin/claims` | admin:orders.view | `status` | `DamageClaim[]` | D6, D8 | |
| GET | `/admin/claims/{id}` | admin:orders.view | | `DamageClaim` | D6 | |
| POST | `/admin/claims/{id}/decide` | admin:claims.decide | `ClaimDecision` | `DamageClaim` | D6 "Approve claim and refund" / "Reject claim and release" | Note required. Audited |

### 3.26 `admin/escrow.py`: Raksha Ledger and payouts (BE-ADMIN, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| GET | `/admin/escrow/summary` | admin:escrow.view | | `EscrowSummary` | D7, D1 | |
| GET | `/admin/escrow/entries` | admin:escrow.view | `state`, `artistId`, `page`, `pageSize` | `Page<LedgerEntry>` | D7 | |
| POST | `/admin/escrow/entries/{id}/freeze` | admin:escrow.freeze | `ReasonInput` | `LedgerEntry` | D6, D7 | Audited |
| POST | `/admin/escrow/entries/{id}/release` | admin:escrow.freeze | `ReasonInput` | `LedgerEntry` | D6, D7 | Unfreeze. Audited |
| GET | `/admin/payouts` | admin:escrow.view | `status` (default requested) | `Payout[]` | D7, D1 | |
| POST | `/admin/payouts/{id}/approve` | admin:payouts.approve | `PayoutApprove` | `Payout` | D7 | UTR required → paid. Audited |
| POST | `/admin/payouts/{id}/reject` | admin:payouts.approve | `ReasonInput` | `Payout` | D7 | Audited |

### 3.27 `admin/support.py` (BE-ADMIN, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| GET | `/admin/support/tickets` | admin:support.manage | `status`, `priority`, `category`, `q`, `page`, `pageSize` | `TicketList` | D8, D1 | Counts for the filter chips |
| GET | `/admin/support/tickets/{idOrCode}` | admin:support.manage | | `SupportTicket` | D8 | Includes internal notes |
| POST | `/admin/support/tickets/{idOrCode}/messages` | admin:support.manage | `AdminTicketMessageInput` | `SupportTicket` | D8 reply / internal note | Sent as KalaSetu support |
| PATCH | `/admin/support/tickets/{idOrCode}` | admin:support.manage | `TicketUpdate` | `SupportTicket` | D8 | Audited |

### 3.28 `admin/buyers.py` (BE-ADMIN, Done)
| Method | Path | Auth | Request | Response | Screens |
|---|---|---|---|---|---|
| GET | `/admin/buyers` | admin:buyers.view | `q`, `status`, `withOrders`, `page`, `pageSize` | `Page<AdminBuyerRow>` | D9 |
| GET | `/admin/buyers/{id}` | admin:buyers.view | | `AdminBuyerDetail` | D9 side panel |
| POST | `/admin/buyers/{id}/reveal` | admin:contacts.reveal | `RevealInput` | `RevealedContact` | D9 (audited) |

### 3.29 `admin/content.py`: categories, suggestions, banners, FAQs, reviews (BE-ADMIN, Done)
| Method | Path | Auth | Request | Response | Screens |
|---|---|---|---|---|---|
| GET | `/admin/categories` | admin:categories.manage | `kind` | `Category[]` | D10 |
| POST | `/admin/categories` | admin:categories.manage | `CategoryInput` | `Category` (201) | D10 Add |
| PATCH | `/admin/categories/{id}` | admin:categories.manage | `CategoryUpdate` | `Category` | D10 show/hide, rename |
| DELETE | `/admin/categories/{id}` | admin:categories.manage | | 204 | D10 |
| POST | `/admin/categories/reorder` | admin:categories.manage | `CategoryReorder` | `Category[]` | D10 drag order |
| GET | `/admin/category-suggestions` | admin:categories.manage | `status` | `CategorySuggestion[]` | D10 |
| POST | `/admin/category-suggestions/{id}/approve` | admin:categories.manage | | `CategorySuggestion` | D10 |
| POST | `/admin/category-suggestions/{id}/reject` | admin:categories.manage | `NoteInput` | `CategorySuggestion` | D10 |
| GET | `/admin/banners` | admin:content.manage | `placement` | `Banner[]` | D10 |
| POST | `/admin/banners` | admin:content.manage | `BannerInput` | `Banner` (201) | D10 Save draft |
| PATCH | `/admin/banners/{id}` | admin:content.manage | `BannerUpdate` | `Banner` | D10 |
| POST | `/admin/banners/{id}/publish` | admin:content.manage | | `Banner` | D10 Publish (audited) |
| POST | `/admin/banners/{id}/unpublish` | admin:content.manage | | `Banner` | D10 |
| DELETE | `/admin/banners/{id}` | admin:content.manage | | 204 | D10 |
| GET | `/admin/faqs` | admin:content.manage | | `Faq[]` | D10 |
| POST | `/admin/faqs` | admin:content.manage | `FaqInput` | `Faq` (201) | D10 |
| PATCH | `/admin/faqs/{id}` | admin:content.manage | `FaqUpdate` | `Faq` | D10 |
| DELETE | `/admin/faqs/{id}` | admin:content.manage | | 204 | D10 |
| GET | `/admin/reviews` | admin:reviews.moderate | `status` | `Review[]` | D10 |
| PATCH | `/admin/reviews/{id}` | admin:reviews.moderate | `ReviewModeration` | `Review` | D10 hide/show |

### 3.30 `admin/roles.py`: admins, roles, audit log (BE-ADMIN, Done)
| Method | Path | Auth | Request | Response | Screens | Notes |
|---|---|---|---|---|---|---|
| GET | `/admin/roles` | admin | | `RolesMatrix` | D12 matrix | **Done** |
| GET | `/admin/admins` | admin:admins.manage | | `Admin[]` | D12 | |
| GET | `/admin/admins/assignable` | admin:support.manage | | `Admin[]` | D8 assignee picker | Active admins whose role has support.manage |
| POST | `/admin/admins` | admin:admins.manage | `AdminCreate` | `Admin` (201) | D12 Invite | Audited |
| PATCH | `/admin/admins/{id}` | admin:admins.manage | `AdminUpdate` | `Admin` | D12 | Audited; can't demote the last super admin |
| POST | `/admin/admins/{id}/reset-password` | admin:admins.manage | `AdminPasswordReset` | 204 | D12 | Audited |
| GET | `/admin/audit` | admin:audit.view | `q`, `actorId`, `role`, `area`, `entityType`, `entityId`, `from`, `to`, `page`, `pageSize` | `Page<AuditEntry>` | D12, D6 trail | Append-only, newest first |
| GET | `/admin/audit/export.csv` | admin:audit.view | `from`, `to` | CSV | D12 Export | |

### 3.31 `dev/ops.py`: dev shortcuts (BE-ADMIN, Done; ENV=dev only, no auth)
Each shortcut calls the same services as the admin routes (actor "System", audited). Responses are `DevResult` = `OkResponse` + `message`, `status`. Orders take id or code, artworks id / code / slug, artists id / slug / phone, tickets id or code, ledger entries entry id / order id / order code.

| Method | Path | Request | Response | Use |
|---|---|---|---|---|
| GET | `/dev/overview` | | object | Orders with ledger state, artworks in review, artists awaiting verification, payout requests, open tickets, unpaid payments |
| POST | `/dev/jobs/run` | | `{ [job]: count }` | Run hold release + order completion now |
| POST | `/dev/orders/{idOrCode}/pickup` | `{ windowStart?, windowEnd?, partner? }` | `DevResult` | Schedule pickup (default tomorrow 10 am to 1 pm IST) |
| POST | `/dev/orders/{idOrCode}/advance` | `{ to?, note? }` | `DevResult` | Move an order one step (or to `to`) |
| POST | `/dev/orders/{idOrCode}/deliver` | | `DevResult` | Mark delivered (applies the steps before it; starts the hold and damage window) |
| POST | `/dev/ledger/{ref}/release` | | `DevResult` | Fast-forward the hold: delivered entry → available |
| POST | `/dev/artists/{ref}/verify` | | `DevResult` | Mark all 5 checks verified and approve |
| POST | `/dev/artworks/{ref}/approve` | | `DevResult` | pending_review → live (issues the certificate) |
| POST | `/dev/payouts/{id}/approve` | `{ utr? }` | `DevResult` | Approve a payout (UTR generated when omitted) |
| POST | `/dev/tickets/{idOrCode}/reply` | `{ body?, internal? }` | `DevResult` | Reply as KalaSetu support |
| POST | `/dev/payments/{id}/succeed` | | `DevResult` | Complete a mock payment (creates its orders) |
| POST | `/dev/seed` | `{ reset }` | `DevResult` | Load DATA.md sample data (same code as `seed.py`) |

### 3.32 System
| Method | Path | Response |
|---|---|---|
| GET | `/health` (no `/api/v1` prefix) | `{ status: "ok" \| "degraded", env, database }` |
| GET | `/uploads/{key}` | Local uploads (only when R2 is not configured) |

### 3.33 Money service layer (BE-MONEY) for admin and dev routes
Admin and dev routers change orders and money only through these. All are `async`, take `db` first, raise `AppError` (clean 4xx) on invalid moves, and audit every change (`actor=None` = System). `order_ref` / `ref` accept an id or a human code.

`app/services/orders.py`
- `get_order_doc(db, order_ref) -> dict`, `order_view(db, order) -> Order` (admin), `consumer_order_view(db, order)`, `artist_order_view(order, entry)`, `build_steps(order, entry, claim=None)`
- `advance_status(db, order_ref, to_status | None, actor, note=None, at=None, expected_delivery_at=None) -> dict`: forward only; skipped steps are applied in order; `delivered` starts the hold; `completed` is refused while the damage window is open; `cancelled` delegates to `cancel_order`
- `schedule_pickup(db, order_ref, window_start, window_end, actor, partner=None, tracking_id=None) -> dict`: `placed → pickup_scheduled` + Pickup Code; reschedules when already scheduled/ready
- `cancel_order(db, order_ref, reason, refund, actor) -> dict`: before delivery only; refunds the line total, cancels the entry, relists the artwork
- `open_damage_claim(db, order_ref, buyer, description, photo_urls) -> dict`, `decide_claim(db, claim_id, "approve"|"reject", note, actor) -> dict`, `get_claim_doc`, `claim_view`, `list_claims(db, status=None)`
- `purchase_invoice(db, order) -> Invoice`, `complete_due_orders(db, order_id=None) -> int` (job)

`app/services/ledger.py`
- `find_entry(db, ref)`, `entry_for_order(db, order_id)`, `entry_view(doc)`, `payout_view(doc)`
- `freeze_entry(db, ref, claim_id, actor, reason)`, `unfreeze_entry(db, ref, actor, reason)`, `cancel_entry(db, ref, actor, reason)`, `release_entry_now(db, ref, actor=None, reason=...)` (dev: skip the hold)
- `approve_payout(db, payout_id, utr, actor)`, `reject_payout(db, payout_id, reason, actor)`, `list_payouts(db, artist_id=None, status=None) -> list[Payout]`, `get_payout_doc`
- `escrow_summary(db) -> EscrowSummary`, `list_entries_page(db, state, artist_id, page, page_size) -> (items, total)`, `release_due_entries(db, artist_id=None, order_id=None) -> int` (job)

`app/services/payments.py`
- `finalize_payment(db, payment_id, provider_payment_id=None, method=None, source="dev", actor=None) -> (payment, orders)` (for `/dev/payments/{id}/succeed`), `payment_view(doc)`, `refund(db, payment_id, amount, reason=..., order_id=...)`

## 4. Collections

`users`, `sessions`, `otp_codes`, `admins`, `artworks`, `categories`, `category_suggestions`, `orders`, `payments`, `ledger_entries`, `payouts`, `damage_claims`, `support_tickets`, `reviews`, `wishlist`, `follows`, `story_chapters`, `waitlist`, `banners`, `faqs`, `audit_log`, `invoices` (stable commission invoice numbers), `webhook_events` (Razorpay idempotency), `settings` (one doc, `_id: "platform"`), `counters` (human codes). Indexes are declared in `backend/app/core/database.py` and created on startup.
