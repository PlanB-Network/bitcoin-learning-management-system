import type {
  CourseResponse,
  CourseSourceEntry,
  CourseSourceRef,
  CourseSources,
} from '@blms/types';
import { academy } from '../../brands/academy.ts';
import type { Features } from '../../brands/schema.ts';
import { placeholders, type Translate } from '../text.ts';
import type { CourseFeatureData, Feature } from '../types.ts';
import {
  courseChapters,
  isPlanbUrl,
  type LinkChapter,
  linkDomain,
  markdownLinks,
  perCourse,
} from './links.ts';

/**
 * Sources (feature `sources`): what the course
 * stands on. (a) The verified facts of `courses/<index>/sources/sources.yml`
 * (written in English, shown as written), read by the PUBLIC query
 * `content.getCourseSources`; (b) the links outside the academy the
 * chapters cite. A block without data is hidden; the tab shows when either
 * has something. The page speaks the interface language.
 */

export interface SourcesText {
  tab: string;
  title: string;
  intro: string;
  /** `{date}` filled in by the view. */
  checkedOn: string;
  /** `{n}` filled in by the view. */
  refs: string;
  ref: string;
  otherChapter: string;
  loading: string;
  locked: string;
}

/** The page's words (`features.sources.*`), from the interface language's `t`. */
export const sourcesText = (t: Translate): SourcesText => ({
  tab: t('features.sources.tab'),
  title: t('features.sources.title'),
  intro: t('features.sources.intro'),
  checkedOn: placeholders(t, 'features.sources.checkedOn', 'date'),
  refs: placeholders(t, 'features.sources.refs', 'n'),
  ref: t('features.sources.ref'),
  otherChapter: t('features.sources.otherChapter'),
  loading: t('features.sources.loading'),
  locked: t('features.sources.locked'),
});

// ------------------------------------------------- (a) the verified facts

/** What `content.getCourseSources` returns (`courseSourcesSchema`). */
export type SourceStatus = CourseSourceEntry['status'];
export type SourceRef = CourseSourceRef;
export type SourceEntry = CourseSourceEntry;
export type CourseSourcesData = CourseSources;

/**
 * A chapter heading of the page: book number and title in the course
 * language.
 */
export interface ChapterHeading {
  number: string | null;
  title: string;
}

export interface FactGroup {
  chapter: ChapterHeading;
  entries: SourceEntry[];
}

/**
 * The facts grouped by chapter, in the course's order, under the chapter's
 * title in the course language; entries whose English chapter title matched
 * no chapter come last, under that title.
 */
export const factsByChapter = (
  course: Pick<CourseResponse, 'parts'>,
  data: CourseSourcesData | null | undefined,
): FactGroup[] => {
  const entries = data?.entries ?? [];
  if (entries.length === 0) return [];
  const chapters = courseChapters(course);
  const known = new Set(chapters.map((c) => c.chapterId));
  const groups: FactGroup[] = chapters.flatMap((chapter) => {
    const mine = entries.filter((e) => e.chapterId === chapter.chapterId);
    return mine.length > 0
      ? [
          {
            chapter: { number: chapter.number, title: chapter.title },
            entries: mine,
          },
        ]
      : [];
  });
  const orphans = new Map<string, SourceEntry[]>();
  for (const entry of entries) {
    if (entry.chapterId && known.has(entry.chapterId)) continue;
    const key = entry.chapter.trim();
    orphans.set(key, [...(orphans.get(key) ?? []), entry]);
  }
  for (const [title, list] of orphans) {
    groups.push({ chapter: { number: null, title }, entries: list });
  }
  return groups;
};

/** The latest date the sources were consulted (YYYY-MM-DD), if any. */
export const lastChecked = (
  data: CourseSourcesData | null | undefined,
): string | null =>
  (data?.entries ?? [])
    .map((e) => e.checked)
    .filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d)))
    .sort()
    .at(-1) ?? null;

// --------------------------------------------- (b) the links of the course

export interface CitedLink {
  href: string;
  text: string | null;
  domain: string;
}

export interface LinkGroup {
  chapter: ChapterHeading;
  links: CitedLink[];
}

const chapterLinks = (chapter: LinkChapter): CitedLink[] => {
  const byHref = new Map<string, CitedLink>();
  for (const { href, text } of markdownLinks(chapter.markdown)) {
    if (isPlanbUrl(href)) continue;
    const seen = byHref.get(href);
    if (seen) {
      if (!seen.text && text) seen.text = text;
      continue;
    }
    byHref.set(href, { href, text, domain: linkDomain(href) });
  }
  return [...byHref.values()].filter((l) => l.domain !== '');
};

/**
 * The links outside Plan ₿ Academy the chapters cite, chapter by chapter,
 * each link once per chapter (its first text kept). Computed once per course.
 */
export const citedLinks: (
  course: Pick<CourseResponse, 'parts'>,
) => LinkGroup[] = perCourse((course) =>
  courseChapters(course).flatMap((chapter) => {
    const links = chapterLinks(chapter);
    return links.length > 0
      ? [{ chapter: { number: chapter.number, title: chapter.title }, links }]
      : [];
  }),
);

