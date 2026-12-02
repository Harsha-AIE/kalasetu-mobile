import { ImageSourcePropType } from 'react-native';

import { API_BASE_URL } from './api';

/** Origin of the API (without the `/api/v1` suffix), used to resolve relative media URLs. */
const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1\/?$/, '');

/**
 * Bundled sample images used by the mock fixtures (DATA.md). Fixtures refer to
 * them as `mock:<key>` strings so they keep the same `string` shape as real
 * API image URLs. Always pass image values through `toImageSource()`.
 */
export const MockImages = {
  'tree-of-life': require('../../assets/mock/product_madhubani_tree.jpg'),
  'peacock-tree': require('../../assets/mock/artwork_madhubani.jpg'),
  'harvest-dance': require('../../assets/mock/product_warli_mural.jpg'),
  'gopala-in-gold': require('../../assets/mock/product_tanjore_mural.jpg'),
  'raas-leela': require('../../assets/mock/product_pattachitra_mural.jpg'),
  'artist-rajesh': require('../../assets/mock/artist_rajesh_kumar.jpg'),
  'artist-sunita': require('../../assets/mock/artist_sunita_verma.jpg'),
  'artist-priya': require('../../assets/mock/artist_priya_lakshmi.jpg'),
  'artist-amit': require('../../assets/mock/artist_amitav_ghosh.jpg'),
  'avatar-female': require('../../assets/mock/avatar_female.jpg'),
  'avatar-male': require('../../assets/mock/avatar_male.jpg'),
  hero: require('../../assets/mock/hero_background.jpg'),
  logo: require('../../assets/logo.png'),
} as const;

export type MockImageKey = keyof typeof MockImages;

export type ImageLike = ImageSourcePropType | string | null | undefined;

/** Turns an API URL, a `mock:<key>` string or a require() result into an Image source. */
export function toImageSource(src: ImageLike): ImageSourcePropType | undefined {
  if (src == null || src === '') return undefined;
  if (typeof src === 'string') {
    if (src.startsWith('mock:')) {
      const key = src.slice(5) as MockImageKey;
      return MockImages[key];
    }
    // Backend media URLs are stored relative to the API origin so they work on
    // any host/IP; resolve them against the API base URL the app already uses.
    const uri = src.startsWith('/') && !src.startsWith('//') ? `${API_ORIGIN}${src}` : src;
    return { uri };
  }
  return src;
}
