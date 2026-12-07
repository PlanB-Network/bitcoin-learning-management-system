/**
 * The filter of the practice mode: the learner narrows the
 * practice to some difficulties and some parts / chapters of the course.
 * Only the axes the course's questions actually offer are shown: a single
 * difficulty, or every question in one chapter, and that axis is gone.
 *
 * A filter holds, per axis, the values kept, or null for "everything"
 * (`null` on both axes = no filter). It is remembered per course in its own
 * localStorage key, checked against the course on load (unknown values
 * dropped; a filter that keeps nothing any more falls back to everything).
 * It touches the practice only, never the final exam or the diploma.
 *
 * Plain TypeScript, no DOM: `practice-stage.tsx` draws the panel, the unit tests import it.
 */
import {
  browserStorage,
  type DiplomaQuestion,
  type KeyValueStorage,
} from './diploma.ts';

export const PRACTICE_FILTER_PREFIX = 'blms.practiceFilter.';

/** The chapter of questions whose chapter is not in the course plan. */
export const OTHER_CHAPTER = '__other';
/** A question with no difficulty. */
export const NO_DIFFICULTY = '';

/** The known levels, easy to hard; any other value comes after them. */
export const DIFFICULTY_ORDER: readonly string[] = [
  'easy',
  'intermediate',
  'hard',
];

export interface PracticeFilter {
  /** Difficulties kept; null: all. */
  difficulties: string[] | null;
  /** Chapter ids kept (`OTHER_CHAPTER` included); null: all. */
  chapters: string[] | null;
}

export const noFilter = (): PracticeFilter => ({
  difficulties: null,
  chapters: null,
});

export const isFiltered = (filter: PracticeFilter): boolean =>
  filter.difficulties !== null || filter.chapters !== null;

/** The course plan as the app gives it (`bookParts`): parts in order, their chapters in order. */
export interface PlanPart {
  title: string;
  chapters: readonly { chapterId: string; title: string }[];
}

export interface TopicChapter {
  id: string;
  /** `2.3`, numbered as the book; '' for the other questions. */
  number: string;
  title: string;
  count: number;
}

export interface TopicPart {
  /** The part's number in the plan, null for the other questions. */
  number: number | null;
  title: string;
  count: number;
  chapters: TopicChapter[];
}

export interface DifficultyOption {
  value: string;
  count: number;
}

/** What the questions offer to filter on; an axis with fewer than two values is not offered. */
export interface FilterOptions {
  difficulties: DifficultyOption[];
  parts: TopicPart[];
  /** Every chapter id of `parts`, in order. */
  chapterIds: string[];
}

const difficultyOf = (q: DiplomaQuestion): string =>
  typeof q.difficulty === 'string' ? q.difficulty.trim() : NO_DIFFICULTY;

const rank = (value: string) => {
  const i = DIFFICULTY_ORDER.indexOf(value);
  if (i >= 0) return i;
  return value === NO_DIFFICULTY
    ? DIFFICULTY_ORDER.length + 1
    : DIFFICULTY_ORDER.length;
};

/**
 * The difficulties and topics of the pool. Parts and chapters are numbered
 * by their place in the plan (as the book numbers them), then the ones
 * without a question are dropped; questions whose chapter is not in the
 * plan form one last group, "other questions".
 */
export const filterOptions = (
  pool: readonly DiplomaQuestion[],
  plan: readonly PlanPart[] | null | undefined,
): FilterOptions => {
  const levels = new Map<string, number>();
  for (const q of pool)
    levels.set(difficultyOf(q), (levels.get(difficultyOf(q)) ?? 0) + 1);
  const difficulties = [...levels]
    .map(([value, count]) => ({ value, count }))
    .sort(
      (a, b) => rank(a.value) - rank(b.value) || a.value.localeCompare(b.value),
    );

  const perChapter = new Map<string, number>();
  for (const q of pool) {
    if (q.chapterId)
      perChapter.set(q.chapterId, (perChapter.get(q.chapterId) ?? 0) + 1);
  }
  const parts: TopicPart[] = [];
  const planned = new Set<string>();
  (plan ?? []).forEach((part, pi) => {
    const chapters = (part.chapters ?? [])
      .map((chapter, ci) => {
        planned.add(chapter.chapterId);
        return {
          id: chapter.chapterId,
          number: `${pi + 1}.${ci + 1}`,
          title: chapter.title,
          count: perChapter.get(chapter.chapterId) ?? 0,
        };
      })
      .filter((chapter) => chapter.count > 0);
    if (chapters.length > 0) {
      parts.push({
        number: pi + 1,
        title: part.title,
        count: chapters.reduce((n, c) => n + c.count, 0),
        chapters,
      });
    }
  });
  const others = pool.filter(
    (q) => !q.chapterId || !planned.has(q.chapterId),
  ).length;
  if (others > 0) {
    parts.push({
      number: null,
      title: '',
      count: others,
      chapters: [{ id: OTHER_CHAPTER, number: '', title: '', count: others }],
    });
  }
  const chapterIds = parts.flatMap((part) => part.chapters.map((c) => c.id));
  return {
    difficulties: difficulties.length > 1 ? difficulties : [],
    parts: chapterIds.length > 1 ? parts : [],
    chapterIds: chapterIds.length > 1 ? chapterIds : [],
  };
};

