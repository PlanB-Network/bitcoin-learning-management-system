import type { CourseProgressExtended, CourseResponse } from '@blms/types';
import { createContext, useContext } from 'react';
import type { CourseFeatureData } from '#src/features/types.ts';

export type CourseContextValue = {
  course: CourseResponse | null;
  courseProgress: CourseProgressExtended[] | undefined;
  isLoggedIn: boolean;
  isCoursePaid: boolean | undefined;
  // Data for the feature tabs (useCourseFeatureData), set by the layout
  featureData?: CourseFeatureData;
};

export const CourseContext = createContext<CourseContextValue>({
  course: null,
  courseProgress: undefined,
  isLoggedIn: false,
  isCoursePaid: undefined,
});

export const useCourse = () => useContext(CourseContext);
