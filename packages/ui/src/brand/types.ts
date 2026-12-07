/**
 * The visual identity of an LMS built on this code: every slot a brand can
 * set. `planb.ts` holds Plan ₿ Academy's values; `brand.ts` is the one
 * module the app reads them from.
 */
export interface Brand {
  /** Tab title, footer, meta tags. */
  siteName: string;
  /** Horizontal logo (header, footer, modals), for light and dark backgrounds. */
  logo: { black: string; white: string };
  /** Tab icon: `main` in production (set in `index.html`), `dev` on testnet. */
  favicon: { main: string; dev: string };
  /** Every loading visual: spinners, and the full-screen mark while the app boots. */
  loadingMark: { black: string; orange: string; boot: string };
  /** Where a learner is on a progress bar: an image, a vertical line, or nothing. */
  progressMarker:
    | { kind: 'image'; src: string }
    | { kind: 'line'; color: string }
    | { kind: 'none' };
  /** Decoration in the corner of dialogs, or null for none. */
  dialogCorner: string | null;
  /**
   * The cover of a course book (the book tab): a full-bleed page in
   * these colours, soft halos, one accent, and the mark at the top.
   */
  bookCover: BookCover;
}

export interface BookCover {
  /** Page colour, edge to edge. */
  background: string;
  /** Colour of the soft halos. */
  halo: string;
  /** The one accent (course code, rule). */
  accent: string;
  /** Title and text. */
  text: string;
  /** The mark drawn at the top of the cover (URL). */
  mark: string;
}
