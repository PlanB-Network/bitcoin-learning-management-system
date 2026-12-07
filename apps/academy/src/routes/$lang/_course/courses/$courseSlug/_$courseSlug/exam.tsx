import { createFileRoute } from '@tanstack/react-router';
import { academy } from '#src/brands/academy.ts';
import { CourseHomeRedirect } from '#src/features/course-home-redirect.tsx';
import { ExamTabPage } from '#src/features/diploma/diploma-page.tsx';

// The exam tab (src/features/final-steps/final-steps.ts):
// presentation, exam, result: the only place the exam is drawn when the final steps are tabs
export const Route = createFileRoute(
  '/$lang/_course/courses/$courseSlug/_$courseSlug/exam',
)({
  component:
    academy.features.finalSteps === 'tabs' ? ExamTabPage : CourseHomeRedirect,
});
