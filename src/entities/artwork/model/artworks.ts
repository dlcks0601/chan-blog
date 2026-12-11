/** Collection 에 걸리는 작품 한 점. 작품마다 페이지는 따로 만든다(/collection/[slug]). */
export interface Artwork {
  slug: string;
  title: string;
  medium: string;
  year: number;
}

/** 최근에 만든 작품부터 — 새 작품은 맨 앞에 넣는다. */
export const ARTWORKS = [
  {
    slug: 'type',
    title: 'type',
    medium: 'Typeface, three weights',
    year: 2026,
  },
  {
    slug: 'card',
    title: 'card',
    medium: 'White cotton paper, blind emboss',
    year: 2026,
  },
  { slug: 'duo', title: 'duo', medium: 'WebGL, motion', year: 2026 },
] as const satisfies readonly Artwork[];

export type ArtworkSlug = (typeof ARTWORKS)[number]['slug'];

export function getArtwork(slug: ArtworkSlug): Artwork {
  return ARTWORKS.find(artwork => artwork.slug === slug)!;
}
