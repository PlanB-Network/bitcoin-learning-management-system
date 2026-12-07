import type { CourseResponse } from '@blms/types';
import { bookParts } from '../book/book.ts';

/**
 * The links a course cites, read from the markdown of its chapters (the
 * course `getCourse` already gives the page): shared by the sources tab
 * (links outside Plan ₿ Academy) and the further reading tab (links to
 * the academy's own tutorials, resources, courses and glossary).
 * Pure functions, no browser.
 */

/** A link of a chapter: its URL and its text (null for a bare URL). */
export interface MarkdownLink {
  href: string;
  text: string | null;
}

/** A chapter of the course, numbered as in the book (null: not in the book). */
export interface LinkChapter {
  chapterId: string;
  title: string;
  number: string | null;
  markdown: string;
}

type CourseParts = Pick<CourseResponse, 'parts'>;

/**
 * Every chapter of the course in reading order, final chapters included
 * (a conclusion often cites the next courses). Book chapters carry their
 * book number (`2.3`), the others none.
 */
export const courseChapters = (
  course: CourseParts | null | undefined,
): LinkChapter[] => {
  const numbers = new Map<string, string>();
  bookParts(course).forEach((part, pi) => {
    part.chapters.forEach((chapter, ci) => {
      numbers.set(chapter.chapterId, `${pi + 1}.${ci + 1}`);
    });
  });
  return [...(course?.parts ?? [])]
    .sort((a, b) => a.partIndex - b.partIndex)
    .flatMap((part) =>
      [...(part.chapters ?? [])]
        .filter(Boolean)
        .sort((a, b) => a.chapterIndex - b.chapterIndex),
    )
    .map((chapter) => ({
      chapterId: chapter.chapterId,
      title: chapter.title,
      number: numbers.get(chapter.chapterId) ?? null,
      markdown: chapter.rawContent ?? '',
    }));
};

// One level of parentheses inside a URL (Wikipedia: `Foo_(bar)`).
const URL_BODY = String.raw`https?:\/\/(?:[^()\s<>]|\([^()\s<>]*\))+`;
const LINK = new RegExp(
  String.raw`(!?)\[((?:[^\[\]]|\[[^\[\]]*\])*)\]\(\s*<?(${URL_BODY})>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)`,
  'g',
);
const AUTOLINK = /<(https?:\/\/[^>\s]+)>/g;
const BARE =
  /https?:\/\/[^\s<>()[\]"'`]+(?:\([^\s<>()[\]"'`]*\)[^\s<>()[\]"'`]*)*/g;

/** Link text as plain words: images, emphasis and code marks out. */
const linkText = (raw: string, href: string): string | null => {
  const text = raw
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/[*_`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return text && text !== href ? text : null;
};

/** A bare URL without the punctuation that ends its sentence. */
const trimBare = (url: string): string => url.replace(/[.,;:!?*_]+$/, '');

/**
 * The http(s) links of a markdown text, in order: `[text](url)`, `<url>`
 * and bare URLs. Images (`![alt](url)`), code and HTML tags (iframes,
 * players) are not links.
 */
export const markdownLinks = (markdown: string): MarkdownLink[] => {
  const found: { at: number; link: MarkdownLink }[] = [];
  const blank = (s: string) => ' '.repeat(s.length);
  let rest = markdown
    .replace(/```[\s\S]*?```/g, blank)
    .replace(/`[^`\n]*`/g, blank);

  rest = rest.replace(
    LINK,
    (whole, bang: string, text: string, href: string, at: number) => {
      if (!bang) found.push({ at, link: { href, text: linkText(text, href) } });
      return blank(whole);
    },
  );
  rest = rest.replace(AUTOLINK, (whole, href: string, at: number) => {
    found.push({ at, link: { href, text: null } });
    return blank(whole);
  });
  rest = rest.replace(/<\/?[a-zA-Z][^>]*>/g, blank);
  for (const m of rest.matchAll(BARE)) {
    const href = trimBare(m[0]);
    if (href.length > 'https://'.length) {
      found.push({ at: m.index ?? 0, link: { href, text: null } });
    }
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.link);
};

const PLANB =
  /^https?:\/\/(?:www\.)?(?:planb\.academy|planb\.network)(?=[/?#]|$)/i;
// A language at the start of a path: `/fr`, `/en`, `/zh-Hans`, `/nb-NO`, `/sr-Latn`.
const LANGUAGE = /^\/[a-z]{2}(?:-[A-Za-z]{2,4})?(?=\/|$)/;

/** True for a link to Plan ₿ Academy itself. */
export const isPlanbUrl = (href: string): boolean => PLANB.test(href);

/**
 * The path of a Plan ₿ Academy link without its host, its language, its
 * query and its trailing slash (`https://planb.academy/fr/tutorials/x/` →
 * `/tutorials/x`); null for any other link.
 */
export const planbPath = (href: string): string | null => {
  if (!isPlanbUrl(href)) return null;
  const path = href
    .replace(PLANB, '')
    .split(/[?#]/)[0]
    .replace(LANGUAGE, '')
    .replace(/\/+$/, '');
  return path || '/';
};

/** The host of a link, without `www.` (`en.wikipedia.org`). */
export const linkDomain = (href: string): string => {
  try {
    return new URL(href).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

/** A result computed once per course object (the tabs ask on every render). */
export const perCourse = <T>(compute: (course: CourseParts) => T) => {
  const cache = new WeakMap<object, T>();
  return (course: CourseParts): T => {
    const hit = cache.get(course);
    if (hit !== undefined) return hit;
    const value = compute(course);
    cache.set(course, value);
    return value;
  };
};
