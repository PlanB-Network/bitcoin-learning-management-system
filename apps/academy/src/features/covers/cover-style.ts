/**
 * How book and film covers look on resource cards (`features.coverStyle`),
 * read by `ResourceCard`.
 *
 * `'square'` is Plan ₿ Academy's: the image fitted in a square with a thin
 * border, its title on hover. `'book'`: the cover in its own shape like a
 * real book or poster, a light shadow, no frame, title and author always
 * shown under it (`book-cover-card.tsx`). Only books and films: podcast,
 * channel and newsletter logos stay square.
 */
import { academy } from '../../brands/academy.ts';
import type { Features } from '../../brands/schema.ts';

/** True for the cover of a book or a film (its image lives under those resources). */
export const isCoverImage = (imageSrc: string | null | undefined): boolean =>
  Boolean(imageSrc && /(^|\/)resources\/(books|movies)\//.test(imageSrc));

/** True when this card draws a book-shaped cover. */
export const usesBookCover = (
  imageSrc: string | null | undefined,
  features: Pick<Features, 'coverStyle'> = academy.features,
): boolean => features.coverStyle === 'book' && isCoverImage(imageSrc);
