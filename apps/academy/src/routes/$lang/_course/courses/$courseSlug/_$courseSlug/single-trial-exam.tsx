import type { JoinedCourseChapter } from '@blms/types';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  ButtonWithArrow,
  cn,
  DividerSimple,
  DividerVertical,
  Loader,
} from '@blms/ui';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { BiPencil } from 'react-icons/bi';
import { BsTwitterX } from 'react-icons/bs';
import { IoMdLock } from 'react-icons/io';
import { MdOutlineCalendarMonth } from 'react-icons/md';
import { TbAlertOctagon, TbDownload } from 'react-icons/tb';
import ApprovedIcon from '#src/assets/icons/approved.svg?react';
import Finish from '#src/assets/icons/finish.svg?react';
import SuccessExam from '#src/assets/icons/success_party.svg?react';
import { academy } from '#src/brands/academy.ts';
import { PageLayout } from '#src/components/page-layout.tsx';
import { DiplomaPage } from '#src/features/diploma/diploma-page.tsx';
import { DiplomaTabRedirect } from '#src/features/final-steps/final-step-pages.tsx';
import { useSmaller } from '#src/hooks/use-smaller.ts';
import { CourseContext } from '#src/providers/courseContext.tsx';
import { EXAM_QUESTION_DURATION_SECONDS } from '#src/utils/courses.ts';
import { formatDate, formatDateRange } from '#src/utils/date.ts';
import { trpc } from '#src/utils/trpc.ts';
import { courseNavbar } from '../-utils/course-navbar.tsx';
import { SectionTitle } from './credits.tsx';

export const Route = createFileRoute(
  '/$lang/_course/courses/$courseSlug/_$courseSlug/single-trial-exam',
)({
  // The diploma in the browser (feature `diploma`); the old URL
  // of the diploma tab when the final steps are tabs (`finalSteps`)
  component:
    academy.features.finalSteps === 'tabs'
      ? DiplomaTabRedirect
      : academy.features.diploma === 'browser'
        ? DiplomaPage
        : SingleTrialExam,
});

