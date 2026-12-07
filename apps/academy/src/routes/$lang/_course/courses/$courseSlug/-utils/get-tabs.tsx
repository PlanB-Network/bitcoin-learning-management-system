import { TeachingFormat } from '@blms/constants';
import { formatNameForURL } from '@blms/shared';
import type { CourseProgressExtended, CourseResponse } from '@blms/types';
import type { Tab } from '#src/components/ui/secondary-navbar.tsx';
import { brandDiplomaTabs, brandTabOrder } from '#src/features/course-tabs.ts';
import { getFeatureTabs } from '#src/features/registry.ts';
import type { CourseFeatureData } from '#src/features/types.ts';
import i18n from '#src/utils/i18n.ts';

export const getTabs = (
  course: CourseResponse,
  courseProgress: CourseProgressExtended | undefined,
  featureData?: CourseFeatureData,
): Tab[] => {
  if (!course) return [];

  const courseId = course.id;

  const nextChapterId = courseProgress?.nextChapter?.chapterId ?? null;
  const nextChapterHref = nextChapterId
    ? `/courses/${courseId}/${nextChapterId}`
    : `/courses/${courseId}/${course?.parts[0].chapters[0].chapterId}`;

  const isSelectedForSummerSchool =
    courseProgress?.isSelectedForFinalLesson ?? false;

  const courseHaveRetakeExam = course.parts.some((p) =>
    p.chapters.some((c) => c?.isCourseExam),
  );

  const courseHaveSingleTrialExamOrAssignment =
    course.parts.some((p) => p.chapters.some((c) => c?.isSingleTrialExam)) ||
    course.hasAssignment;

  const courseHaveAssignments = course.hasAssignment;

  const courseIsSelfPaced = course.teachingFormat === TeachingFormat.SelfPaced;

  const isBizSchool =
    courseId === 'c762773a-9017-4129-bc0e-06adf86050ef' ||
    courseId === '576ac496-a4fd-471a-b022-e0da1ab89a29';

  const tabs: Tab[] = [
    {
      id: 'courseChapter',
      label: 'words.course',
      href: nextChapterHref,
      onlyForLoggedIn: false,
    },
    {
      id: 'overview',
      label: 'words.overview',
      href: `/courses/${courseId}/overview`,
      onlyForLoggedIn: false,
    },
  ];

  if (courseHaveRetakeExam) {
    tabs.push({
      id: 'retakeExam',
      label: courseIsSelfPaced
        ? 'words.diploma'
        : 'courses.exam.scoreAndDiploma',
      href: `/courses/${courseId}/retake-exam`,
      onlyForLoggedIn: true,
    });
  }

  if (courseHaveSingleTrialExamOrAssignment) {
    tabs.push({
      id: 'singleTrialExam',
      label: courseIsSelfPaced
        ? 'words.diploma'
        : 'courses.exam.scoreAndDiploma',
      href: `/courses/${courseId}/single-trial-exam`,
      onlyForLoggedIn: true,
    });
  }

  if (courseHaveAssignments) {
    tabs.push({
      id: 'assignment',
      label: 'dashboard.course.assignment',
      href: `/courses/${courseId}/assignment`,
    });
  }

  if (isBizSchool && isSelectedForSummerSchool) {
    tabs.push({
      id: 'summerSchool',
      label: 'dashboard.course.summerSchool',
      href: `/courses/${courseId}/summer-school`,
      onlyForLoggedIn: true,
    });
  }

  if (courseIsSelfPaced) {
    tabs.push({
      id: 'credits',
      label: 'words.credits',
      href: `/courses/${courseId}/credits`,
    });
  }

  // Feature tabs, some named in the course language
  tabs.push(
    ...getFeatureTabs(course, undefined, featureData, (key, lng) =>
      i18n.getFixedT(lng)(key),
    ),
  );

  // The academy's tab order (`courseTabs`).
  // Diploma tabs open to everyone when the diploma is taken in the browser
  return brandTabOrder(
    brandDiplomaTabs(tabs),
    `/courses/${formatNameForURL(course.name)}-${courseId}`,
  );
};