// ------------------------------------------------------------- the tab

/** True when the facts query found at least one verified fact. */
export const hasSourceFacts = (
  data: CourseSourcesData | null | undefined,
): boolean => (data?.entries.length ?? 0) > 0;

/**
 * The tab, for an academy: on when it turns it on and the course has
 * verified facts (`data.hasSourceFacts`, from the facts query) or cites
 * outside links.
 */
export const sourcesFeature = (
  features: Pick<Features, 'sources'> = academy.features,
): Feature => ({
  id: 'sources',
  tab: {
    id: 'sources',
    label: 'features.sources.tab',
    path: 'sources',
    onlyForLoggedIn: false,
    appliesTo: (course: CourseResponse, data?: CourseFeatureData) =>
      features.sources &&
      (data?.hasSourceFacts === true || citedLinks(course).length > 0),
  },
});

export const sources = sourcesFeature();

// ------------------------------------------------ the bibliography

/**
 * The point is to put every source forward, academically, not to say what
 * is verified. One numbered reference list, chapter by chapter in the
 * course's order: the works of `sources.yml` (author, date, title,
 * reference, link) and the outside links the chapter cites, once each. Claims, statuses and notes stay in
 * the file; they are not shown.
 */
export interface Citation {
  author: string | null;
  /** A publication date; "consulted …" dates are not one (null). */
  date: string | null;
  title: string | null;
  reference: string | null;
  url: string | null;
  domain: string | null;
}

export interface CitationGroup {
  chapter: ChapterHeading;
  citations: Citation[];
}

/** A publication date, or null (empty, "consulted 2026-12-03", "n.d."). */
export const publicationDate = (
  date: string | null | undefined,
): string | null => {
  const d = date?.trim();
  if (!d || /^(consult|accessed|n\.?\s?d\.?$|s\.?\s?d\.?$)/i.test(d))
    return null;
  return d;
};

const urlKey = (url: string): string =>
  url
    .trim()
    .replace(/^https?:\/\/(www\.)?/i, '')
    .replace(/[/#]+$/, '')
    .toLowerCase();

const citationKey = (c: Citation): string =>
  c.url
    ? `u:${urlKey(c.url)}`
    : `t:${(c.title ?? '').toLowerCase()}|${(c.reference ?? '').toLowerCase()}`;

/**
 * The bibliography of the course: for each chapter in reading order, the
 * works its verified facts rest on, then the outside links its text cites,
 * each work once per chapter. Facts whose chapter matched none come last,
 * under their English chapter title.
 */
export const bibliography = (
  course: Pick<CourseResponse, 'parts'>,
  data: CourseSourcesData | null | undefined,
): CitationGroup[] => {
  const facts = factsByChapter(course, data);
  const links = citedLinks(course);
  const byChapter = new Map<string, Citation[]>();
  const key = (h: ChapterHeading) => `${h.number ?? ''}|${h.title}`;
  const add = (heading: ChapterHeading, list: Citation[]) => {
    const k = key(heading);
    const seen = new Set((byChapter.get(k) ?? []).map(citationKey));
    const out = byChapter.get(k) ?? [];
    for (const c of list) {
      const ck = citationKey(c);
      if (seen.has(ck)) continue;
      seen.add(ck);
      out.push(c);
    }
    byChapter.set(k, out);
  };
  for (const group of facts) {
    add(
      group.chapter,
      group.entries.flatMap((e) =>
        e.sources.map((s) => ({
          author: s.author?.trim() || null,
          date: publicationDate(s.date),
          title: s.title?.trim() || null,
          reference:
            s.reference && s.reference !== s.title ? s.reference : null,
          url: s.url,
          domain: s.url ? linkDomain(s.url) || null : null,
        })),
      ),
    );
  }
  for (const group of links) {
    add(
      group.chapter,
      group.links.map((l) => ({
        author: null,
        date: null,
        title: l.text,
        reference: null,
        url: l.href,
        domain: l.domain || null,
      })),
    );
  }
  // the course's order, then the facts tied to no chapter
  const headings: ChapterHeading[] = [
    ...courseChapters(course).map((c) => ({
      number: c.number,
      title: c.title,
    })),
    ...facts.filter((g) => g.chapter.number === null).map((g) => g.chapter),
  ];
  const done = new Set<string>();
  return headings.flatMap((h) => {
    const k = key(h);
    const citations = byChapter.get(k);
    if (done.has(k) || !citations || citations.length === 0) return [];
    done.add(k);
    return [{ chapter: h, citations }];
  });
};

/**
 * What the sources page shows once it knows: the sources tab depends on a
 * query (`sources.yml`) the tab row may not have yet, so the page decides
 * itself, by the same rule. A paid course without access shows the locked
 * notice; a course with nothing to list goes back to the course page.
 */
export type SourcesPageView = 'loading' | 'locked' | 'course-home' | 'list';

export const sourcesPageView = ({
  ready,
  needsAccess,
  references,
}: {
  ready: boolean;
  needsAccess: boolean;
  references: number;
}): SourcesPageView => {
  if (needsAccess) return 'locked';
  if (!ready) return 'loading';
  return references > 0 ? 'list' : 'course-home';
};
