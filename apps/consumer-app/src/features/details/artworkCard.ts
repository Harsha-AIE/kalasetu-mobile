import type { ArtworkCard, ArtworkDetail } from '../../../../../shared/src/api';

/** Keeps only the ArtworkCard fields, so the persisted cart stays small. */
export const toArtworkCard = (d: ArtworkDetail | ArtworkCard): ArtworkCard => ({
  id: d.id,
  code: d.code,
  slug: d.slug,
  title: d.title,
  tagline: d.tagline,
  artistId: d.artistId,
  artistSlug: d.artistSlug,
  artistName: d.artistName,
  artistPlace: d.artistPlace,
  artistVerified: d.artistVerified,
  artForm: d.artForm,
  widthIn: d.widthIn,
  heightIn: d.heightIn,
  imageUrl: d.imageUrl,
  pricing: d.pricing,
  priceDropped: d.priceDropped,
  status: d.status,
  hasMakingOf: d.hasMakingOf,
  featured: d.featured,
  sponsored: d.sponsored,
  rating: d.rating,
  saved: d.saved,
});
