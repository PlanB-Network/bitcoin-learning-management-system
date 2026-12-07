import type {
  CourseResponse,
  JoinedBook,
  JoinedGlossaryWord,
  JoinedMovie,
} from '@blms/types';
import { academy } from '../../brands/academy.ts';
import type { Features } from '../../brands/schema.ts';
import { hiddenPaths, isSectionHidden } from '../../brands/sections.ts';
import {
  courseChapters,
  markdownLinks,
  perCourse,
  planbPath,
} from '../sources/links.ts';
import type { Translate } from '../text.ts';
import type { Feature } from '../types.ts';

/**
 * Further reading (feature `furtherReading`): the links of
 * the course to the academy's own pages, sorted into four blocks, each one a
 * LOCAL link (same path, the interface language in front), never
 * planb.academy. No recommendation of our own: only what the chapters cite.
 * A section the brand turned off is never linked; an empty block is hidden.
 */

/** The kinds of resources a reading link can point to (`/resources/<kind>/…`). */
const RESOURCE_KINDS = [
  'books',
  'movies',
  'podcasts',
  'papers',
  'newsletters',
  'channels',
  'lectures',
  'projects',
  'conferences',
  'bet',
] as const;

export interface FurtherText {
  tab: string;
  title: string;
  intro: string;
  tutorials: string;
  reading: string;
  courses: string;
  glossary: string;
  glossaryNote: string;
  tutorialCategory: string;
  resourcesHome: string;
  course: string;
  chapterOf: string;
  /** A resource's kind (`books` → "Book"), by its path segment. */
  kinds: Record<string, string>;
  locked: string;
  empty: string;
}

/** The page's words (`features.further.*`), from the interface language's `t`. */
export const furtherText = (t: Translate): FurtherText => ({
  tab: t('features.further.tab'),
  title: t('features.further.title'),
  intro: t('features.further.intro'),
  tutorials: t('features.further.tutorials'),
  reading: t('features.further.reading'),
  courses: t('features.further.courses'),
  glossary: t('features.further.glossary'),
  glossaryNote: t('features.further.glossaryNote'),
  tutorialCategory: t('features.further.tutorialCategory'),
  resourcesHome: t('features.further.resourcesHome'),
  course: t('features.further.course'),
  chapterOf: t('features.further.chapterOf'),
  kinds: Object.fromEntries(
    RESOURCE_KINDS.map((kind) => [kind, t(`features.further.kinds.${kind}`)]),
  ),
  locked: t('features.further.locked'),
  empty: t('features.further.empty'),
});

export type FurtherKind = 'tutorials' | 'reading' | 'courses' | 'glossary';

/** A page of the academy the course links to. */
export interface FurtherItem {
  /** The path without language (`/tutorials/wallet/desktop/sparrow-<id>`). */
  path: string;
  /** The link text in the chapter; null for a bare URL. */
  text: string | null;
  kind: FurtherKind;
}

export type FurtherGroups = Record<FurtherKind, FurtherItem[]>;

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The id at the end of a path segment (`sparrow-<uuid>` → `<uuid>`). */
export const trailingId = (segment: string | undefined): string | null =>
  segment?.match(UUID)?.[0].toLowerCase() ?? null;

/** Which block a path belongs to, or null (another page of the academy). */
export const furtherKind = (
  path: string,
  courseId: string,
): FurtherKind | null => {
  const [, section, second, third] = path.split('/');
  if (section === 'tutorials') return 'tutorials';
  if (section === 'resources') {
    if (second === 'glossary') return third ? 'glossary' : null;
    return 'reading';
  }
  if (section === 'courses' && second) {
    const id = trailingId(second) ?? second.toLowerCase();
    return id === courseId.toLowerCase() ? null : 'courses';
  }
  return null;
};

/**
 * The academy pages the course links to, in four blocks, each page once
 * (its first link text kept), in the order the course cites them; glossary
 * terms sorted. Links to this course and its chapters, other pages of the
 * academy and sections the brand turned off are left out.
 */
