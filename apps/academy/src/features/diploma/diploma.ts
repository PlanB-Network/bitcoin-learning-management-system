/**
 * The diploma in the browser (feature `diploma: 'browser'`):
 * anyone, logged in or not, takes the course exam in the browser and prints
 * a self-issued certificate. Nothing is sent to the server: questions come
 * from a public read-only query (`content.getCourseQuizQuestions`), grading
 * happens here, progress and results stay in this browser's localStorage.
 * The diploma is unverified by design, so shipping the correct answers to
 * the client is acceptable.
 *
 * The exam keeps the rules of Plan ₿ Academy's course exam:
 * - 40 questions: up to 20 hard, 15 intermediate, 5 easy, a missing level
 *   made up by the easier ones (`insertCourseExamQuestionsQuery`,
 *   `packages/service-user/.../insert-exam-attempt.ts`);
 * - answers in alphabetical order (`getPartialExamQuestionsQuery`);
 * - 60 seconds per question, sent when the time is up
 *   (`EXAM_QUESTION_DURATION_SECONDS`, `exam-session.tsx`);
 * - passed at 80 % of correct answers, score rounded
 *   (`createCompleteExamAttempt`, `complete-exam.ts`).
 * One difference: a failed exam can be retaken at once (no 24 h wait).
 *
 * Plain TypeScript, no DOM, no React: the unit tests and the static harness
 * import it as is.
 */

export const EXAM_QUESTION_COUNT = 40;
export const EXAM_QUESTION_DURATION_SECONDS = 60;
export const PASS_RATIO = 0.8;
/** Per level, as the server picks them: hard, intermediate, easy. */
const LEVELS = { hard: 20, intermediate: 15, easy: 5 } as const;

export type Difficulty = 'easy' | 'intermediate' | 'hard';

/** A quiz question with its answers, as the public query returns it. */
export interface DiplomaQuestion {
  id: string;
  difficulty: string;
  question: string;
  answer: string;
  wrongAnswers: readonly string[];
  explanation?: string | null;
  chapterId?: string;
}

/** One answer shown to the learner; order 0 is the correct one. */
export interface ExamAnswer {
  order: number;
  text: string;
}

/** Questions the exam can use: a question and a correct answer, at least one wrong one. */
export const usableQuestions = (
  rows: readonly DiplomaQuestion[] | null | undefined,
): DiplomaQuestion[] =>
  (rows ?? []).filter(
    (row) =>
      row?.id &&
      row.question?.trim() &&
      row.answer?.trim() &&
      (row.wrongAnswers ?? []).some((wrong) => wrong?.trim()),
  );

const shuffled = <T>(items: readonly T[], random: () => number): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/**
 * The exam's questions, picked as the server picks them: up to 20 hard,
 * 15 + (20 − hard) intermediate, 5 + (20 − hard) + (15 − intermediate)
 * easy, 40 at most, in that order.
 */
export const pickExamQuestions = (
  pool: readonly DiplomaQuestion[],
  random: () => number = Math.random,
): DiplomaQuestion[] => {
  const usable = usableQuestions(pool);
  const level = (difficulty: Difficulty) =>
    shuffled(
      usable.filter((q) => q.difficulty === difficulty),
      random,
    );
  const hard = level('hard').slice(0, LEVELS.hard);
  const intermediate = level('intermediate').slice(
    0,
    LEVELS.intermediate + Math.max(0, LEVELS.hard - hard.length),
  );
  const easy = level('easy').slice(
    0,
    LEVELS.easy +
      Math.max(
        0,
        LEVELS.hard - hard.length + (LEVELS.intermediate - intermediate.length),
      ),
  );
  return [...hard, ...intermediate, ...easy].slice(0, EXAM_QUESTION_COUNT);
};

/** The answers of a question, correct one included, in alphabetical order. */
export const examAnswers = (question: DiplomaQuestion): ExamAnswer[] =>
  [
    { order: 0, text: question.answer },
    ...question.wrongAnswers
      .slice(0, 3)
      .map((text, i) => ({ order: i + 1, text })),
  ]
    .filter((answer) => answer.text?.trim())
    .sort((a, b) => a.text.localeCompare(b.text));

export interface Grade {
  correct: number;
  total: number;
  /** Percentage of correct answers, rounded. */
  score: number;
  passed: boolean;
}

/** Answers chosen, by question id: the order of the answer (0 = correct). */
export type Answers = Readonly<Record<string, number>>;

