import { createFileRoute } from '@tanstack/react-router';
import { academy } from '#src/brands/academy.ts';
import { CourseHomeRedirect } from '#src/features/course-home-redirect.tsx';
import { SourcesPage } from '#src/features/sources/sources-page.tsx';

// The sources tab (src/features/sources/sources.ts), only
// when the academy's `sources` feature is on; the page sends back to the
// course when the course has neither verified facts nor outside links
// (the facts are only known once their query answers)
export const Route = createFileRoute(
  '/$lang/_course/courses/$courseSlug/_$courseSlug/sources',
)({
  component: academy.features.sources ? SourcesPage : CourseHomeRedirect,
});
