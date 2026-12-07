import { createFileRoute } from '@tanstack/react-router';
import { academy } from '#src/brands/academy.ts';
import { CourseHomeRedirect } from '#src/features/course-home-redirect.tsx';
import { ReviewPage } from '#src/features/final-steps/final-step-pages.tsx';

// The review tab (src/features/final-steps/final-steps.ts)
export const Route = createFileRoute(
  '/$lang/_course/courses/$courseSlug/_$courseSlug/review',
)({
  component:
    academy.features.finalSteps === 'tabs' ? ReviewPage : CourseHomeRedirect,
});