/** Grades an exam: passed with at least 80 % of correct answers. */
export const gradeExam = (
  questionIds: readonly string[],
  answers: Answers,
): Grade => {
  const total = questionIds.length;
  const correct = questionIds.filter((id) => answers[id] === 0).length;
  return {
    correct,
    total,
    score: total === 0 ? 0 : Math.round((correct / total) * 100),
    passed: total > 0 && correct >= total * PASS_RATIO,
  };
};

/** The exam in progress. */
export interface Attempt {
  questionIds: string[];
  /** ms since epoch. */
  startedAt: number;
  answers: Record<string, number>;
}

/** A finished exam. */
export interface ExamResult extends Grade {
  questionIds: string[];
  answers: Record<string, number>;
  startedAt: number;
  finishedAt: number;
}

/** What this browser remembers of a course's diploma. */
export interface DiplomaState {
  attempt: Attempt | null;
  results: ExamResult[];
  /** The name typed for the certificate. */
  name: string;
}

export const emptyState = (): DiplomaState => ({
  attempt: null,
  results: [],
  name: '',
});

/** Seconds left in an attempt (60 s per question since it started). */
export const secondsLeft = (attempt: Attempt, now: number): number =>
  Math.max(
    0,
    Math.ceil(
      (attempt.startedAt +
        attempt.questionIds.length * EXAM_QUESTION_DURATION_SECONDS * 1000 -
        now) /
        1000,
    ),
  );

export const startAttempt = (
  pool: readonly DiplomaQuestion[],
  now: number,
  random: () => number = Math.random,
): Attempt => ({
  questionIds: pickExamQuestions(pool, random).map((q) => q.id),
  startedAt: now,
  answers: {},
});

/** Ends an attempt: its grade, kept with the answers given. */
export const finishAttempt = (attempt: Attempt, now: number): ExamResult => ({
  ...gradeExam(attempt.questionIds, attempt.answers),
  questionIds: attempt.questionIds,
  answers: { ...attempt.answers },
  startedAt: attempt.startedAt,
  finishedAt: now,
});

/** The result the certificate shows: the best passed one, earliest first on a tie. */
export const certifiedResult = (state: DiplomaState): ExamResult | null =>
  state.results
    .filter((result) => result.passed)
    .reduce<ExamResult | null>(
      (best, result) => (!best || result.score > best.score ? result : best),
      null,
    );

// ---- storage: one key per course, every access guarded ----

/** Key prefix in localStorage, followed by the course id. */
export const STORAGE_PREFIX = 'blms.diploma.';

export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** The browser's localStorage, or null where it is blocked or missing. */
export const browserStorage = (): KeyValueStorage | null => {
  try {
    const storage = globalThis.localStorage;
    return storage ?? null;
  } catch {
    return null;
  }
};

const isNumberRecord = (value: unknown): value is Record<string, number> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((v) => typeof v === 'number');

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((v) => typeof v === 'string');

const asAttempt = (value: unknown): Attempt | null => {
  const v = value as Partial<Attempt> | null;
  return v &&
    isStringArray(v.questionIds) &&
    typeof v.startedAt === 'number' &&
    isNumberRecord(v.answers)
    ? { questionIds: v.questionIds, startedAt: v.startedAt, answers: v.answers }
    : null;
};

const asResult = (value: unknown): ExamResult | null => {
  const v = value as Partial<ExamResult> | null;
  const attempt = asAttempt(v);
  return attempt && v && typeof v.finishedAt === 'number'
    ? {
        ...attempt,
        ...gradeExam(attempt.questionIds, attempt.answers),
        finishedAt: v.finishedAt,
      }
    : null;
};

/**
 * What this browser remembers of the course; an empty state when storage
 * is blocked, missing, or holds something unreadable. Grades are computed
 * again from the answers, never read back.
 */
export const loadState = (
  courseId: string,
  storage: KeyValueStorage | null = browserStorage(),
): DiplomaState => {
  try {
    const raw = storage?.getItem(STORAGE_PREFIX + courseId);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<DiplomaState>;
    return {
      attempt: asAttempt(parsed.attempt),
      results: Array.isArray(parsed.results)
        ? parsed.results
            .map(asResult)
            .filter((r): r is ExamResult => r !== null)
        : [],
      name: typeof parsed.name === 'string' ? parsed.name : '',
    };
  } catch {
    return emptyState();
  }
};

/** Saves the state; false when storage refused it (the page goes on in memory). */
export const saveState = (
  courseId: string,
  state: DiplomaState,
  storage: KeyValueStorage | null = browserStorage(),
): boolean => {
  try {
    if (!storage) return false;
    storage.setItem(STORAGE_PREFIX + courseId, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
};
