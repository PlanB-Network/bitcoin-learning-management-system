import { Button, ProgressMarker } from '@blms/ui';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  TbBook,
  TbChevronLeft,
  TbChevronRight,
  TbDownload,
  TbLayoutRows,
} from 'react-icons/tb';
import {
  type Frame,
  frameOf,
  keyTurn,
  nextPage,
  prevPage,
  readerView,
  type ViewMode,
} from './book/flip.ts';
import type { Book } from './book/generate.ts';
import { PAGE_H, PAGE_W } from './book/paginate.ts';
import { openPrintWindow, printDocument } from './book/print.ts';
import { createProgress, stageLine } from './book/progress.ts';
import { mountSheets, type Sheets } from './book/sheets.ts';
import type { BookText } from './book.ts';

/** Makes the book, reporting chapters done (the bar's first stage). */
export type BookBuilder = (
  onChapter: (done: number, total: number) => void,
) => Promise<Book>;

interface BookReaderProps {
  /** How to make the book (the bar follows its chapters). */
  makeBook: BookBuilder;
  /** The page's words, interface language. */
  text: BookText;
  /** Shown centred above the toolbar (the page's own title). */
  title: string;
  /** The print window's waiting screen: logo for dark backgrounds, loading mark, bar colour. */
  print: { logoWhite: string; loadingMark: string; accent?: string };
  /** The book could not be made. */
  onFailed: () => void;
}

/** Room left under the reader's top edge, in the window. */
const roomBelow = (el: HTMLElement) =>
  window.innerHeight - el.getBoundingClientRect().top - window.scrollY - 16;

const isEditable = (target: EventTarget | null): boolean => {
  const el = target as HTMLElement | null;
  if (!el || typeof el.closest !== 'function') return false;
  return Boolean(
    el.isContentEditable ||
      el.closest('input, textarea, select, [contenteditable]'),
  );
};

const iconButton =
  'size-10 max-sm:size-9 shrink-0 !p-0 rounded-full bg-neutral-100 text-black hover:bg-neutral-200 dark:bg-neutral-800 dark:text-white dark:hover:bg-neutral-700 aria-pressed:bg-black aria-pressed:text-white aria-pressed:hover:bg-black dark:aria-pressed:bg-white dark:aria-pressed:text-black dark:aria-pressed:hover:bg-white';

/**
 * The course book on screen. Two ways to read, switched by a small
 * toggle: book view (default), facing pages turned one view at a time
 * (buttons, ←/→, a click on a page, a swipe), one page on a phone held
 * upright; scroll view, every page under the other. "Save as PDF" prints
 * the plain A4 sequence (`book/print.ts`).
 *
 * This component is the reader's chrome: title, toolbar, progress while
 * the book is made. The pages themselves are the printable document, drawn
 * by `book/sheets.ts` in a shadow root of their own.
 */
