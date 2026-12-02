/**
 * Pure filter + sort logic for the artist's artwork gallery (A6/A3). Kept as a
 * standalone function so it is easy to reuse and test.
 */
import type { Artwork } from '../../../../../shared/src/api';

export type StockFilter = 'all' | 'in_stock' | 'sold';
export type GallerySort = 'newest' | 'price_asc' | 'price_desc' | 'views';

export interface GalleryFilters {
  /** Art form names (multi-select). */
  categories: string[];
  priceMin?: number | null;
  priceMax?: number | null;
  stock: StockFilter;
}

export const emptyFilters = (): GalleryFilters => ({ categories: [], priceMin: null, priceMax: null, stock: 'all' });

/** How many filter groups are active (used for the Filter button badge). */
export const activeFilterCount = (f: GalleryFilters): number =>
  (f.categories.length ? 1 : 0) + (f.priceMin != null || f.priceMax != null ? 1 : 0) + (f.stock !== 'all' ? 1 : 0);

const priceOf = (a: Artwork) => a.price ?? Number.MAX_SAFE_INTEGER;

/** Filters `items` by `filters`, then sorts by `sort`. Never mutates the input. */
export function applyFilters(items: Artwork[], filters: GalleryFilters, sort: GallerySort): Artwork[] {
  const out = items.filter((a) => {
    if (filters.categories.length && !filters.categories.includes(a.artForm ?? '')) return false;
    if (filters.priceMin != null && priceOf(a) < filters.priceMin) return false;
    if (filters.priceMax != null && priceOf(a) > filters.priceMax) return false;
    if (filters.stock === 'in_stock' && a.status === 'sold') return false;
    if (filters.stock === 'sold' && a.status !== 'sold') return false;
    return true;
  });

  switch (sort) {
    case 'newest':
      return out.slice().sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
    case 'price_asc':
      return out.slice().sort((a, b) => priceOf(a) - priceOf(b));
    case 'price_desc':
      return out.slice().sort((a, b) => priceOf(b) - priceOf(a));
    case 'views':
      return out.slice().sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
    default:
      return out.slice();
  }
}
