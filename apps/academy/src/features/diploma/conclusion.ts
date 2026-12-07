/**
 * The diploma block of the course conclusion, in browser mode (feature
 * `diploma: 'browser'`): which diploma tab it leads to, and what this
 * browser remembers of the exam (the diploma's localStorage, read through
 * `loadState`). Plain TypeScript, no DOM, no React: the unit tests import it
 * as is; `conclusion-diploma.tsx` renders it.
 */
import {
  browserStorage,
  certifiedResult,
  type DiplomaState,
  emptyState,
  type KeyValueStorage,
  loadState,
} from './diploma.ts';

/** The route of the diploma tab, under `/courses/$courseId/`. */
export type DiplomaRoute = 'retake-exam' | 'single-trial-exam';

type ExamFlags =
  | { isCourseExam?: boolean; isSingleTrialExam?: boolean }
  | null
  | undefined;

interface CourseExams {
  hasAssignment?: boolean | null;
  parts: readonly { chapters: readonly ExamFlags[] }[];
}

/**
 * The diploma tab of a course, as `get-tabs.tsx` + `brandDiplomaTabs` keep
 * it: the course exam's when the course has one, the single-trial exam's
 * (or the assignment's) otherwise, none for a course without an exam.
 */
export const diplomaRoute = (course: CourseExams): DiplomaRoute | null => {
  const chapters = course.parts.flatMap((part) => part.chapters);
  if (chapters.some((chapter) => chapter?.isCourseExam)) return 'retake-exam';
  if (
    chapters.some((chapter) => chapter?.isSingleTrialExam) ||
    course.hasAssignment
  )
    return 'single-trial-exam';
  return null;
};

/** Where the learner stands, from this browser's results. */
export type ConclusionOutcome =
  | { status: 'notTaken' }
  | { status: 'passed' | 'failed'; score: number; startedAt: number };

/** Passed: the certified (best passed) result; failed: the best score so far. */
export const conclusionOutcome = (state: DiplomaState): ConclusionOutcome => {
  const certified = certifiedResult(state);
  if (certified)
    return {
      status: 'passed',
      score: certified.score,
      startedAt: certified.startedAt,
    };
  const best = state.results.reduce<DiplomaState['results'][number] | null>(
    (top, result) => (!top || result.score > top.score ? result : top),
    null,
  );
  return best
    ? { status: 'failed', score: best.score, startedAt: best.startedAt }
    : { status: 'notTaken' };
};

/** The outcome stored for a course; "not taken" whenever storage fails. */
export const readConclusionOutcome = (
  courseId: string,
  storage: KeyValueStorage | null = browserStorage(),
): ConclusionOutcome => {
  try {
    return conclusionOutcome(loadState(courseId, storage));
  } catch {
    return conclusionOutcome(emptyState());
  }
};

/**
 * The fields of the server's exam results that the conclusion's steps read
 * (`succeeded`, `score`, `startedAt`), from the browser's outcome; undefined
 * when the exam was never taken, as when the server has no result.
 */
export const localExamResults = (
  outcome: ConclusionOutcome,
): { succeeded: boolean; score: number; startedAt: Date } | undefined =>
  outcome.status === 'notTaken'
    ? undefined
    : {
        succeeded: outcome.status === 'passed',
        score: outcome.score,
        startedAt: new Date(outcome.startedAt),
      };

/**
 * Final steps as tabs: the tab the conclusion's button leads to, the
 * diploma tab once the exam is passed, the exam tab before.
 */
export const conclusionTab = (
  outcome: ConclusionOutcome,
): 'exam' | 'diploma' => (outcome.status === 'passed' ? 'diploma' : 'exam');
