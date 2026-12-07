/**
 * The exam, the diploma and the review as course tabs
 * (`features.finalSteps: 'tabs'`, which needs `diploma: 'browser'`). The
 * course markdown ends with three empty chapters, one tag each:
 * `isCourseReview`, `isCourseExam` (or `isSingleTrialExam`) and
 * `isCourseConclusion`; with `'chapters'` (Plan ₿ Academy) the chapter page
 * draws them, and the markdown does not change either way.
 *
 * - exam (`/courses/<id>/exam`): the browser exam (presentation,
 *   exam, result with the answers review; `../diploma/`, part `'exam'`),
 *   open to everyone. On a pass, "Obtenir mon attestation →" leads to:
 * - diploma (`/courses/<id>/diploma`): the name, the certificate and
 *   "Enregistrer en PDF" (part `'certificate'`); before a pass, a short
 *   message, the best score if any, and a button to the exam tab. In place
 *   of Plan ₿'s diploma tab: the old `retake-exam` / `single-trial-exam`
 *   URLs lead here.
 * - review (`/courses/<id>/review`): Plan ₿'s course review form,
 *   unchanged: saving a review needs an account, so a logged-out reader sees
 *   the form disabled and the app's sign-in prompt when touching it.
 * - The review and exam chapters stay in the chapter list (numbering,
 *   progress, previous / next) as short cards that lead to the tabs; the
 *   conclusion stays the last chapter, its steps lead to the tabs.
 *
 * Plain TypeScript, no React: the unit tests import it as is.
 */
import type { CourseResponse } from '@blms/types';
import { academy } from '../../brands/academy.ts';
import type { Features } from '../../brands/schema.ts';
import { diplomaRoute } from '../diploma/conclusion.ts';
import type { Translate } from '../text.ts';
import type { Feature } from '../types.ts';

/** The tabs: tab id = path under `/courses/<courseId>/`. */
export type FinalStep = 'exam' | 'diploma' | 'review';

export const FINAL_STEPS: readonly FinalStep[] = ['exam', 'diploma', 'review'];

/** The tabs a chapter of the final section stands for (no diploma chapter). */
export type ChapterStep = Exclude<FinalStep, 'diploma'>;

interface StepFlags {
  isCourseExam?: boolean | null;
  isSingleTrialExam?: boolean | null;
  isCourseReview?: boolean | null;
}

/**
 * The tab a chapter stands for: the exam chapters (course exam or
 * single-trial exam) → `exam`, the review chapter → `review`, any other
 * chapter (the conclusion included) → null.
 */
export const finalStepOf = (
  chapter: StepFlags | null | undefined,
): ChapterStep | null => {
  if (chapter?.isCourseExam || chapter?.isSingleTrialExam) return 'exam';
  if (chapter?.isCourseReview) return 'review';
  return null;
};

/** The URL of a final-step tab, as the course tabs write theirs. */
export const finalStepHref = (courseId: string, step: FinalStep): string =>
  `/courses/${courseId}/${step}`;

type CourseParts = Pick<CourseResponse, 'parts'> &
  Partial<Pick<CourseResponse, 'hasAssignment'>>;

const chaptersOf = (course: Partial<CourseParts> | null | undefined) =>
  (course?.parts ?? []).flatMap((part) => part?.chapters ?? []);

/** True when the course has an exam: a course exam, a single-trial exam or an assignment. */
export const hasExam = (course: Partial<CourseParts>): boolean =>
  diplomaRoute({
    parts: course.parts ?? [],
    hasAssignment: course.hasAssignment,
  }) !== null;

/** True when the course has a review chapter. */
export const hasReview = (course: Partial<CourseParts>): boolean =>
  chaptersOf(course).some((chapter) => chapter?.isCourseReview);

/** The review chapter's id: the review is saved against it, as in its chapter. */
export const reviewChapterOf = (
  course: Partial<CourseParts> | null | undefined,
): { chapterId: string } | null =>
  chaptersOf(course).find((chapter) => chapter?.isCourseReview) ?? null;

export interface FinalStepsText {
  exam: string;
  diploma: string;
  review: string;
  examCard: string;
  examAction: string;
  reviewCard: string;
  reviewAction: string;
}

/** The words of the final steps (`features.finalSteps.*`). */
export const finalStepsText = (t: Translate): FinalStepsText => ({
  exam: t('features.finalSteps.exam'),
  diploma: t('features.finalSteps.diploma'),
  review: t('features.finalSteps.review'),
  examCard: t('features.finalSteps.examCard'),
  examAction: t('features.finalSteps.examAction'),
  reviewCard: t('features.finalSteps.reviewCard'),
  reviewAction: t('features.finalSteps.reviewAction'),
});

/** What the card of a final-step chapter says and where it leads. */
export const finalStepCard = (
  step: ChapterStep,
  courseId: string,
  text: FinalStepsText,
): { text: string; action: string; href: string } =>
  step === 'exam'
    ? {
        text: text.examCard,
        action: text.examAction,
        href: finalStepHref(courseId, 'exam'),
      }
    : {
        text: text.reviewCard,
        action: text.reviewAction,
        href: finalStepHref(courseId, 'review'),
      };

/**
 * The three course tabs, for a brand (a tab only applies when the final
 * steps are tabs and the course has the step), all open to everyone:
 * - exam: the browser exam and its result;
 * - diploma: the certificate, once the exam is passed;
 * - review: the review form. Visible to everyone; the form itself
 *   asks a logged-out reader to sign in (it needs an account to save).
 */
export const finalStepFeatures = (
  features: Pick<Features, 'finalSteps'> = academy.features,
): [Feature, Feature, Feature] => {
  const on = features.finalSteps === 'tabs';
  return [
    {
      id: 'exam',
      tab: {
        id: 'exam',
        label: 'features.finalSteps.exam',
        labelIn: 'course',
        path: 'exam',
        onlyForLoggedIn: false,
        appliesTo: (course) => on && hasExam(course),
      },
    },
    {
      id: 'diploma',
      tab: {
        id: 'diploma',
        label: 'features.finalSteps.diploma',
        labelIn: 'course',
        path: 'diploma',
        onlyForLoggedIn: false,
        appliesTo: (course) => on && hasExam(course),
      },
    },
    {
      id: 'review',
      tab: {
        id: 'review',
        label: 'features.finalSteps.review',
        labelIn: 'course',
        path: 'review',
        onlyForLoggedIn: false,
        appliesTo: (course) => on && hasReview(course),
      },
    },
  ];
};

/** This academy's three tabs, in the feature registry. */
export const [examTab, diplomaTab, reviewTab] = finalStepFeatures();
