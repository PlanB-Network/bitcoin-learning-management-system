import { useQuery } from '@tanstack/react-query';
import { Navigate } from '@tanstack/react-router';
import { useContext, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '#src/components/page-layout.tsx';
import { CourseContext } from '#src/providers/courseContext.tsx';
import { CourseReviewComponent } from '#src/routes/$lang/_course/courses/$courseSlug/-components/course-review-component.tsx';
import { courseNavbar } from '#src/routes/$lang/_course/courses/$courseSlug/-utils/course-navbar.tsx';
import { trpc } from '#src/utils/trpc.ts';
import { scrollPageToTop } from '../scroll.ts';
import { useInterfaceTranslate } from '../use-translate.ts';
import {
  type FinalStep,
  finalStepHref,
  finalStepsText,
  reviewChapterOf,
} from './final-steps.ts';

/**
 * The review tab: Plan ₿'s course review form as its chapter draws
 * it, with the same login rule: saving a review needs an account, so a
 * logged-out reader gets the form disabled and the sign-in prompt when
 * touching it (`formDisabled`). The review is saved against the review
 * chapter; after saving (or "skip") the form goes to the chapter after
 * it, as in the chapter.
 */
export const ReviewPage = () => {
  const { i18n } = useTranslation();
  const { course, courseProgress, isLoggedIn, featureData } =
    useContext(CourseContext);
  const tab = finalStepsText(useInterfaceTranslate()).review;
  const reviewChapter = reviewChapterOf(course);

  // the chapter itself, for the form's "next chapter" (as in the chapter page)
  const { data: chapter } = useQuery(
    trpc.content.getCourseChapter.queryOptions(
      { chapterId: reviewChapter?.chapterId ?? '', language: i18n.language },
      { enabled: Boolean(reviewChapter), refetchOnWindowFocus: false },
    ),
  );

  useEffect(() => {
    scrollPageToTop();
  }, []);

  return (
    <PageLayout
      title={course ? `${course.name} · ${tab}` : tab}
      layoutSize="wide"
      hideTitle
      {...courseNavbar(course, courseProgress?.[0], featureData)}
    >
      {course && reviewChapter ? (
        <div className="mx-4 md:mt-8" data-final-step-tab="review">
          <CourseReviewComponent
            courseId={course.id}
            chapterId={reviewChapter.chapterId}
            chapter={chapter}
            formDisabled={!isLoggedIn}
          />
        </div>
      ) : null}
    </PageLayout>
  );
};

/**
 * Sends to a final-step tab: the old `retake-exam` / `single-trial-exam`
 * URLs → diploma.
 */
export const FinalStepRedirect = ({ step }: { step: FinalStep }) => {
  const { course } = useContext(CourseContext);
  if (!course) return null;
  return <Navigate replace to={finalStepHref(course.id, step)} />;
};

/** `retake-exam` and `single-trial-exam` (Plan ₿'s diploma tab) when the final steps are tabs. */
export const DiplomaTabRedirect = () => <FinalStepRedirect step="diploma" />;
