import { useTranslation } from 'react-i18next';
import type { CourseFeatureData } from './types.ts';

const NO_DATA: CourseFeatureData = {};

/**
 * The course data the feature tabs need beyond `getCourse`, for the pages
 * that draw the tab row: the course layout (into `CourseContext`) and the
 * course presentation page. Read-only: the result is passed down with the
 * course (`courseNavbar(course, progress, featureData)`), so every page
 * computes the same row from the same data, whatever the render order.
 * No feature needs any yet.
 */
export const useCourseFeatureData = (
  _courseId: string | undefined,
  /**
   * The course language: loaded here, so that the tabs named in it
   * (`labelIn: 'course'`) find their words when it is not the interface's.
   */
  courseLanguage?: string,
): CourseFeatureData => {
  useTranslation(undefined, { lng: courseLanguage, useSuspense: false });
  return NO_DATA;
};