export const BookReader = ({
  makeBook,
  text,
  title,
  print,
  onFailed,
}: BookReaderProps) => {
  const reader = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const sheets = useRef<Sheets | null>(null);
  const made = useRef<{ book: Book; pages: HTMLElement[] } | null>(null);

  const [progress, setProgress] = useState({ value: 0, line: '' });
  const [total, setTotal] = useState(0);
  const [mode, setMode] = useState<ViewMode>('book');
  const [current, setCurrent] = useState(1);
  const [frame, setFrame] = useState<Frame>({ shift: 0, scale: 1, two: false });
  /** After a change of view: where the window goes once the sheets show it. */
  const settle = useRef<ViewMode | null>(null);

  const measure = useCallback(
    (forMode: ViewMode, two: boolean): Frame | null => {
      const el = reader.current;
      if (!el) return null;
      return frameOf({
        mode: forMode,
        columnLeft: el.getBoundingClientRect().left,
        columnWidth: el.clientWidth,
        windowWidth: document.documentElement.clientWidth || window.innerWidth,
        availableHeight: roomBelow(el),
        headHeight: head.current?.offsetHeight ?? 0,
        pageW: PAGE_W,
        pageH: PAGE_H,
        two,
      });
    },
    [],
  );

  // The latest state, for the handlers the sheets and the window call.
  const state = useRef({ mode, current, total, frame });
  state.current = { mode, current, total, frame };

  const goTo = useCallback((page: number) => {
    const { total: count, mode: now } = state.current;
    if (count === 0) return;
    const target = Math.min(Math.max(1, page), count);
    setCurrent(target);
    if (now === 'scroll') sheets.current?.scrollTo(target);
  }, []);
  const turn = useCallback(
    (way: -1 | 1) => {
      const {
        mode: now,
        current: page,
        total: count,
        frame: f,
      } = state.current;
      if (now !== 'book' || count === 0) return;
      goTo(
        way === 1 ? nextPage(page, count, f.two) : prevPage(page, count, f.two),
      );
    },
    [goTo],
  );

  // Making the book (again for a new one): the bar follows each real
  // stage, then the sheets show.
  const failed = useRef(onFailed);
  failed.current = onFailed;
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let stopped = false;
    setTotal(0);
    setCurrent(1);
    setMode('book');
    setProgress({ value: 0, line: '' });
    const view = mountSheets(el, { onTurn: turn, onLink: goTo });
    sheets.current = view;
    let line = '';
    const bar = createProgress((step) => {
      if (!stopped) setProgress({ value: step.value, line });
    });
    const report = (
      stage: 'html' | 'images' | 'pages',
      done: number,
      count: number,
      next: string,
    ) => {
      line = next;
      bar.report(stage, done, count);
    };

    (async () => {
      const book = await makeBook((done, count) =>
        report(
          'html',
          done,
          count,
          stageLine(text.stageHtml, { done, total: count }),
        ),
      );
      if (stopped) return;
      bar.report('html', 1, 1);
      const pages = await view.cut(book, {
        onNoImages: () => bar.replan({ images: 0 }),
        onImages: (done, count) =>
          report(
            'images',
            done,
            count,
            stageLine(text.stageImages, { done, total: count }),
          ),
        onPages: (step) =>
          report(
            'pages',
            step.done,
            step.total,
            stageLine(text.stagePages, { pages: step.pages }),
          ),
      });
      if (stopped) return;
      bar.report('pages', 1, 1);
      made.current = { book, pages };
      setTotal(pages.length);
    })().catch(() => {
      if (!stopped) failed.current();
    });

    return () => {
      stopped = true;
      sheets.current = null;
      made.current = null;
      view.destroy();
    };
  }, [makeBook, text, turn, goTo]);

  // Fitting the sheets to the room, again whenever it changes (before the
  // first paint of the pages).
  useLayoutEffect(() => {
    const el = reader.current;
    if (total === 0 || !el) return;
    const layout = () => {
      const next = measure(state.current.mode, state.current.frame.two);
      if (!next) return;
      setFrame((f) =>
        f.shift === next.shift && f.scale === next.scale && f.two === next.two
          ? f
          : next,
      );
    };
    layout();
    window.addEventListener('resize', layout);
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(layout);
    observer?.observe(el);
    return () => {
      window.removeEventListener('resize', layout);
      observer?.disconnect();
    };
  }, [total, measure]);

  const shown = readerView(mode, current, total, frame.two);
  const [left, right] = shown.view;

  // The sheets show what the toolbar says.
  useLayoutEffect(() => {
    if (total === 0) return;
    sheets.current?.show({
      mode,
      view: [left, right],
      two: frame.two,
      scale: frame.scale,
      shift: frame.shift,
    });
    const after = settle.current;
    settle.current = null;
    if (after === 'scroll') sheets.current?.scrollTo(current);
    else if (after === 'book')
      reader.current?.scrollIntoView({ block: 'nearest' });
  }, [mode, left, right, frame, total, current]);

  const changeMode = (next: ViewMode) => {
    if (next === mode || total === 0) return;
    if (mode === 'scroll' && sheets.current)
      setCurrent(sheets.current.pageInView());
    const fitted = measure(next, frame.two);
    if (fitted) setFrame(fitted);
    settle.current = next;
    setMode(next);
  };

  // Keyboard turns (book view), and the page in view while scrolling.
  useEffect(() => {
    if (total === 0) return;
    const onKey = (event: KeyboardEvent) => {
      if (state.current.mode !== 'book' || !reader.current?.isConnected) return;
      if (isEditable(event.target)) return;
      const way = keyTurn(event);
      if (way === 0) return;
      event.preventDefault();
      turn(way);
    };
    const onScroll = () => {
      if (state.current.mode !== 'scroll' || !sheets.current) return;
      setCurrent(sheets.current.pageInView());
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
    };
  }, [total, turn]);

  const save = () => {
    if (!made.current) return;
    const { book, pages } = made.current;
    openPrintWindow(
      printDocument({
        title: book.title,
        lang: book.lang,
        pages,
        logo: print.logoWhite,
        loadingMark: print.loadingMark,
        text: {
          preparing: text.preparing,
          hint: text.printHint,
          images: text.stageImages,
        },
        accent: print.accent,
      }),
      window,
    );
  };

  const ready = total > 0;
  const pct = Math.round(progress.value * 1000) / 10;
  // Title and toolbar are centred on the same middle as the book.
  const headShift = {
    paddingLeft: frame.shift > 0 ? frame.shift * 2 : undefined,
    paddingRight: frame.shift < 0 ? -frame.shift * 2 : undefined,
  };

  return (
    <div
      ref={reader}
      className="relative w-full max-w-full overflow-x-hidden text-black dark:text-white"
    >
      <div ref={head} className="pb-2" style={headShift}>
        <h1 className="mb-1.5 sm:mb-2.5 text-center text-base sm:text-[22px] leading-tight font-bold [overflow-wrap:anywhere]">
          {title}
        </h1>
        <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 sm:gap-x-5 sm:gap-y-2 min-h-[52px] px-1">
          <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
            <Button
              variant="ghost"
              className={iconButton}
              aria-label={text.previous}
              title={text.previous}
              disabled={!shown.canPrevious}
              onClick={() => turn(-1)}
            >
              <TbChevronLeft size={20} aria-hidden />
            </Button>
            <span
              aria-live="polite"
              data-book-counter
              className="min-w-16 sm:min-w-[84px] text-center text-[13px] sm:text-sm tabular-nums whitespace-nowrap text-neutral-700 dark:text-neutral-300"
            >
              {ready ? shown.counter : ''}
            </span>
            <Button
              variant="ghost"
              className={iconButton}
              aria-label={text.next}
              title={text.next}
              disabled={!shown.canNext}
              onClick={() => turn(1)}
            >
              <TbChevronRight size={20} aria-hidden />
            </Button>
          </div>
          <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
            <Button
              variant="ghost"
              className={iconButton}
              aria-label={text.bookView}
              title={text.bookView}
              aria-pressed={ready ? mode === 'book' : undefined}
              onClick={() => changeMode('book')}
            >
              <TbBook size={20} aria-hidden />
            </Button>
            <Button
              variant="ghost"
              className={iconButton}
              aria-label={text.scrollView}
              title={text.scrollView}
              aria-pressed={ready ? mode === 'scroll' : undefined}
              onClick={() => changeMode('scroll')}
            >
              <TbLayoutRows size={20} aria-hidden />
            </Button>
            <Button
              variant="primary"
              size="s"
              rounded
              className="h-10 px-4 max-sm:px-3 gap-1.5 text-sm !font-semibold"
              onClick={save}
            >
              <TbDownload size={20} aria-hidden />
              <span className="max-sm:hidden">{text.download}</span>
              <span className="sm:hidden">{text.downloadShort}</span>
            </Button>
          </div>
        </div>
      </div>
      {!ready && (
        <div className="flex flex-col items-center gap-3.5 w-full px-4 py-16 text-sm text-neutral-700 dark:text-neutral-300">
          <p className="max-w-[420px] text-center text-[15px] leading-[1.45] text-black dark:text-white">
            {text.loading}
          </p>
          <div
            role="progressbar"
            aria-label={text.loading}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pct)}
            className="relative w-[min(420px,100%)] h-1.5 rounded-full bg-orange-100 dark:bg-orange-950"
          >
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-orange-500 transition-[width] duration-250 ease-out motion-reduce:transition-none"
              style={{ width: `${pct}%` }}
            >
              <ProgressMarker className="absolute -right-0.5 -top-[5px] w-1 h-4" />
            </div>
          </div>
          <p
            aria-live="polite"
            className="min-h-[1.4em] text-xs tabular-nums text-neutral-600 dark:text-neutral-400"
          >
            {progress.line}
          </p>
        </div>
      )}
      <div
        ref={host}
        className="w-full max-w-full overflow-x-hidden text-neutral-600 dark:text-neutral-400"
      />
    </div>
  );
};
