/**
 * API shapes for the apps: a re-export of shared/src/types/api.ts (owned by
 * the backend team, mirrors docs/API_CONTRACT.md). Import API types from
 * `shared/src/api`, not from types/api directly, so app-side helpers can be
 * added here without touching the contract file.
 */
export * from '../types/api';

import type { ArtistSort } from '../types/api';

/** Discover tabs (client drawing): Artists / Artworks / Top rated / Customer satisfaction. */
export type DiscoverView = 'artists' | 'artworks' | 'top_rated' | 'satisfaction';

/** Sort used by GET /public/artists for each Discover tab that lists artists. */
export const ARTIST_SORT_FOR_VIEW: Record<Exclude<DiscoverView, 'artworks'>, ArtistSort> = {
  artists: 'newest_verified',
  top_rated: 'top_rated',
  satisfaction: 'satisfaction',
};
