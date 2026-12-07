/**
 * Practice mode (practice test) of the exam tab: an
 * endless loop over ALL the course's questions, one at a time, with the
 * answer and its explanation right after each answer. No timer, nothing
 * sent, never counted toward the diploma: its state lives in its own
 * localStorage key, apart from the exam's (`diploma.ts`).
 *
 * The order is shuffled; once every question has come up, the next cycle is
 * shuffled again. A missed question comes back sooner: it is put back
 * `MISSED_GAP` questions later in the queue.
 *
 * Plain TypeScript, no DOM: `practice-stage.tsx` draws it, the unit tests import it.
 */
import { browserStorage, type KeyValueStorage } from './diploma.ts';

export const PRACTICE_PREFIX = 'blms.practice.';
/** The exam / practice choice of the exam tab, remembered for every course. */
export const EXAM_MODE_KEY = 'blms.examMode';

/** A missed question comes back after this many other questions. */
export const MISSED_GAP = 3;

export type ExamMode = 'final' | 'practice';

export interface PracticeState {
  /** Upcoming questions; the first one is the current question. */
  queue: string[];
  /** Questions answered at least once (distinct). */
  seen: string[];
  answered: number;
  correct: number;
  /** The answer given to the current question (feedback shown), null before. */
  last: { id: string; order: number } | null;
}

export const emptyPractice = (): PracticeState => ({
  queue: [],
  seen: [],
  answered: 0,
  correct: 0,
  last: null,
});

/** A shuffled copy (Fisher–Yates). */
export const shuffle = <T>(
  items: readonly T[],
  random: () => number = Math.random,
): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/**
 * A new cycle over every question, shuffled; the question just answered
 * does not open it (no question twice in a row when there are others).
 */
export const newCycle = (
  ids: readonly string[],
  random: () => number = Math.random,
  avoidFirst?: string,
): string[] => {
  const cycle = shuffle(ids, random);
  if (cycle.length > 1 && cycle[0] === avoidFirst) {
    const k = 1 + Math.floor(random() * (cycle.length - 1));
    [cycle[0], cycle[k]] = [cycle[k], cycle[0]];
  }
  return cycle;
};

/**
 * The state for this pool: ids no longer in the pool dropped (the course's
 * questions changed), a queue to start from when empty.
 */
export const practiceFor = (
  state: PracticeState,
  ids: readonly string[],
  random: () => number = Math.random,
): PracticeState => {
  const known = new Set(ids);
  const queue = state.queue.filter((id) => known.has(id));
  const last = state.last && queue[0] === state.last.id ? state.last : null;
  return {
    ...state,
    queue: queue.length > 0 ? queue : newCycle(ids, random),
    seen: state.seen.filter((id) => known.has(id)),
    last,
  };
};

/**
 * The state for a filtered practice (`practice-filter.ts`): the questions
 * seen stay counted against the whole course (`allIds`), the queue holds
 * the filtered questions only (`activeIds`).
 */
export const practiceWithin = (
  state: PracticeState,
  allIds: readonly string[],
  activeIds: readonly string[],
  random: () => number = Math.random,
): PracticeState => {
  const all = new Set(allIds);
  return {
    ...practiceFor(state, activeIds, random),
    seen: state.seen.filter((id) => all.has(id)),
  };
};

/**
 * A new filter applied: a fresh shuffled cycle over the filtered questions,
 * the feedback of the current question dropped; the counters (answered,
 * right, seen) go on.
 */
export const refilterPractice = (
  state: PracticeState,
  activeIds: readonly string[],
  random: () => number = Math.random,
): PracticeState => ({
  ...state,
  queue: newCycle(activeIds, random),
  last: null,
});

/** Answers the current question (once): counters and feedback. */
export const answerPractice = (
  state: PracticeState,
  order: number,
): PracticeState => {
  const id = state.queue[0];
  if (id === undefined || state.last) return state;
  return {
    ...state,
    answered: state.answered + 1,
    correct: state.correct + (order === 0 ? 1 : 0),
    seen: state.seen.includes(id) ? state.seen : [...state.seen, id],
    last: { id, order },
  };
};

/**
 * The next question: the current one leaves the queue, comes back
 * `MISSED_GAP` questions later when it was missed, and a new shuffled cycle
 * starts when the queue is empty.
 */
export const nextPractice = (
  state: PracticeState,
  ids: readonly string[],
  random: () => number = Math.random,
): PracticeState => {
  const [current, ...rest] = state.queue;
  if (current === undefined)
    return { ...state, queue: newCycle(ids, random), last: null };
  const missed = state.last?.id === current && state.last.order !== 0;
  const queue = [...rest];
  if (missed) queue.splice(Math.min(MISSED_GAP, queue.length), 0, current);
  return {
    ...state,
    queue: queue.length > 0 ? queue : newCycle(ids, random, current),
    last: null,
  };
};

/** The live counters; with `within` (a filter), the questions seen among those only. */
export const practiceStats = (
  state: PracticeState,
  total: number,
  within?: readonly string[],
): {
  answered: number;
  correct: number;
  percent: number;
  seen: number;
  total: number;
} => {
  const kept = within ? new Set(within) : null;
  return {
    answered: state.answered,
    correct: state.correct,
    percent:
      state.answered > 0
        ? Math.round((state.correct / state.answered) * 100)
        : 0,
    seen: kept
      ? state.seen.filter((id) => kept.has(id)).length
      : state.seen.length,
    total,
  };
};

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

/** The stored practice of a course; an empty one when missing, broken or blocked. */
export const loadPractice = (
  courseId: string,
  storage: KeyValueStorage | null = browserStorage(),
): PracticeState => {
  try {
    const raw = storage?.getItem(PRACTICE_PREFIX + courseId);
    if (!raw) return emptyPractice();
    const data = JSON.parse(raw);
    if (!data || !isStringArray(data.queue) || !isStringArray(data.seen))
      return emptyPractice();
    const count = (n: unknown) =>
      Number.isInteger(n) && (n as number) >= 0 ? (n as number) : 0;
    const answered = count(data.answered);
    const last =
      data.last &&
      typeof data.last.id === 'string' &&
      Number.isInteger(data.last.order)
        ? { id: data.last.id as string, order: data.last.order as number }
        : null;
    return {
      queue: data.queue,
      seen: data.seen,
      answered,
      correct: Math.min(count(data.correct), answered),
      last,
    };
  } catch {
    return emptyPractice();
  }
};

/** Saves the practice; false when this browser keeps nothing. */
export const savePractice = (
  courseId: string,
  state: PracticeState,
  storage: KeyValueStorage | null = browserStorage(),
): boolean => {
  try {
    if (!storage) return false;
    storage.setItem(PRACTICE_PREFIX + courseId, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
};

/** The remembered choice of the exam tab (the final exam by default). */
export const loadExamMode = (
  storage: KeyValueStorage | null = browserStorage(),
): ExamMode => {
  try {
    return storage?.getItem(EXAM_MODE_KEY) === 'practice'
      ? 'practice'
      : 'final';
  } catch {
    return 'final';
  }
};

export const saveExamMode = (
  mode: ExamMode,
  storage: KeyValueStorage | null = browserStorage(),
): void => {
  try {
    storage?.setItem(EXAM_MODE_KEY, mode);
  } catch {
    // nothing kept: the choice lasts for the page
  }
};