function SingleTrialExam() {
  const { t } = useTranslation();
  const params = Route.useParams();

  const { course, courseProgress, featureData } = useContext(CourseContext);

  const courseId = params.courseSlug;

  const { data: enrolledStudentsCount } = useQuery(
    trpc.user.courses.getEnrolledStudentsCount.queryOptions({
      courseId: courseId,
    }),
  );

  const { data: timestamp, isSuccess: isTimestampFetched } = useQuery(
    trpc.user.courses.getTeacherLedCourseDiplomaTimestamp.queryOptions({
      courseId: courseId,
    }),
  );

  const currentCourseProgress = courseProgress?.[0];
  const assignmentScore = currentCourseProgress?.assignmentGrade;

  const singleTrialExams =
    course?.parts.flatMap((p) =>
      p.chapters.filter((c) => c?.isSingleTrialExam),
    ) || [];

  const courseHasAssignment = course?.hasAssignment;
  const assignmentWeight = course?.assignmentWeight ?? 40;

  const totalWeight =
    singleTrialExams.reduce((acc, exam) => acc + (exam.rateWeight ?? 0), 0) +
    assignmentWeight;

  const finalScore = currentCourseProgress?.totalScore || 0;
  const passingThreshold = course?.passingGradeThreshold ?? 50;
  const totalStudents = enrolledStudentsCount ?? '-';

  const hasPassed = finalScore >= passingThreshold;
  const isCourseConclusionReleased = !!course?.parts?.some((part) =>
    part.chapters.some(
      (chap) =>
        chap.isCourseConclusion &&
        chap.releaseDate != null &&
        chap.releaseDate <= new Date(),
    ),
  );

  const examItems = singleTrialExams.map((exam) => ({
    data: exam,
    startDate: exam.startDate,
    type: 'exam' as const,
  }));

  const assignmentItems = courseHasAssignment
    ? [
        {
          data: {
            description: t('dashboard.course.individualWork'),
            endDate: new Date(
              course.assignmentEndDate || '2026-04-23T23:59:00',
            ),
            isGradePublished: course.isAssignmentGradingPublished,
            score:
              typeof assignmentScore === 'number' && assignmentScore >= 0
                ? assignmentScore
                : undefined,
            startDate: new Date(course.assignmentStartDate || '2026-04-02'),
            title: t('dashboard.course.assignmentTitle'),
            weight: assignmentWeight,
          },
          startDate: new Date(course.assignmentStartDate || '2026-04-02'),
          type: 'assignment' as const,
        },
      ]
    : [];
  const allItems = [...examItems, ...assignmentItems].sort((a, b) => {
    const dateA = a.startDate ? new Date(a.startDate).getTime() : 0;
    const dateB = b.startDate ? new Date(b.startDate).getTime() : 0;
    return dateA - dateB;
  });

  const scoreAndRankingClasses =
    'flex flex-col gap-2.5 md:gap-4 items-center justify-center p-5 bg-white rounded-2xl border border-neutral-100 w-full md:max-w-80';

  return (
    <PageLayout
      title={t('courses.exam.scoreAndDiploma')}
      layoutSize="max"
      overTitleMobile={course ? course.name : undefined}
      {...courseNavbar(course, currentCourseProgress, featureData)}
    >
      {course && (
        <section className="flex flex-col w-full max-w-[1000px] gap-6">
          {isCourseConclusionReleased && (
            <div className="flex flex-col gap-4 md:gap-6 w-full">
              <SectionTitle title={t('dashboard.course.finalGradeSummary')} />
              <section className="flex flex-col items-center w-full rounded-2xl bg-neutral-50 border border-neutral-100 px-2.5 py-5 md:p-8 gap-4 md:gap-10">
                <div className="flex flex-col items-center gap-5">
                  {hasPassed && (
                    <SuccessExam className="size-7 md:size-9 fill-green-500" />
                  )}
                  <p className="whitespace-pre-line label-med-18px md:label-large-med-20px text-neutral-1000 text-center">
                    {hasPassed
                      ? t('dashboard.course.congratulationsPassed')
                      : t('dashboard.course.keepMovingForward')}
                  </p>
                </div>
                <div className="flex max-md:flex-col max-md:items-center gap-2.5 md:gap-4 items-stretch justify-center w-full">
                  <div className={scoreAndRankingClasses}>
                    <span
                      className={cn(
                        hasPassed ? 'text-green-500' : 'text-red-400',
                        'title-large-sb-24px md:display-small-med-32px',
                      )}
                    >
                      {finalScore}%
                    </span>
                    <div className="flex flex-col items-center">
                      <span className="subtitle-medium-16px md:label-18px text-neutral-500">
                        {t('dashboard.course.finalScore')}
                      </span>
                      <span className="body-12px text-neutral-400">
                        {t('dashboard.course.thresholdToPass', {
                          threshold: passingThreshold,
                        })}
                      </span>
                    </div>
                  </div>
                  <div className={scoreAndRankingClasses}>
                    <span
                      className={cn(
                        'text-orange-600 title-large-sb-24px md:display-small-med-32px',
                      )}
                    >
                      {currentCourseProgress?.ranking ?? '-'} / {totalStudents}
                    </span>
                    <span className="subtitle-medium-16px md:label-18px text-neutral-500">
                      {t('dashboard.course.ranking')}
                    </span>
                  </div>
                </div>
              </section>
            </div>
          )}
          {hasPassed &&
            (isCourseConclusionReleased ? (
              <section className="flex flex-col items-center w-full rounded-2xl bg-neutral-50 border border-neutral-100 px-2.5 py-5 md:p-8 gap-4 md:gap-5">
                <Finish className="fill-orange-500 size-7 md:size-9" />
                <p className="label-medium-16px md:subtitle-large-med-20px text-neutral-1000 whitespace-pre-line text-center">
                  {t('dashboard.course.wellDoneCompleting')}
                </p>
                {isTimestampFetched && timestamp ? (
                  <DiplomaSection
                    timestampId={timestamp.id}
                    imgKey={timestamp.imgKey || ''}
                    courseName={course.name}
                    courseCoordinator={course.mainProfessors[0]?.name}
                  />
                ) : (
                  <Loader />
                )}
              </section>
            ) : (
              <Alert hasCloseButton variant="warning">
                <AlertTitle icon={TbAlertOctagon}>
                  {t('dashboard.course.diplomaReleaseTitle')}
                </AlertTitle>
                <AlertDescription className="max-md:body-14px text-neutral-900">
                  {t('dashboard.course.diplomaReleaseDescription')}
                </AlertDescription>
              </Alert>
            ))}
          <div className="flex flex-col gap-2.5 md:gap-6">
            <SectionTitle title={t('dashboard.course.exams')} />
          </div>

          <div className="flex flex-col gap-4">
            {allItems.map((item) => {
              if (item.type === 'exam') {
                return (
                  <ExamItem
                    key={item.data.chapterId}
                    exam={item.data}
                    totalWeight={totalWeight}
                    courseId={course.id}
                    chapterId={item.data.chapterId}
                    language={item.data.language}
                  />
                );
              }

              return (
                <AssignmentItem
                  key={'assignment'}
                  title={item.data.title}
                  description={item.data.description}
                  weight={item.data.weight}
                  startDate={item.data.startDate}
                  endDate={item.data.endDate}
                  score={item.data.score}
                  isGradePublished={item.data.isGradePublished}
                />
              );
            })}
          </div>
        </section>
      )}
    </PageLayout>
  );
}

