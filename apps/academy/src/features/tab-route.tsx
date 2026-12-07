import { type JSX, useContext } from 'react';
import { CourseContext } from '#src/providers/courseContext.tsx';
import { CourseHomeRedirect } from './course-home-redirect.tsx';
import { featureTabView } from './tab-gate.ts';
import type { Feature } from './types.ts';

/**
 * The route component of a feature tab: the page only when the tab applies
 * to the course (feature on, course has the data), as in the tab row;
 * otherwise back to the course page, like the final-step tab routes. The
 * decision is `featureTabView` (`tab-gate.ts`, tested).
 */
export const featureTabRoute = (
  feature: Feature,
  Page: () => JSX.Element | null,
): (() => JSX.Element | null) => {
  const FeatureTabRoute = () => {
    const { course, featureData } = useContext(CourseContext);
    const view = featureTabView(feature, course, featureData);
    if (view === 'loading') return null;
    if (view === 'course-home') return <CourseHomeRedirect />;
    return <Page />;
  };
  return FeatureTabRoute;
};
