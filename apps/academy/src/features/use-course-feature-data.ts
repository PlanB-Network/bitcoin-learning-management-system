import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { hasSourceFacts } from './sources/sources.ts';
import { courseSourcesQuery } from './sources/sources-query.ts';
import type { CourseFeatureData } from './types.ts';

/**
 * The course data the feature tabs need beyond `getCourse`, for the pages
 * that draw the tab row: the course layout (into `CourseContext`) and the
 * course presentation page. Read-only: the result is passed down with the
 * course (`courseNavbar(course, progress, featureData)`), so every page
 * computes the same row from the same data, whatever the render order.
 */
export const useCourseFeatureData = (
  courseId: string | undefined,
  /**
   * The course language: loaded here, so that the tabs named in it
   * (`labelIn: 'course'`) find their words when it is not the interface's.
   */
  courseLanguage?: string,
): CourseFeatureData => {
  useTranslation(undefined, { lng: courseLanguage, useSuspense: false });
  const { data: sources } = useQuery(courseSourcesQuery(courseId));
  const facts = hasSourceFacts(sources);
  return useMemo(() => ({ hasSourceFacts: facts }), [facts]);
};
