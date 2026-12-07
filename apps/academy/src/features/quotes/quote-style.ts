/**
 * The book quote (`features.quoteStyle: 'book'`), read by the shared
 * `BlockquoteRenderer` (courses, tutorials, conferences, glossary,
 * presentations); `'planb'` keeps Plan ₿ Academy's quote, centred between
 * big quote marks.
 *
 * The quote of the course book (`../book/book/styles.ts`): a 4px bar in the
 * accent on the left, padding 10px 16px, a light tint of the accent behind,
 * #444 italic text, left-aligned. The accent is the academy's
 * (`identity.bookCover.accent`, else Plan ₿'s orange), the tint is derived
 * from it, and the dark mode keeps it readable.
 */
import type { CSSProperties } from 'react';

import { academy } from '../../brands/academy.ts';
import type { Identity } from '../../brands/schema.ts';

const PLANB_ORANGE = '#ff5c00';

/**
 * The accent of the quote bar: the book cover's, else the academy's colour,
 * else Plan ₿'s orange.
 */
export const quoteAccent = (
  identity: Pick<Identity, 'bookCover' | 'accent'> = academy.identity,
): string => identity.bookCover?.accent ?? identity.accent ?? PLANB_ORANGE;

/**
 * The book quote's box. Light: the book's values (#ff5c00 at 5 % on white
 * is the book's #fef7f2). Dark: the same bar on a deeper tint, light text.
 */
export const bookQuoteStyle = (
  mode: 'light' | 'dark',
  accent: string = quoteAccent(),
): CSSProperties => ({
  borderLeft: `4px solid ${accent}`,
  padding: '10px 16px',
  margin: '14px 0',
  background:
    mode === 'dark'
      ? `color-mix(in srgb, ${accent} 16%, #1a1a1a)`
      : `color-mix(in srgb, ${accent} 5%, #ffffff)`,
  color: mode === 'dark' ? '#e5e5e5' : '#444444',
  fontStyle: 'italic',
  textAlign: 'left',
});
