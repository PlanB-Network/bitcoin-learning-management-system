/**
 * The course tab row as the academy orders it (`features.courseTabs`,
 * `features.diploma`, `features.finalSteps` of its config), applied by
 * `get-tabs.tsx` after every tab is pushed.
 */
import { academy } from '../brands/academy.ts';
import type { Features } from '../brands/schema.ts';

/**
 * The course tabs in the academy's order. With `overviewHome`, the overview
 * comes first, pointing to the presentation page; the `last` tabs close the
 * row in their order. The defaults leave the row as it is.
 */
export const brandTabOrder = <T extends { id: string; href: string }>(
  tabs: T[],
  presentationHref: string,
  features: Pick<Features, 'courseTabs'> = academy.features,
): T[] => {
  const { overviewHome, last } = features.courseTabs;
  const overview = overviewHome
    ? tabs
        .filter((tab) => tab.id === 'overview')
        .map((tab) => ({ ...tab, href: presentationHref }))
    : [];
  const placed = (tab: T) =>
    (overviewHome && tab.id === 'overview') || last.includes(tab.id);
  const closing = last.flatMap((id) => tabs.filter((tab) => tab.id === id));
  return [...overview, ...tabs.filter((tab) => !placed(tab)), ...closing];
};

/** The course tabs that lead to the diploma. */
export const DIPLOMA_TABS: readonly string[] = [
  'retakeExam',
  'singleTrialExam',
];

/**
 * The diploma tabs for this academy. With the diploma in the browser they
 * are open to logged-out learners, and a course with both exams keeps one
 * diploma tab (the course exam's); when the final steps are tabs there is
 * none: the exam and diploma tabs replace it. Account mode: unchanged.
 */
export const brandDiplomaTabs = <
  T extends { id: string; onlyForLoggedIn?: boolean },
>(
  tabs: T[],
  features: Pick<Features, 'diploma' | 'finalSteps'> = academy.features,
): T[] => {
  if (features.diploma !== 'browser') return tabs;
  if (features.finalSteps === 'tabs')
    return tabs.filter((tab) => !DIPLOMA_TABS.includes(tab.id));
  const hasCourseExam = tabs.some((tab) => tab.id === 'retakeExam');
  return tabs
    .filter((tab) => !(hasCourseExam && tab.id === 'singleTrialExam'))
    .map((tab) =>
      DIPLOMA_TABS.includes(tab.id) ? { ...tab, onlyForLoggedIn: false } : tab,
    );
};