const ExamItem = ({
  exam,
  totalWeight,
  courseId,
  chapterId,
  language,
}: {
  exam: JoinedCourseChapter;
  totalWeight: number;
  courseId: string;
  chapterId: string;
  language: string;
}) => {
  const { t } = useTranslation();
  const isMobile = useSmaller('md');

  const { data: examInfo, isFetched: isExamInfoFetched } = useQuery(
    trpc.user.courses.getExamInfo.queryOptions({
      chapterId: chapterId,
      language: language,
    }),
  );

  const { data: examResults, isFetched: isExamResultsFetched } = useQuery(
    trpc.user.courses.getLatestExamResults.queryOptions({
      chapterId: chapterId,
      courseId: courseId,
    }),
  );

  if (!exam.startDate || !exam.endDate) return null;

  const now = Date.now();

  const isExamOngoing =
    exam.startDate.getTime() <= now && exam.endDate.getTime() >= now;
  const isExamEnded = exam.endDate.getTime() < now;
  const examWeight = Math.round(((exam.rateWeight ?? 1) * 100) / totalWeight);

  const nbQuestion = examInfo?.nbQuestions ?? 0;

  return isExamResultsFetched ? (
    <div className="flex flex-col md:flex-row md:items-center h-full p-4 border border-neutral-100 bg-neutral-50 rounded-2xl gap-3 md:gap-5">
      <div className="flex flex-col gap-1 w-52">
        <span className="subtitle-large-med-18px md:subtitle-large-med-20px">
          {exam.title}
        </span>
        <span className="body-14px md:body-16px text-neutral-500">
          {t('courses.exam.weight', { weight: examWeight })}
        </span>
      </div>
      <DividerVertical className="max-md:hidden my-1 mx-2 bg-neutral-200 h-12" />
      <DividerSimple className="md:hidden bg-neutral-200" />
      <div className="flex flex-col md:flex-row md:items-center max-md:gap-4 justify-between flex-1">
        <div className="flex flex-col gap-1.5">
          {examResults ? (
            <p className="subtitle-large-med-18px md:subtitle-large-med-20px">
              <span>{t('dashboard.course.examScore')} </span>
              <span className="text-orange-500">{examResults.score}%</span>
            </p>
          ) : (
            <>
              <div className="flex items-center gap-2 text-neutral-800">
                <BiPencil size={24} />
                {isExamInfoFetched ? (
                  <span className="subtitle-medium-16px md:subtitle-large-18px">
                    {t('courses.exam.nbQuestions', { nb: nbQuestion })} /{' '}
                    {t('courses.exam.nbMinutes', {
                      nb: (nbQuestion * EXAM_QUESTION_DURATION_SECONDS) / 60,
                    })}
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-2 text-neutral-800">
                <MdOutlineCalendarMonth size={24} />
                <span className="subtitle-medium-16px md:subtitle-large-18px">
                  {formatDate(exam.startDate)}
                </span>
              </div>
            </>
          )}
        </div>
        {examResults ? (
          <Link
            to={'/courses/$courseId/$chapterId'}
            params={{
              chapterId: exam.chapterId,
              courseId: courseId,
            }}
          >
            <ButtonWithArrow
              variant={'outline'}
              className="w-fit"
              size={isMobile ? 's' : 'm'}
            >
              <span>{t('words.review')}</span>
            </ButtonWithArrow>
          </Link>
        ) : (
          <>
            {isExamOngoing ? (
              <Link
                to={'/courses/$courseId/$chapterId'}
                params={{
                  chapterId: exam.chapterId,
                  courseId: courseId,
                }}
              >
                <ButtonWithArrow
                  variant={'primary'}
                  className="w-fit"
                  size={isMobile ? 's' : 'm'}
                >
                  <span>{t('courses.exam.takeExam')}</span>
                </ButtonWithArrow>
              </Link>
            ) : isExamEnded ? null : (
              <Button
                variant={'primary'}
                disabled
                className="w-fit"
                size={isMobile ? 's' : 'm'}
              >
                <IoMdLock size={24} className="mr-2" />
                <span>{t('courses.exam.takeExam')}</span>
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  ) : (
    <Loader />
  );
};

const AssignmentItem = ({
  title,
  description,
  weight,
  startDate,
  endDate,
  isGradePublished,
  score,
}: {
  title: string;
  description: string;
  weight: number;
  startDate: Date;
  endDate: Date;
  isGradePublished: boolean;
  score?: number;
}) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col md:flex-row md:items-center h-full p-4 border border-neutral-100 bg-neutral-50 rounded-2xl gap-3 md:gap-5">
      <div className="flex flex-col gap-1 w-52">
        <span className="subtitle-large-med-18px md:subtitle-large-med-20px">
          {title}
        </span>
        <span className="body-14px md:body-16px text-neutral-500">
          {t('courses.exam.weight', { weight })}
        </span>
      </div>
      <DividerVertical className="max-md:hidden my-1 mx-2 bg-neutral-200 h-12" />
      <DividerSimple className="md:hidden bg-neutral-200" />
      <div className="flex flex-col md:flex-row md:items-center max-md:gap-4 justify-between flex-1">
        <div className="flex flex-col gap-1.5">
          {isGradePublished ? (
            score !== undefined ? (
              <p className="subtitle-large-med-18px md:subtitle-large-med-20px">
                <span>{t('dashboard.course.examScore')} </span>
                <span className="text-orange-500">{score}%</span>
              </p>
            ) : (
              <p className="subtitle-large-med-18px md:subtitle-large-med-20px">
                {t('words.notApplicable')}
              </p>
            )
          ) : (
            <>
              <div className="flex items-center gap-2 text-neutral-800">
                <BiPencil size={24} />
                <span className="subtitle-medium-16px md:subtitle-large-18px">
                  {description}
                </span>
              </div>
              <div className="flex items-center gap-2 text-neutral-800">
                <MdOutlineCalendarMonth size={24} />
                <span className="subtitle-medium-16px md:subtitle-large-18px">
                  {formatDateRange(startDate, endDate)}
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface DiplomaSectionProps {
  timestampId: string;
  imgKey: string;
  courseName: string;
  courseCoordinator: string;
}

const DiplomaSection = ({
  timestampId,
  imgKey,
  courseName,
  courseCoordinator,
}: DiplomaSectionProps) => {
  const { t, i18n } = useTranslation();

  return (
    <div className="flex flex-col w-full max-w-[549px] items-center">
      <img
        src={`/api/files/${imgKey}`}
        alt="Diploma"
        className="mt-4 md:mt-2.5"
      />

      <div className="flex max-md:flex-col max-md:items-center md:justify-between w-full mt-7 md:mt-5">
        <a
          href={`/api/files/zip/diplomas/${timestampId}`}
          download
          target="_blank"
          rel="noreferrer"
        >
          <Button
            size={'m'}
            variant="primary"
            className="items-center flex gap-2.5"
          >
            {t('dashboard.myCourses.download')}
            <TbDownload className="size-[18px] md:size-6" />
          </Button>
        </a>
        <div className="flex items-center gap-4 max-md:hidden ">
          <Link
            to={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
              t('dashboard.course.tweetTextCourseDiploma', {
                certificateUrl: `${window.location.origin}/${i18n.language ?? 'en'}/course-diplomas/${timestampId}`,
                courseCoordinator: courseCoordinator,
                courseName: courseName,
              }),
            )}`}
            target="_blank"
            className="w-fit"
          >
            <Button
              variant="outline"
              size="m"
              className="flex gap-2.5 !font-normal"
            >
              {t('dashboard.myCourses.shareOn')}
              <BsTwitterX size={24} />
            </Button>
          </Link>
        </div>
      </div>
      <Link
        to={
          '/tutorials/contribution/others/pbn-certificate-timestamping-dd16f8c0-00c1-45fd-8792-920612bed18f'
        }
        target="_blank"
        className="mt-4 md:mt-2.5 md:self-start max-md:self-center flex flex-row items-center gap-2 text-neutral-600 hover:text-orange-200 hover:underline max-md:order-3"
      >
        <ApprovedIcon className="size-4" />
        <span>{t('dashboard.myCourses.verify')}</span>
      </Link>
      <Link
        to={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
          t('dashboard.course.tweetTextCourseDiploma', {
            certificateUrl: `${window.location.origin}/${i18n.language ?? 'en'}/course-diplomas/${timestampId}`,
            courseCoordinator: courseCoordinator,
            courseName: courseName,
          }),
        )}`}
        target="_blank"
        className="w-fit md:hidden mt-4"
      >
        <Button variant="outline" size="m">
          Share on
          <BsTwitterX size={18} className="ml-1.5" />
        </Button>
      </Link>
    </div>
  );
};
