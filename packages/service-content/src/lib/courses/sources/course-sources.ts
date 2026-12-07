import path from 'node:path';

import type {
  CourseSourceEntry,
  CourseSourceRef,
  CourseSources,
} from '@blms/types';

/**
 * The verified facts of a course, `courses/<index>/sources/sources.yml`
 * in the content repository (one entry per claim of the course, with its
 * status and its sources; the entries are written in English). The sync
 * does not import this file (`course-files.ts` keeps course.yml and the
 * markdown only): the API reads it from the content clone on request.
 *
 * Keys are English (`chapter`, `claim`, `status`, `before`, `checked`;
 * per source `title`, `author`, `type`); the French keys of the first files
 * (`chapitre`, `affirmation`, `statut`, `avant`, `consulte`, `titre`,
 * `auteur`) and values (`verifiee`, `corrigee`, `attribuee`, `contestee`,
 * `primaire`, `secondaire`) are read as legacy aliases until the content
 * repository migrates. An English key wins over its alias.
 *
 * Everything here is pure and defensive: a file of another shape gives
 * `null` or drops the entries it cannot read, it never throws.
 */

export type { CourseSourceEntry, CourseSourceRef, CourseSources };

/** English key → its legacy French alias. */
export const LEGACY_KEYS = {
  chapter: 'chapitre',
  claim: 'affirmation',
  status: 'statut',
  before: 'avant',
  checked: 'consulte',
  title: 'titre',
  author: 'auteur',
} as const;

const STATUSES: Readonly<Record<string, CourseSourceEntry['status']>> = {
  verified: 'verified',
  corrected: 'corrected',
  attributed: 'attributed',
  disputed: 'disputed',
  // legacy values
  verifiee: 'verified',
  corrigee: 'corrected',
  attribuee: 'attributed',
  contestee: 'disputed',
};

const SOURCE_TYPES: Readonly<Record<string, CourseSourceRef['type']>> = {
  primary: 'primary',
  secondary: 'secondary',
  // legacy values
  primaire: 'primary',
  secondaire: 'secondary',
};

/** Biggest sources.yml read (btc101's entries are about 20 kB). */
export const MAX_SOURCES_BYTES = 2_000_000;

/** A course index safe to put in a path: `btc101`, `his-203`, never `../x`. */
export const isCourseIndex = (index: unknown): index is string =>
  typeof index === 'string' && /^[a-z0-9-]+$/.test(index) && index.length <= 64;

/**
 * The sources file of a course in the content clone (`contentDirectory`,
 * from `computeSyncDirectory` of `@blms/github`), or null for an unsafe
 * index or no clone.
 */
export const courseSourcesFile = (
  contentDirectory: string,
  index: string,
): string | null =>
  isCourseIndex(index) && contentDirectory
    ? path.join(contentDirectory, 'courses', index, 'sources', 'sources.yml')
    : null;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The value of an English key, else of its legacy French alias. */
const field = (
  record: Record<string, unknown>,
  key: keyof typeof LEGACY_KEYS,
): unknown => record[key] ?? record[LEGACY_KEYS[key]];

/** A scalar as text: YAML gives numbers for `1979` and dates for `2026-12-03`. */
const text = (value: unknown): string | null => {
  if (typeof value === 'string') return value.trim() || null;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return null;
};

/** A known value (English or legacy) in its English form, else null. */
const known = <T>(table: Readonly<Record<string, T>>, value: unknown) => {
  const key = text(value);
  return key && Object.hasOwn(table, key) ? table[key] : null;
};

const httpUrl = (value: unknown): string | null => {
  const url = text(value);
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
      ? url
      : null;
  } catch {
    return null;
  }
};

const normalTitle = (title: string) => title.trim().toLowerCase();

const sourceRef = (value: unknown): CourseSourceRef | null => {
  if (!isRecord(value)) return null;
  const url = httpUrl(value.url);
  const reference = text(value.reference);
  const title = text(field(value, 'title')) ?? reference ?? url;
  if (!title) return null;
  return {
    title,
    author: text(field(value, 'author')),
    date: text(value.date),
    url,
    reference,
    type: known(SOURCE_TYPES, value.type),
  };
};

const sourceEntry = (
  value: unknown,
  chapterIds: ReadonlyMap<string, string>,
): CourseSourceEntry | null => {
  if (!isRecord(value)) return null;
  const claim = text(field(value, 'claim'));
  const status = known(STATUSES, field(value, 'status'));
  if (!claim || !status) return null;
  const chapter = text(field(value, 'chapter')) ?? '';
  const sources = Array.isArray(value.sources)
    ? value.sources.flatMap((s) => {
        const ref = sourceRef(s);
        return ref ? [ref] : [];
      })
    : [];
  return {
    chapter,
    chapterId: chapterIds.get(normalTitle(chapter)) ?? null,
    passage: text(value.passage),
    claim,
    status,
    before: text(field(value, 'before')),
    sources,
    note: text(value.note),
    checked: text(field(value, 'checked')),
  };
};

/**
 * The entries of a parsed sources.yml that have a claim and a known status
 * (the others are dropped), each tied to its chapter when its English title
 * is one of `chapterIds` (English title → chapter id). Null when the file is
 * not a list or no entry is readable.
 */
export const readCourseSources = (
  data: unknown,
  courseIndex: string,
  chapterIds: ReadonlyMap<string, string> = new Map(),
): CourseSources | null => {
  if (!Array.isArray(data)) return null;
  const entries = data.flatMap((value) => {
    const entry = sourceEntry(value, chapterIds);
    return entry ? [entry] : [];
  });
  return entries.length > 0 ? { courseIndex, entries } : null;
};

/** English chapter titles → chapter ids, for `readCourseSources`. */
export const chapterIdsByTitle = (
  rows: readonly { chapterId: string | null; title: string | null }[],
): Map<string, string> => {
  const map = new Map<string, string>();
  for (const { chapterId, title } of rows) {
    if (chapterId && title && !map.has(normalTitle(title))) {
      map.set(normalTitle(title), chapterId);
    }
  }
  return map;
};
