/**
 * Turning the pages of the book, as a reader would. Pages are numbered
 * from 1. Two facing pages work like a printed book: the cover
 * alone on the right, then 2–3, 4–5… One page at a time on a phone held
 * upright. Pure functions: the viewer keeps only the current page.
 */

export type Spread = readonly [left: number | null, right: number | null];

/** Two facing pages when the room is wider than tall, else one. */
export const showsTwoPages = (width: number, height: number): boolean =>
  width > height;

/** The pages shown with page `page` in view. */
export const viewOf = (page: number, total: number, two: boolean): Spread => {
  const p = clamp(page, total);
  if (!two) return [p, null];
  if (p === 1) return [null, 1];
  const left = p % 2 === 0 ? p : p - 1;
  return [left, left + 1 <= total ? left + 1 : null];
};

/** The first page of the next view (the same page at the end). */
export const nextPage = (page: number, total: number, two: boolean): number => {
  const [left, right] = viewOf(page, total, two);
  const last = right ?? left ?? 1;
  return last >= total ? firstOf(page, total, two) : last + 1;
};

/** The first page of the previous view (the same page at the start). */
export const prevPage = (page: number, total: number, two: boolean): number => {
  const first = firstOf(page, total, two);
  if (first <= 1) return first;
  return firstOf(first - 1, total, two);
};

/** "4–5 / 68", "1 / 68". */
export const counterLabel = (view: Spread, total: number): string => {
  const shown = view.filter((p): p is number => p !== null);
  if (shown.length === 0) return `0 / ${total}`;
  const range =
    shown.length === 1
      ? `${shown[0]}`
      : `${shown[0]}–${shown[shown.length - 1]}`;
  return `${range} / ${total}`;
};

/** Which way a swipe turns: -1 back, 1 forward, 0 not a swipe. */
export const swipeDirection = (
  dx: number,
  dy: number,
  min = 50,
): -1 | 0 | 1 => {
  if (Math.abs(dx) < min || Math.abs(dx) < Math.abs(dy) * 1.5) return 0;
  return dx < 0 ? 1 : -1;
};

/** The scale that fits `pages` sheets of `pageW`×`pageH` side by side. */
export const fitScale = (
  width: number,
  height: number,
  pages: number,
  pageW: number,
  pageH: number,
  max = 1.25,
): number =>
  Math.max(0.05, Math.min(width / (pageW * pages), height / pageH, max));

const clamp = (page: number, total: number) =>
  Math.min(Math.max(1, Math.round(page) || 1), Math.max(1, total));

const firstOf = (page: number, total: number, two: boolean): number => {
  const [left, right] = viewOf(page, total, two);
  return left ?? right ?? 1;
};

/**
 * Room to lay the pages out so the book sits in the middle of the window,
 * not of its column (the app's sidebar pushes the column right): the widest
 * band centred on the window that stays inside the column, and how far that
 * band's centre is from the column's. When the window's middle is too close
 * to an edge of the column (less than `minShare` of it left), the column's
 * own centre is used.
 */
export const centredBand = (
  columnLeft: number,
  columnWidth: number,
  windowWidth: number,
  minShare = 0.6,
): { width: number; shift: number } => {
  const middle = windowWidth / 2;
  const half = Math.min(middle - columnLeft, columnLeft + columnWidth - middle);
  if (half * 2 < columnWidth * minShare)
    return { width: columnWidth, shift: 0 };
  return {
    width: half * 2,
    shift: middle - (columnLeft + columnWidth / 2),
  };
};

/** The two ways to read: facing pages turned one view at a time, or every page under the other. */
export type ViewMode = 'book' | 'scroll';

/** What the reader's toolbar shows for page `page` in view. */
export interface ReaderView {
  view: Spread;
  /** "4–5 / 68"; "12 / 68" when scrolling. */
  counter: string;
  canPrevious: boolean;
  canNext: boolean;
}

/** The pages in view and the state of the turn buttons (off when scrolling). */
export const readerView = (
  mode: ViewMode,
  page: number,
  total: number,
  two: boolean,
): ReaderView => {
  if (mode === 'scroll') {
    return {
      view: [page, null],
      counter: counterLabel([page, null], total),
      canPrevious: false,
      canNext: false,
    };
  }
  const view = viewOf(page, total, two);
  return {
    view,
    counter: counterLabel(view, total),
    canPrevious: prevPage(page, total, two) !== page,
    canNext: nextPage(page, total, two) !== page,
  };
};

/**
 * Where the empty half of facing pages goes: before the cover (alone on
 * the right, like a book), after a last page that ends on the left, or
 * nowhere.
 */
export const blankSide = (
  view: Spread,
  two: boolean,
): 'before' | 'after' | null => {
  if (!two) return null;
  if (view[0] === null) return 'before';
  if (view[1] === null) return 'after';
  return null;
};

/** Which way a key turns the book: →/PageDown forward, ←/PageUp back; 0 otherwise or with a modifier. */
export const keyTurn = (key: {
  key: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
}): -1 | 0 | 1 => {
  if (key.altKey || key.ctrlKey || key.metaKey) return 0;
  if (key.key === 'ArrowRight' || key.key === 'PageDown') return 1;
  if (key.key === 'ArrowLeft' || key.key === 'PageUp') return -1;
  return 0;
};

/**
 * Which way a click on a page turns: on facing pages the left page goes
 * back and the right one forward; on a single page, its left third goes
 * back and the rest forward.
 */
export const tapTurn = (
  sheet: 'left' | 'right' | 'single',
  x: number,
  sheetLeft: number,
  sheetWidth: number,
): -1 | 1 => {
  if (sheet === 'left') return -1;
  if (sheet === 'right') return 1;
  return x < sheetLeft + sheetWidth / 3 ? -1 : 1;
};

/** How the sheets sit in the reader's column. */
export interface Frame {
  /** How far the book's middle is from the column's (see `centredBand`). */
  shift: number;
  /** The sheets' scale. */
  scale: number;
  /** Facing pages (book view). */
  two: boolean;
}

/**
 * The sheets' frame: the band centred on the window, then, scrolling, one
 * page as wide as the band allows (never above its size); as a book, one
 * or two pages fitted in the band and the height left under the toolbar
 * (at least 240 px).
 */
export const frameOf = (room: {
  mode: ViewMode;
  columnLeft: number;
  columnWidth: number;
  windowWidth: number;
  /** Height from the reader's top to the bottom of the window. */
  availableHeight: number;
  /** Height of the title and toolbar. */
  headHeight: number;
  pageW: number;
  pageH: number;
  /** The current `two`, kept when scrolling. */
  two: boolean;
}): Frame => {
  const band = centredBand(
    room.columnLeft,
    Math.max(1, room.columnWidth),
    room.windowWidth,
  );
  const width = Math.max(1, band.width);
  if (room.mode === 'scroll') {
    return {
      shift: band.shift,
      scale: Math.min(1, (width - 8) / room.pageW),
      two: room.two,
    };
  }
  const height = Math.max(240, room.availableHeight - room.headHeight - 12);
  const two = showsTwoPages(width, height);
  return {
    shift: band.shift,
    scale: fitScale(width - 8, height, two ? 2 : 1, room.pageW, room.pageH),
    two,
  };
};