/** True when the course offers something to filter on. */
export const canFilter = (options: FilterOptions): boolean =>
  options.difficulties.length > 0 || options.chapterIds.length > 0;

/** The chapter a question counts under (`OTHER_CHAPTER` outside the plan). */
export const chapterOf = (
  q: DiplomaQuestion,
  options: FilterOptions,
): string =>
  q.chapterId && options.chapterIds.includes(q.chapterId)
    ? q.chapterId
    : OTHER_CHAPTER;

export const matchesFilter = (
  q: DiplomaQuestion,
  filter: PracticeFilter,
  options: FilterOptions,
): boolean =>
  (filter.difficulties === null ||
    filter.difficulties.includes(difficultyOf(q))) &&
  (filter.chapters === null || filter.chapters.includes(chapterOf(q, options)));

/** The questions of the pool the filter keeps. */
export const filterPool = (
  pool: readonly DiplomaQuestion[],
  filter: PracticeFilter,
  options: FilterOptions,
): DiplomaQuestion[] => pool.filter((q) => matchesFilter(q, filter, options));

/**
 * The counts the panel shows next to each choice, given the choices of the
 * OTHER axis (a difficulty counts the questions of the chapters kept, a
 * chapter the questions of the difficulties kept).
 */
export const filterCounts = (
  pool: readonly DiplomaQuestion[],
  filter: PracticeFilter,
  options: FilterOptions,
): {
  difficulties: Map<string, number>;
  chapters: Map<string, number>;
  total: number;
} => {
  const difficulties = new Map<string, number>();
  const chapters = new Map<string, number>();
  let total = 0;
  for (const q of pool) {
    const level = difficultyOf(q);
    const chapter = chapterOf(q, options);
    const levelKept =
      filter.difficulties === null || filter.difficulties.includes(level);
    const chapterKept =
      filter.chapters === null || filter.chapters.includes(chapter);
    if (chapterKept)
      difficulties.set(level, (difficulties.get(level) ?? 0) + 1);
    if (levelKept) chapters.set(chapter, (chapters.get(chapter) ?? 0) + 1);
    if (levelKept && chapterKept) total += 1;
  }
  return { difficulties, chapters, total };
};

/**
 * The filter, checked against what the course offers: unknown values
 * dropped, an axis the course does not offer (or kept whole) becomes null,
 * and a filter that keeps no question falls back to no filter.
 */
export const normalizeFilter = (
  filter: PracticeFilter,
  pool: readonly DiplomaQuestion[],
  options: FilterOptions,
): PracticeFilter => {
  const axis = (
    kept: string[] | null,
    offered: readonly string[],
  ): string[] | null => {
    if (kept === null || offered.length === 0) return null;
    const known = offered.filter((value) => kept.includes(value));
    return known.length === 0 || known.length === offered.length ? null : known;
  };
  const out: PracticeFilter = {
    difficulties: axis(
      filter.difficulties,
      options.difficulties.map((d) => d.value),
    ),
    chapters: axis(filter.chapters, options.chapterIds),
  };
  return filterPool(pool, out, options).length > 0 ? out : noFilter();
};

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

/** The stored filter of a course, unchecked (no filter when missing, broken or blocked). */
export const loadPracticeFilter = (
  courseId: string,
  storage: KeyValueStorage | null = browserStorage(),
): PracticeFilter => {
  try {
    const raw = storage?.getItem(PRACTICE_FILTER_PREFIX + courseId);
    if (!raw) return noFilter();
    const data = JSON.parse(raw);
    return {
      difficulties: isStringArray(data?.difficulties)
        ? data.difficulties
        : null,
      chapters: isStringArray(data?.chapters) ? data.chapters : null,
    };
  } catch {
    return noFilter();
  }
};