export const furtherLinks = (
  course: Pick<CourseResponse, 'id' | 'parts'>,
  hidden: readonly string[] = hiddenPaths(),
): FurtherGroups => {
  const groups: FurtherGroups = {
    tutorials: [],
    reading: [],
    courses: [],
    glossary: [],
  };
  const seen = new Map<string, FurtherItem>();
  for (const chapter of courseChapters(course)) {
    for (const { href, text } of markdownLinks(chapter.markdown)) {
      const path = planbPath(href);
      if (!path) continue;
      const kind = furtherKind(path, course.id);
      if (!kind || isSectionHidden(path, hidden)) continue;
      const known = seen.get(path);
      if (known) {
        if (!known.text && text) known.text = text;
        continue;
      }
      const item = { path, text, kind };
      seen.set(path, item);
      groups[kind].push(item);
    }
  }
  groups.glossary.sort((a, b) =>
    glossaryLabel(a).localeCompare(glossaryLabel(b), undefined, {
      sensitivity: 'base',
    }),
  );
  return groups;
};

/** The words of a glossary term: its link text, else its slug. */
export const glossaryLabel = (item: FurtherItem): string =>
  item.text ?? slugLabel(item.path) ?? item.path;

/**
 * A readable name from the last segment of a path, its id dropped
 * (`/tutorials/wallet/mobile/bull-bitcoin-<id>` → `Bull bitcoin`); null
 * when the segment is only an id.
 */
