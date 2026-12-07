/**
 * The brand: the ONE module every visual identity slot is read from (logo,
 * tab icon and title, loading mark, progress marker, dialog corner).
 *
 * As written, it is Plan ₿ Academy. An app with its own brand replaces this
 * module at build time with its options; each slot it leaves out keeps the
 * Plan ₿ Academy value (academy: `apps/academy/brand.vite.ts`, from the
 * `identity` of `apps/academy/src/brands/<id>/config.ts`).
 */
import {
  bookCover,
  dialogCorner,
  favicon,
  loadingMark,
  logo,
  progressMarker,
  siteName,
} from './planb.ts';
import type { Brand } from './types.ts';

export type { BookCover, Brand } from './types.ts';

export const brand: Brand = {
  siteName,
  logo,
  favicon,
  loadingMark,
  progressMarker,
  dialogCorner,
  bookCover,
};
