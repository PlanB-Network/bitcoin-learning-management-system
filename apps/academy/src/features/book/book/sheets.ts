/**
 * The book on screen, as a document: the paginator's A4 sheets, scaled to
 * the room. This is the printable book itself, not the reader's controls
 * (`../book-reader.tsx` draws those in React and tells the sheets what to
 * show). The book's CSS (the tool's) needs a page of its own, so the sheets
 * live in a shadow root under `host`, where it and the app's CSS never meet.
 *
 * The sheets report what a reader does ON the book: a click on a page or a
 * swipe turns it (`onTurn`), a link of the contents goes to its page
 * (`onLink`); links out of the book open in a new tab.
 */
import { bookCss } from './cover.ts';
import {
  blankSide,
  type Spread,
  swipeDirection,
  tapTurn,
  type ViewMode,
} from './flip.ts';
import type { Book } from './generate.ts';
import {
  PAGE_H,
  PAGE_W,
  type PaginateStep,
  paginateAsync,
  waitForImages,
} from './paginate.ts';

const GAP = 16;

/** The sheets' own CSS: the measuring box, the stage, a sheet, the tool's page preview. */
const SHEETS_CSS = `
:host { display: block; width: 100%; max-width: 100%; overflow-x: hidden; }
.lv { position: relative; width: 100%; overflow-x: hidden; }
.lv-measure { position: absolute; left: 0; top: 0; width: ${PAGE_W}px; visibility: hidden; pointer-events: none; height: 0; overflow: hidden; }
.lv-measure .lv-flow { width: ${PAGE_W - 152}px; }

/* The stage takes the page's background and colour (dark theme); a sheet keeps the book's ink. */
.lv-stage.book { background: transparent; color: inherit; }
.lv-sheet { color: #1a1a1a; }
.lv-stage { --lv-s: 1; display: flex; justify-content: center; width: 100%; box-sizing: border-box; overflow: hidden; touch-action: pan-y pinch-zoom; user-select: none; -webkit-user-select: none; }
.lv-stage[data-mode="scroll"] { flex-direction: column; align-items: center; gap: ${GAP}px; padding: 8px 0 24px; user-select: auto; -webkit-user-select: auto; touch-action: auto; }
.lv-sheet { position: relative; width: calc(${PAGE_W}px * var(--lv-s)); height: calc(${PAGE_H}px * var(--lv-s)); flex-shrink: 0; overflow: hidden; background: #fff; }
.lv-sheet > .pdf-page { position: absolute; left: 0; top: 0; transform: scale(var(--lv-s)); transform-origin: top left; }
.lv-stage[data-mode="book"] .lv-sheet { display: none; cursor: pointer; }
.lv-stage[data-mode="book"] .lv-sheet.lv-shown { display: block; }
.lv-stage[data-mode="book"] { padding: 4px 0 8px; }
.lv-stage[data-mode="book"] .lv-sheet.lv-left { box-shadow: -6px 6px 18px -8px rgba(0,0,0,.35), inset -14px 0 18px -14px rgba(0,0,0,.25); }
.lv-stage[data-mode="book"] .lv-sheet.lv-right { box-shadow: 6px 6px 18px -8px rgba(0,0,0,.35), inset 14px 0 18px -14px rgba(0,0,0,.18); }
.lv-stage[data-mode="book"] .lv-sheet.lv-single { box-shadow: 0 6px 18px -6px rgba(0,0,0,.35); }
.lv-blank { width: calc(${PAGE_W}px * var(--lv-s)); height: calc(${PAGE_H}px * var(--lv-s)); flex-shrink: 0; }
.lv-stage[data-mode="scroll"] .lv-blank { display: none; }
.lv-stage[data-mode="scroll"] .lv-sheet { box-shadow: 0 2px 16px rgba(0,0,0,.3); }
.lv-label { text-align: center; font-size: 11px; opacity: .75; padding-top: 6px; }
.lv-stage[data-mode="book"] .lv-label { display: none; }
.lv-page-box { display: flex; flex-direction: column; align-items: center; }
.lv-stage[data-mode="book"] .lv-page-box { display: contents; }

/* The tool's preview of a page */
.pdf-page { width: ${PAGE_W}px; height: ${PAGE_H}px; background: white; padding: 57px 76px 76px 76px; box-sizing: border-box; overflow: hidden; position: relative; }
.pdf-page .cover-page, .pdf-page .final-page { min-height: 0 !important; }
.pdf-footer-clone { position: absolute; bottom: 10px; left: 76px; right: 76px; display: block !important; padding-top: 3px; border-top: 1px solid #ccc; font-size: 7px; color: #aaa; }
.pdf-footer-clone .pdf-footer-logo { height: 10px; width: 54px; }
`;