export const slugLabel = (path: string): string | null => {
  const last = path.split('/').filter(Boolean).at(-1) ?? '';
  const words = decodeURIComponent(last)
    .replace(UUID, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  if (!words || /^\d+$/.test(words)) return null;
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** The local href of a path: the interface language in front (`/fr/tutorials/…`). */
export const localHref = (path: string, language: string): string =>
  `/${encodeURIComponent(language)}${path === '/' ? '' : path}`;

const segments = (path: string) => path.split('/').filter(Boolean);

/**
 * Label and small line of an item the app has no card for: from the app's
 * names, the link text, the path.
 */
export const itemWords = (
  item: FurtherItem,
  text: FurtherText,
  nameOf: (item: FurtherItem) => string | null = () => null,
): { label: string; meta: string } => {
  const parts = segments(item.path);
  const named = nameOf(item);
  if (item.kind === 'tutorials') {
    if (parts.length <= 2) {
      // a category page (`/tutorials/wallet`) or the tutorials home
      return {
        label: named ?? slugLabel(item.path) ?? text.tutorialCategory,
        meta: text.tutorialCategory,
      };
    }
    return {
      label: named ?? item.text ?? slugLabel(item.path) ?? item.path,
      meta: parts.slice(1, -1).join(' · '),
    };
  }
  if (item.kind === 'courses') {
    const chapter = parts.length > 2;
    return {
      label: named ?? item.text ?? text.course,
      meta: chapter ? text.chapterOf : '',
    };
  }
  if (item.kind === 'reading') {
    if (parts.length <= 1) return { label: text.resourcesHome, meta: '' };
    return {
      label: item.text ?? named ?? slugLabel(item.path) ?? item.path,
      meta: text.kinds[parts[1]] ?? '',
    };
  }
  return { label: glossaryLabel(item), meta: '' };
};

/**
 * What a block shows for a page the course cites: the app's own card when
 * the app's lists know the page (a course, a tutorial, a tutorial category,
 * a book, a film, a glossary word), else a plain link (`link`).
 */
export type FurtherEntry<C, T, B, M, W> =
  | { type: 'course'; key: string; course: C }
  | { type: 'tutorial'; key: string; tutorial: T }
  | { type: 'category'; key: string; category: string }
  | { type: 'book'; key: string; book: B }
  | { type: 'movie'; key: string; movie: M }
  | { type: 'word'; key: string; word: W }
  | { type: 'link'; key: string; item: FurtherItem };

export type FurtherBlocks<C, T, B, M, W> = Record<
  FurtherKind,
  FurtherEntry<C, T, B, M, W>[]
>;

/** The lists the app already has (any may be missing: its pages become plain links). */
export interface FurtherLists<C, T, B, M, W> {
  courses?: readonly C[] | null;
  tutorials?: readonly T[] | null;
  /** Books, one row per language (`content.getBooks({})`). */
  books?: readonly B[] | null;
  movies?: readonly M[] | null;
  /** Glossary words in the interface language (`content.getGlossaryWords`). */
  words?: readonly W[] | null;
  /** The tutorial categories the app has a page for (`wallet`, `node`…). */
  categories?: readonly string[];
  /** The interface language: a book's row in that language first, then English. */
  language: string;
}

type Ided = { id: string };
/** What a book or film row of `content.getBooks` / `getMovies` is read by. */
type Localized = Pick<JoinedBook | JoinedMovie, 'id' | 'language' | 'title'>;

/** Letters and digits only, no accents, lower case: titles compared loosely. */
const looseTitle = (text: string | null | undefined): string =>
  (text ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * A book or film by its title, for a link whose id the app no longer knows
 * (old numeric ids: `/resources/books/28` "Cryptoasset Inheritance Plan"
 * is "Cryptoasset Inheritance Planning"). One title must start with the
 * other, 8 letters at least; none when two rows match.
 */
export const byLooseTitle = <R extends Pick<Localized, 'id' | 'title'>>(
  rows: Iterable<R>,
  label: string | null | undefined,
): R | undefined => {
  const wanted = looseTitle(label);
  if (wanted.length < 8) return undefined;
  const found = [...rows].filter((row) => {
    const title = looseTitle(row.title);
    return (
      title.length >= 8 &&
      (title.startsWith(wanted) || wanted.startsWith(title))
    );
  });
  const ids = new Set(found.map((row) => row.id.toLowerCase()));
  return ids.size === 1 ? found[0] : undefined;
};
/** What a word of `content.getGlossaryWords` is read by. */
type Worded = Pick<JoinedGlossaryWord, 'fileName'>;

const lastSegment = (path: string): string => {
  const last = segments(path).at(-1) ?? '';
  try {
    return decodeURIComponent(last).toLowerCase();
  } catch {
    return last.toLowerCase();
  }
};

/**
 * Each cited page matched to what the app knows of it, block by block, in
 * the course's order; one card per page (a course cited by several of its
 * chapters is one course card).
 */
export const resolveFurther = <
  C extends Ided,
  T extends Ided,
  B extends Localized,
  M extends Localized,
  W extends Worded,
>(
  groups: FurtherGroups,
  lists: FurtherLists<C, T, B, M, W>,
): FurtherBlocks<C, T, B, M, W> => {
  const byId = <R extends Ided>(rows: readonly R[] | null | undefined) => {
    const map = new Map<string, R>();
    for (const row of rows ?? []) {
      const key = row.id.toLowerCase();
      if (!map.has(key)) map.set(key, row);
    }
    return map;
  };
  const language = lists.language.toLowerCase().split('-')[0];
  const rank = (row: Localized) => {
    const rowLanguage = row.language?.toLowerCase();
    return rowLanguage === language ? 0 : rowLanguage === 'en' ? 1 : 2;
  };
  const localized = <R extends Localized>(
    rows: readonly R[] | null | undefined,
  ) => {
    const map = new Map<string, R>();
    for (const row of rows ?? []) {
      const key = row.id.toLowerCase();
      const known = map.get(key);
      if (!known || rank(row) < rank(known)) map.set(key, row);
    }
    return map;
  };
  const courses = byId(lists.courses);
  const tutorials = byId(lists.tutorials);
  const books = localized(lists.books);
  const movies = localized(lists.movies);
  const words = new Map<string, W>();
  for (const word of lists.words ?? []) {
    const key = word.fileName?.toLowerCase();
    if (key && !words.has(key)) words.set(key, word);
  }
  const categories = new Set(
    (lists.categories ?? []).map((c) => c.toLowerCase()),
  );

  const blocks: FurtherBlocks<C, T, B, M, W> = {
    tutorials: [],
    reading: [],
    courses: [],
    glossary: [],
  };
  const seen = new Set<string>();
  const push = (kind: FurtherKind, entry: FurtherEntry<C, T, B, M, W>) => {
    if (seen.has(entry.key)) return;
    seen.add(entry.key);
    blocks[kind].push(entry);
  };
  const link = (item: FurtherItem): FurtherEntry<C, T, B, M, W> => ({
    type: 'link',
    key: `link:${item.path}`,
    item,
  });

  for (const item of groups.tutorials) {
    const parts = segments(item.path);
    const category = parts[1]?.toLowerCase();
    if (parts.length === 2 && category && categories.has(category)) {
      push('tutorials', {
        type: 'category',
        key: `category:${category}`,
        category,
      });
      continue;
    }
    const id = parts.length > 2 ? trailingId(parts.at(-1)) : null;
    const tutorial = id ? tutorials.get(id) : undefined;
    push(
      'tutorials',
      id && tutorial
        ? { type: 'tutorial', key: `tutorial:${id}`, tutorial }
        : link(item),
    );
  }
  for (const item of groups.courses) {
    const parts = segments(item.path);
    const id = trailingId(parts[1]) ?? parts[1]?.toLowerCase();
    const course = id ? courses.get(id) : undefined;
    push(
      'courses',
      id && course
        ? { type: 'course', key: `course:${id}`, course }
        : link(item),
    );
  }
  for (const item of groups.reading) {
    const parts = segments(item.path);
    // the resources home or a whole list (the resource library): not a reading
    if (parts.length <= 2) continue;
    const id = trailingId(parts.at(-1));
    let book = id && parts[1] === 'books' ? books.get(id) : undefined;
    let movie = id && parts[1] === 'movies' ? movies.get(id) : undefined;
    // an id the app no longer knows: the same work by its title
    if (!book && !movie && parts[1] === 'books')
      book = byLooseTitle(books.values(), item.text);
    if (!book && !movie && parts[1] === 'movies')
      movie = byLooseTitle(movies.values(), item.text);
    if (book)
      push('reading', {
        type: 'book',
        key: `book:${book.id.toLowerCase()}`,
        book,
      });
    else if (movie)
      push('reading', {
        type: 'movie',
        key: `movie:${movie.id.toLowerCase()}`,
        movie,
      });
    else push('reading', link(item));
  }
  for (const item of groups.glossary) {
    const name = lastSegment(item.path);
    const word = words.get(name);
    push(
      'glossary',
      word ? { type: 'word', key: `word:${name}`, word } : link(item),
    );
  }
  return blocks;
};

/** Which lists a course's blocks need (books, films, glossary): load nothing else. */
export const furtherNeeds = (groups: FurtherGroups) => ({
  books: groups.reading.some((item) =>
    item.path.startsWith('/resources/books/'),
  ),
  movies: groups.reading.some((item) =>
    item.path.startsWith('/resources/movies/'),
  ),
  words: groups.glossary.length > 0,
});

const allFurther = perCourse((course) =>
  furtherLinks(course as Pick<CourseResponse, 'id' | 'parts'>),
);

/** True when at least one block has something. */
export const hasFurther = (groups: FurtherGroups): boolean =>
  Object.values(groups).some((items) => items.length > 0);

/** The tab, for an academy: on when it turns it on and the course links to its pages. */
export const furtherFeature = (
  features: Pick<Features, 'furtherReading'> = academy.features,
): Feature => ({
  id: 'goFurther',
  tab: {
    id: 'goFurther',
    label: 'features.further.tab',
    path: 'further',
    onlyForLoggedIn: false,
    appliesTo: (course: CourseResponse) =>
      features.furtherReading && hasFurther(allFurther(course)),
  },
});

export const further = furtherFeature();
