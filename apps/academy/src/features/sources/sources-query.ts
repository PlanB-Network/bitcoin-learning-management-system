import { academy } from '#src/brands/academy.ts';
import { trpc } from '#src/utils/trpc.ts';

/**
 * The PUBLIC read-only query of a course's verified facts
 * (`content.getCourseSources`), off when the academy has no sources tab.
 */
export const courseSourcesQuery = (courseId: string | undefined) =>
  trpc.content.getCourseSources.queryOptions(
    { courseId: courseId ?? '' },
    {
      enabled: Boolean(courseId) && academy.features.sources,
      staleTime: 300_000,
    },
  );
