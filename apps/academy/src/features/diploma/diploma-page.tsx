import { brand, Loader } from '@blms/ui';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useContext, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '#src/components/page-layout.tsx';
import { CourseContext } from '#src/providers/courseContext.tsx';
import { courseNavbar } from '#src/routes/$lang/_course/courses/$courseSlug/-utils/course-navbar.tsx';
import { trpc } from '#src/utils/trpc.ts';
import { bookParts } from '../book/book.ts';
import { finalStepHref, finalStepsText } from '../final-steps/final-steps.ts';
import { scrollPageToTop } from '../scroll.ts';
import { useInterfaceTranslate, useTranslate } from '../use-translate.ts';
import { DiplomaView } from './diploma-view.tsx';
import type { DiplomaPart } from './flow.ts';
import { certificateText, diplomaText } from './text.ts';

/**
 * The diploma in the browser (feature `diploma: 'browser'`): loads the
 * course's questions and draws `DiplomaView`. Open to everyone, no login gate: the only
 * server call is the PUBLIC read-only query of the course's quiz questions;
 * grading, progress and the certificate stay in the browser.
 *
 * `part` (`flow.ts`): `'all'` (default) when the final steps are chapters;
 * `'exam'` only for the exam tab, `'certificate'` only for the
 * diploma tab when they are tabs. The two tabs lead to each other.
 */
export const DiplomaPanel = ({ part = 'all' }: { part?: DiplomaPart }) => {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const { course } = useContext(CourseContext);
  const pageT = useInterfaceTranslate();
  const text = useMemo(() => diplomaText(pageT), [pageT]);
  const language = course?.language ?? i18n.language ?? 'en';
  // the certificate speaks the course language, loaded if need be
  const courseWords = useTranslate(language);
  const certificate = useMemo(
    () => certificateText(courseWords.t, language),
    [courseWords.t, language],
  );
  // the practice filter's topics: the parts and chapters as the book
  // numbers them
  const plan = useMemo(() => bookParts(course), [course]);

  const { data: pool, isError } = useQuery(
    trpc.content.getCourseQuizQuestions.queryOptions(
      { courseId: course?.id ?? '', language },
      { enabled: Boolean(course?.id) },
    ),
  );

  const diplomaCourse = useMemo(
    () =>
      course
        ? {
            id: course.id,
            code: course.index,
            title: course.name,
            lang: language,
          }
        : null,
    [course, language],
  );
  const certificateBrand = useMemo(
    () => ({
      siteName: brand.siteName,
      logo: brand.logo.black,
      cover: brand.bookCover,
    }),
    [],
  );

  if (isError) {
    return (
      <p className="body-16px text-neutral-600 py-10 text-center w-full">
        {text.failedLoad}
      </p>
    );
  }
  if (!diplomaCourse || !pool || !courseWords.ready) return <Loader size="s" />;
  return (
    <DiplomaView
      // a new course, part or language opens the diploma afresh
      key={`${diplomaCourse.id}|${part}|${language}`}
      course={diplomaCourse}
      pool={pool}
      text={text}
      certificateText={certificate}
      brand={certificateBrand}
      part={part}
      plan={plan}
      onCertificate={() =>
        navigate({ to: finalStepHref(diplomaCourse.id, 'diploma') })
      }
      onExam={() => navigate({ to: finalStepHref(diplomaCourse.id, 'exam') })}
    />
  );
};

/** A course page around the diploma panel, opened at the top of the page. */
const DiplomaShell = ({ tab, part }: { tab: string; part: DiplomaPart }) => {
  const { course, courseProgress, featureData } = useContext(CourseContext);

  useEffect(() => {
    scrollPageToTop();
  }, []);

  return (
    <PageLayout
      title={course ? `${course.name} · ${tab}` : tab}
      layoutSize="max"
      hideTitle
      overTitleMobile={course ? course.name : undefined}
      {...courseNavbar(course, courseProgress?.[0], featureData)}
    >
      <DiplomaPanel part={part} />
    </PageLayout>
  );
};

/** The diploma tab, in browser mode with the final steps in chapters: everything. */
export const DiplomaPage = () => (
  <DiplomaShell tab={diplomaText(useInterfaceTranslate()).tab} part="all" />
);

/** The exam tab (final steps as tabs): presentation, exam, result. */
export const ExamTabPage = () => (
  <DiplomaShell
    tab={finalStepsText(useInterfaceTranslate()).exam}
    part="exam"
  />
);

/** The diploma tab (final steps as tabs): name, certificate, PDF. */
export const DiplomaTabPage = () => (
  <DiplomaShell
    tab={finalStepsText(useInterfaceTranslate()).diploma}
    part="certificate"
  />
);
