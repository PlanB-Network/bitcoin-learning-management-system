import { createFileRoute } from '@tanstack/react-router';
import { academy } from '#src/brands/academy.ts';
import { CourseHomeRedirect } from '#src/features/course-home-redirect.tsx';
import { DiplomaTabPage } from '#src/features/diploma/diploma-page.tsx';

// The diploma tab (src/features/final-steps/final-steps.ts):
// name, certificate, PDF: the only place the certificate is drawn when the final steps are tabs
export const Route = createFileRoute(
  '/$lang/_course/courses/$courseSlug/_$courseSlug/diploma',
)({
  component:
    academy.features.finalSteps === 'tabs'
      ? DiplomaTabPage
      : CourseHomeRedirect,
});
