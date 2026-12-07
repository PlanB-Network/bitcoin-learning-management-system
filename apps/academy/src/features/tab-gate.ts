import type { CourseResponse } from '@blms/types';
import type { CourseFeatureData, Feature } from './types.ts';

/**
 * What a feature tab's route shows, as data (`tab-route.tsx` draws it):
 * nothing while the course loads, the page when the tab applies to the
 * course (the academy's option on, the course has the data), else the course
 * page. The rule is the tab row's own (`tab.appliesTo`), so a URL typed by
 * hand never opens a tab the row does not offer. Pure, no React.
 */
export type TabRouteView = 'loading' | 'page' | 'course-home';

export const featureTabView = (
  feature: Feature,
  course: CourseResponse | null | undefined,
  data?: CourseFeatureData,
): TabRouteView => {
  if (!course) return 'loading';
  return feature.tab?.appliesTo(course, data) ? 'page' : 'course-home';
};
