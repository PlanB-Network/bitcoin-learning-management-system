/**
 * The paginator of Content-to-PDF (`PdfPreview.svelte`, the script it ran
 * inside its preview iframe, commit 39385a9), as a module: the same A4
 * sizes, the same breaks, the same footer copied on every page but the
 * cover. It works on any element holding the book (not only `body`), so
 * the LMS runs it in a shadow root and the harness in a plain page.
 */

export const PAGE_W = 794;
export const PAGE_H = 1123;
const PAD_X = 76;
const PAD_TOP = 57;
const PAD_BOTTOM = 76;
const CONTENT_H = PAGE_H - PAD_TOP - PAD_BOTTOM;
const CONTENT_W = PAGE_W - PAD_X * 2;

// The covers (full-bleed pages of their own) are not in the tool.
const BREAK_BEFORE = [
  'chapter-header',
  'final-page',
  'answer-key',
  'book-back-cover',
];
const BREAK_AFTER = ['book-cover', 'cover-page', 'toc-end'];
/** Pages drawn edge to edge, without the footer. */
const BLEED = ['book-cover', 'book-back-cover'];

/** An image block (`wrapImages`), or a paragraph holding only images. */
export const isImageBlock = (el: Element): boolean =>
  el.classList.contains('img-wrap') ||
  el.tagName === 'FIGURE' ||
  (el.tagName === 'P' &&
    el.querySelector('img') !== null &&
    (el.textContent ?? '').trim() === '');

/** A caption standing as its own element under an image. */
export const isCaption = (el: Element): boolean => {
  if (el.tagName === 'FIGCAPTION' || el.classList.contains('img-caption'))
    return true;
  if (el.tagName !== 'P' || el.children.length !== 1) return false;
  const only = el.firstElementChild as Element;
  const text = (el.textContent ?? '').trim();
  return (
    (only.tagName === 'EM' || only.tagName === 'I') &&
    text.length > 0 &&
    text.length <= 200 &&
    text === (only.textContent ?? '').trim()
  );
};

const isHeading = (el: Element) => /^H[1-6]$/.test(el.tagName);

/**
 * The keep-together rule (not in the tool): what must not be parted by a page turn
 * goes as one group: an image and the caption under it, a heading and
 * what follows it.
 */
export function groupBlocks(els: Element[]): Element[][] {
  const groups: Element[][] = [];
  for (let i = 0; i < els.length; i++) {
    const group = [els[i]];
    while (i + 1 < els.length) {
      const last = group[group.length - 1];
      const next = els[i + 1];
      if (hasClass(next, BREAK_BEFORE)) break;
      const keep =
        (isHeading(last) && !hasClass(last, BREAK_AFTER)) ||
        (isImageBlock(last) && isCaption(next));
      if (!keep) break;
      group.push(next);
      i += 1;
    }
    groups.push(group);
  }
  return groups;
}

const hasClass = (el: Element, names: string[]) =>
  names.some((name) => el.classList.contains(name));

/**
 * Cuts the book in `flow` into A4 pages. The elements move out of `flow`
 * into the returned `.pdf-page` elements; `measureIn` must be laid out
 * with the book's CSS (it holds a hidden measuring box meanwhile).
 */
export function paginate(
  flow: HTMLElement,
  measureIn: HTMLElement,
): HTMLElement[] {
  const steps = paginateSteps(flow, measureIn);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

export interface PaginateStep {
  /** Blocks placed so far, of `total`. */
  done: number;
  total: number;
  /** Pages laid out so far. */
  pages: number;
}

/**
 * The same, a little at a time (the book's progress bar): placing blocks
 * until `budgetMs` is spent, then letting the browser paint and reporting
 * where it is.
 */
export async function paginateAsync(
  flow: HTMLElement,
  measureIn: HTMLElement,
  onStep: (step: PaginateStep) => void,
  budgetMs = 12,
  pause: () => Promise<void> = () => new Promise((r) => setTimeout(r, 0)),
): Promise<HTMLElement[]> {
  const steps = paginateSteps(flow, measureIn);
  let since = performance.now();
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
    if (performance.now() - since >= budgetMs) {
      onStep(step.value);
      await pause();
      since = performance.now();
    }
  }
}