/** What the sheets show. */
export interface SheetsView {
  mode: ViewMode;
  /** The pages in view (book view). */
  view: Spread;
  /** Facing pages. */
  two: boolean;
  scale: number;
  /** How far to move the book from the column's middle (see `centredBand`). */
  shift: number;
}

export interface SheetsEvents {
  /** A click on a page or a swipe, book view: 1 forward, -1 back. */
  onTurn(way: -1 | 1): void;
  /** A link of the book to one of its own pages (the contents). */
  onLink(page: number): void;
}

/** The stages of cutting the book, for the reader's progress bar. */
export interface CutProgress {
  /** The book has no image: the bar can give its share to the layout. */
  onNoImages(): void;
  onImages(done: number, total: number): void;
  onPages(step: PaginateStep): void;
}

export interface Sheets {
  /**
   * Lays the book out and cuts it into A4 pages (images loaded first),
   * then shows them. Resolves with the pages (what "Save as PDF" prints),
   * empty when destroyed meanwhile.
   */
  cut(book: Book, progress: CutProgress): Promise<HTMLElement[]>;
  show(view: SheetsView): void;
  /** The page whose top is nearest the top of the window (scroll view). */
  pageInView(): number;
  /** Scrolls the window to page `page` (scroll view). */
  scrollTo(page: number): void;
  destroy(): void;
}

const el = (doc: Document, tag: string, className: string) => {
  const node = doc.createElement(tag);
  node.className = className;
  return node;
};