/** Saves the filter; false when this browser keeps nothing. */
export const savePracticeFilter = (
  courseId: string,
  filter: PracticeFilter,
  storage: KeyValueStorage | null = browserStorage(),
): boolean => {
  try {
    if (!storage) return false;
    storage.setItem(PRACTICE_FILTER_PREFIX + courseId, JSON.stringify(filter));
    return true;
  } catch {
    return false;
  }
};

/**
 * What a filter keeps, for the line under the practice header: the
 * difficulties kept, the whole parts kept by number, the chapters of the
 * parts kept in part by number; null for an axis kept whole.
 */
export const filterScope = (
  filter: PracticeFilter,
  options: FilterOptions,
): {
  difficulties: string[] | null;
  parts: (number | null)[];
  chapters: string[];
} | null => {
  if (!isFiltered(filter)) return null;
  const parts: (number | null)[] = [];
  const chapters: string[] = [];
  const keptIds = filter.chapters;
  if (keptIds !== null) {
    for (const part of options.parts) {
      const kept = part.chapters.filter((c) => keptIds.includes(c.id));
      if (kept.length === 0) continue;
      if (kept.length === part.chapters.length) parts.push(part.number);
      else chapters.push(...kept.map((c) => c.number));
    }
  }
  return { difficulties: filter.difficulties, parts, chapters };
};

// ---- the filter panel: its choices before "Appliquer" ----

/** The panel's choices: every difficulty and chapter ticked. */
export interface FilterDraft {
  difficulties: readonly string[];
  chapters: readonly string[];
}

/** The panel opened on a filter: an axis kept whole has everything ticked. */
export const draftOf = (
  filter: PracticeFilter,
  options: FilterOptions,
): FilterDraft => ({
  difficulties: filter.difficulties ?? options.difficulties.map((d) => d.value),
  chapters: filter.chapters ?? options.chapterIds,
});

/** The panel's choices as a filter (an axis ticked whole = null). */
export const filterOfDraft = (
  draft: FilterDraft,
  options: FilterOptions,
): PracticeFilter => ({
  difficulties:
    options.difficulties.length === 0 ||
    draft.difficulties.length === options.difficulties.length
      ? null
      : options.difficulties
          .map((d) => d.value)
          .filter((v) => draft.difficulties.includes(v)),
  chapters:
    options.chapterIds.length === 0 ||
    draft.chapters.length === options.chapterIds.length
      ? null
      : options.chapterIds.filter((id) => draft.chapters.includes(id)),
});

/** Ticks a value when absent, unticks it when present. */
export const toggled = (values: readonly string[], value: string): string[] =>
  values.includes(value)
    ? values.filter((v) => v !== value)
    : [...values, value];

/** A part's box: ticked, unticked, or in between when some chapters are. */
export const partTick = (
  part: TopicPart,
  chapters: readonly string[],
): boolean | 'indeterminate' => {
  const kept = part.chapters.filter((c) => chapters.includes(c.id)).length;
  if (kept === part.chapters.length) return true;
  return kept > 0 ? 'indeterminate' : false;
};

/** A part ticked (all its chapters in) or unticked (all out). */
export const withPart = (
  chapters: readonly string[],
  part: TopicPart,
  on: boolean,
): string[] => {
  const ids = part.chapters.map((c) => c.id);
  const rest = chapters.filter((id) => !ids.includes(id));
  return on ? [...rest, ...ids] : rest;
};

/**
 * The practice as it opens: the stored filter checked against the course
 * (`changed` when it had to be, then it is saved again and the practice
 * starts a fresh cycle), the questions it keeps, the practice within them.
 */
export const openPractice = (
  pool: readonly DiplomaQuestion[],
  plan: readonly PlanPart[] | null | undefined,
  storedFilter: PracticeFilter,
): {
  offered: FilterOptions;
  filter: PracticeFilter;
  activeIds: string[];
  changed: boolean;
} => {
  const offered = filterOptions(pool, plan);
  const filter = normalizeFilter(storedFilter, pool, offered);
  return {
    offered,
    filter,
    activeIds: filterPool(pool, filter, offered).map((q) => q.id),
    changed: JSON.stringify(storedFilter) !== JSON.stringify(filter),
  };
};
