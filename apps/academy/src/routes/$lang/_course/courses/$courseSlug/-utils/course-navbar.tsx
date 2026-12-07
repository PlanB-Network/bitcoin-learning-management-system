import type { CourseProgressExtended, CourseResponse } from '@blms/types';
import type { ReactNode } from 'react';
import type { Tab } from '#src/components/ui/secondary-navbar.tsx';
import type { CourseFeatureData } from '#src/features/types.ts';
import { CourseTitle } from '../-components/course-title.tsx';
import { getTabs } from './get-tabs.tsx';

/**
 * The top bar of every page of a course (the course title in the navbar,
 * the course tabs under it), spread into `PageLayout` so that each tab of
 * the course shows the same bar.
 */
export const courseNavbar = (
  course: CourseResponse | null | undefined,
  courseProgress: CourseProgressExtended | undefined,
  /** What the feature tabs need (`CourseContext.featureData`). */
  featureData?: CourseFeatureData,
): { navbarTitle?: ReactNode; tabs: Tab[] } =>
  course
    ? {
        navbarTitle: <CourseTitle course={course} />,
        tabs: getTabs(course, courseProgress, featureData),
      }
    : { tabs: [] };