/** The paginator as steps: one per block placed, the pages at the end. */
export function* paginateSteps(
  flow: HTMLElement,
  measureIn: HTMLElement,
): Generator<PaginateStep, HTMLElement[]> {
  const doc = flow.ownerDocument;

  const footerEl = flow.querySelector('.pdf-footer');
  let footerSource: Element | null = null;
  if (footerEl) {
    footerSource = footerEl.cloneNode(true) as Element;
    footerEl.remove();
  }

  const els = Array.from(flow.children).filter(
    (el) => el.tagName !== 'SCRIPT' && el.tagName !== 'STYLE',
  );
  if (els.length === 0) return [];
  for (const el of els) el.remove();

  // Measured together so margins collapse as they will on the page.
  const measure = doc.createElement('div');
  measure.style.cssText = `width:${CONTENT_W}px;position:absolute;left:-9999px;top:0;visibility:hidden;padding:0;margin:0;`;
  measureIn.appendChild(measure);

  const pages: Element[][] = [];
  let curPage: Element[] = [];

  const flushPage = () => {
    if (curPage.length > 0) pages.push(curPage);
    curPage = [];
    while (measure.firstChild) measure.removeChild(measure.firstChild);
  };

  const height = () => measure.scrollHeight;
  // No image taller than the page box: a group alone on its page that
  // still overflows has its images scaled down until it fits.
  const fitImages = (group: Element[]) => {
    const imgs = group.flatMap((el) =>
      Array.from(el.querySelectorAll<HTMLImageElement>('img')).concat(
        el.tagName === 'IMG' ? [el as HTMLImageElement] : [],
      ),
    );
    for (let round = 0; round < 4 && height() > CONTENT_H; round++) {
      const imgH = imgs.reduce(
        (sum, img) => sum + img.getBoundingClientRect().height,
        0,
      );
      if (imgH <= 0) return;
      const ratio = Math.max(0.1, (imgH - (height() - CONTENT_H) - 2) / imgH);
      for (const img of imgs) {
        const h = img.getBoundingClientRect().height;
        img.style.maxHeight = `${Math.floor(h * ratio)}px`;
        img.style.width = 'auto';
      }
    }
  };

  const groups = groupBlocks(els);
  let placed = 0;
  for (const group of groups) {
    yield { done: placed, total: groups.length, pages: pages.length + 1 };
    placed += 1;
    const el = group[0];
    if (hasClass(el, BREAK_BEFORE) && curPage.length > 0) {
      // A part header stays with the chapter that follows it.
      let pulled: Element | null = null;
      const last = curPage[curPage.length - 1];
      if (last.classList.contains('part-header')) {
        pulled = curPage.pop() ?? null;
        if (pulled) measure.removeChild(pulled);
      }
      flushPage();
      if (pulled) {
        measure.appendChild(pulled);
        curPage.push(pulled);
      }
    }

    for (const part of group) measure.appendChild(part);
    if (curPage.length > 0 && height() > CONTENT_H) {
      for (const part of group) measure.removeChild(part);
      flushPage();
      for (const part of group) measure.appendChild(part);
    }
    if (height() > CONTENT_H) fitImages(group);
    curPage.push(...group);

    if (hasClass(group[group.length - 1], BREAK_AFTER)) flushPage();
  }

  if (curPage.length > 0) pages.push(curPage);
  measure.remove();

  // The back cover is the outside of the book: an even page, alone on the
  // left of the last spread. A blank page before it when needed.
  const lastPage = pages[pages.length - 1];
  if (
    pages.length > 1 &&
    lastPage[0]?.classList.contains('book-back-cover') &&
    pages.length % 2 === 1
  ) {
    pages.splice(pages.length - 1, 0, []);
  }

  const total = pages.length;
  const pageEls = pages.map((content, i) => {
    const page = doc.createElement('div');
    page.className = 'pdf-page';
    page.setAttribute('data-page', String(i + 1));
    page.setAttribute('data-total', String(total));
    for (const el of content) page.appendChild(el);
    // The designed covers fill their page, edge to edge.
    if (content[0] && hasClass(content[0], BLEED))
      page.classList.add('pdf-bleed');
    if (content.length === 0) page.classList.add('pdf-blank');
    return page;
  });

  if (footerSource) {
    let currentChapter = '';
    for (let fi = 1; fi < pageEls.length; fi++) {
      const bare = pageEls[fi].classList;
      if (bare.contains('pdf-bleed') || bare.contains('pdf-blank')) continue;
      const chNums = pageEls[fi].querySelectorAll('.chapter-number');
      if (chNums.length > 0) {
        currentChapter = chNums[chNums.length - 1].textContent || '';
      }
      const clone = footerSource.cloneNode(true) as HTMLElement;
      clone.classList.add('pdf-footer-clone');
      const set = (selector: string, text: string) => {
        const span = clone.querySelector(selector);
        if (span) span.textContent = text;
      };
      set('.pdf-footer-page', String(fi + 1));
      set('.pdf-footer-total', String(total));
      set('.pdf-footer-chapter', currentChapter);
      const sep = clone.querySelector<HTMLElement>('.pdf-footer-sep');
      if (!currentChapter && sep) sep.style.display = 'none';
      pageEls[fi].appendChild(clone);
    }
  }

  return pageEls;
}

/**
 * Resolves once every image under `root` has loaded or failed (the tool
 * paginated only then), or after `timeoutMs`.
 */
export function waitForImages(
  root: ParentNode,
  timeoutMs = 60_000,
  onProgress?: (loaded: number, total: number) => void,
): Promise<void> {
  const all = Array.from(root.querySelectorAll('img'));
  const pending = all.filter((img) => !img.complete);
  const total = all.length;
  onProgress?.(total - pending.length, total);
  if (pending.length === 0) return Promise.resolve();
  return new Promise((resolve) => {
    let left = pending.length;
    const done = () => {
      left -= 1;
      onProgress?.(total - left, total);
      if (left === 0) resolve();
    };
    for (const img of pending) {
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    }
    setTimeout(resolve, timeoutMs);
  });
}