export function mountSheets(host: HTMLElement, events: SheetsEvents): Sheets {
  const doc = host.ownerDocument;
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  root.replaceChildren();

  const bookStyle = doc.createElement('style');
  bookStyle.textContent = bookCss('.book');
  const ownStyle = doc.createElement('style');
  ownStyle.textContent = SHEETS_CSS;
  const frame = el(doc, 'div', 'lv');
  const stage = el(doc, 'div', 'lv-stage book');
  stage.dataset.mode = 'book';
  stage.hidden = true;
  const measureBox = el(doc, 'div', 'lv-measure book');
  const flow = el(doc, 'div', 'lv-flow');
  measureBox.appendChild(flow);
  frame.append(stage, measureBox);
  root.append(bookStyle, ownStyle, frame);

  const blank = el(doc, 'div', 'lv-blank');
  let sheets: HTMLElement[] = [];
  let last: SheetsView | null = null;
  let destroyed = false;

  const show = (view: SheetsView) => {
    last = view;
    if (sheets.length === 0) return;
    stage.dataset.mode = view.mode;
    stage.style.setProperty('--lv-s', String(view.scale));
    // The book in the middle of the window: the band's offset as padding.
    stage.style.paddingLeft = view.shift > 0 ? `${view.shift * 2}px` : '';
    stage.style.paddingRight = view.shift < 0 ? `${-view.shift * 2}px` : '';

    if (view.mode === 'scroll') {
      for (const sheet of sheets) {
        sheet.classList.remove('lv-shown', 'lv-left', 'lv-right', 'lv-single');
      }
      return;
    }
    const [left, right] = view.view;
    sheets.forEach((sheet, i) => {
      const page = i + 1;
      const shown = page === left || page === right;
      sheet.classList.toggle('lv-shown', shown);
      sheet.classList.toggle('lv-left', shown && view.two && page === left);
      sheet.classList.toggle('lv-right', shown && view.two && page === right);
      sheet.classList.toggle('lv-single', shown && !view.two);
    });
    // The cover sits on the right, like a book; the last page on the left.
    const side = blankSide(view.view, view.two);
    blank.style.display = side ? '' : 'none';
    if (side === 'before') stage.insertBefore(blank, sheets[0].parentElement);
    else stage.appendChild(blank);
  };

  const pageInView = () => {
    let best = 1;
    let bestDistance = Number.POSITIVE_INFINITY;
    sheets.forEach((sheet, i) => {
      const distance = Math.abs(sheet.getBoundingClientRect().top);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = i + 1;
      }
    });
    return best;
  };

  // --- What the reader does on the book ---
  let touchX = 0;
  let touchY = 0;
  let swiped = false;

  const onClick = (event: Event) => {
    const target = event.target as Element;
    const link = target.closest?.('a[href]');
    if (link) {
      const href = link.getAttribute('href') ?? '';
      if (href.startsWith('#')) {
        event.preventDefault();
        const anchor = root.getElementById(href.slice(1));
        const page = anchor?.closest('.pdf-page')?.getAttribute('data-page');
        if (page) events.onLink(Number(page));
      } else {
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
      }
      return;
    }
    if (last?.mode !== 'book' || swiped) return;
    const sheet = target.closest?.('.lv-sheet') as HTMLElement | null;
    if (!sheet) return;
    const box = sheet.getBoundingClientRect();
    const side = !last.two
      ? 'single'
      : sheet.classList.contains('lv-left')
        ? 'left'
        : 'right';
    events.onTurn(
      tapTurn(side, (event as MouseEvent).clientX, box.left, box.width),
    );
  };
  const onTouchStart = (event: Event) => {
    const touch = (event as TouchEvent).changedTouches[0];
    touchX = touch.clientX;
    touchY = touch.clientY;
    swiped = false;
  };
  const onTouchEnd = (event: Event) => {
    if (last?.mode !== 'book') return;
    const touch = (event as TouchEvent).changedTouches[0];
    const way = swipeDirection(touch.clientX - touchX, touch.clientY - touchY);
    if (way === 0) return;
    swiped = true;
    setTimeout(() => {
      swiped = false;
    }, 400);
    events.onTurn(way);
  };

  root.addEventListener('click', onClick);
  stage.addEventListener('touchstart', onTouchStart, { passive: true });
  stage.addEventListener('touchend', onTouchEnd, { passive: true });

  const cut = async (book: Book, progress: CutProgress) => {
    frame.setAttribute('lang', book.lang);
    flow.innerHTML = book.bodyHtml;
    if (flow.querySelectorAll('img').length === 0) progress.onNoImages();
    await waitForImages(flow, 60_000, progress.onImages);
    if (destroyed) return [];
    const pages = await paginateAsync(flow, flow, progress.onPages);
    if (destroyed) return [];
    measureBox.remove();
    stage.appendChild(blank);
    sheets = pages.map((page) => {
      const box = el(doc, 'div', 'lv-page-box');
      const sheet = el(doc, 'div', 'lv-sheet');
      sheet.appendChild(page);
      const label = el(doc, 'div', 'lv-label');
      label.textContent = `${page.dataset.page} / ${page.dataset.total}`;
      box.append(sheet, label);
      stage.appendChild(box);
      return sheet;
    });
    stage.hidden = false;
    if (last) show(last);
    return pages;
  };

  return {
    cut,
    show,
    pageInView,
    scrollTo: (page) => {
      sheets[page - 1]?.scrollIntoView({ block: 'start' });
    },
    destroy: () => {
      destroyed = true;
      root.removeEventListener('click', onClick);
      root.replaceChildren();
    },
  };
}
