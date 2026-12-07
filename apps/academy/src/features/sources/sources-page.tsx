import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Loader,
} from '@blms/ui';
import { useQuery } from '@tanstack/react-query';
import { Fragment, useContext, useEffect, useMemo } from 'react';
import { TbChevronDown } from 'react-icons/tb';
import { PageLayout } from '#src/components/page-layout.tsx';
import { CourseContext } from '#src/providers/courseContext.tsx';
import { courseNavbar } from '#src/routes/$lang/_course/courses/$courseSlug/-utils/course-navbar.tsx';
import { CourseHomeRedirect } from '../course-home-redirect.tsx';
import { scrollPageToTop } from '../scroll.ts';
import { useInterfaceLanguage, useTranslate } from '../use-translate.ts';
import {
  citationParts,
  type NumberedCitation,
  type NumberedGroup,
  numberReferences,
  referencesLine,
} from './references.ts';
import {
  bibliography,
  type ChapterHeading,
  lastChecked,
  sourcesPageView,
  sourcesText,
} from './sources.ts';
import { courseSourcesQuery } from './sources-query.ts';

/**
 * The sources tab (feature `sources`): one numbered bibliography, chapter
 * by chapter. Open to everyone; a paid course opens with its access, as
 * the chapters do. The works come from the PUBLIC read-only query
 * `content.getCourseSources` (null = no file: links only), the links from
 * the course the page already holds; `bibliography()` merges them.
 */
export const SourcesPage = () => {
  const { course, courseProgress, isLoggedIn, isCoursePaid, featureData } =
    useContext(CourseContext);
  const uiLanguage = useInterfaceLanguage();
  const { t } = useTranslate(uiLanguage);
  const text = useMemo(() => sourcesText(t), [t]);

  // Same rule as the chapter page and the book: a paid course opens with
  // its access.
  const needsAccess = Boolean(
    course?.requiresPayment && (!isLoggedIn || isCoursePaid === false),
  );

  const { data, isError, fetchStatus } = useQuery(
    courseSourcesQuery(course?.id),
  );
  // answered, failed, or not asked (brand off): the links alone then
  const ready =
    Boolean(course) &&
    (data !== undefined || isError || fetchStatus === 'idle');

  // one bibliography: the works of sources.yml and the links the chapters cite
  const references = useMemo(
    () => (course ? bibliography(course, isError ? null : data) : []),
    [course, data, isError],
  );
  const numbered = useMemo(
    () => numberReferences(references, text.otherChapter),
    [references, text.otherChapter],
  );
  const view = sourcesPageView({
    ready,
    needsAccess,
    references: references.length,
  });

  useEffect(() => {
    scrollPageToTop();
  }, []);

  // nothing to list (no verified facts, no outside link): no tab, no page
  if (view === 'course-home') return <CourseHomeRedirect />;

  return (
    <PageLayout
      title={course ? `${course.name} · ${text.tab}` : text.tab}
      layoutSize="max"
      hideTitle
      overTitleMobile={course ? course.name : undefined}
      {...courseNavbar(course, courseProgress?.[0], featureData)}
    >
      {view === 'loading' ? (
        <Loader size="s" />
      ) : view === 'locked' ? (
        <p className="body-16px text-neutral-600 py-10 text-center w-full">
          {text.locked}
        </p>
      ) : (
        <div className="flex flex-col w-full max-w-[816px] min-w-0 gap-[22px] sm:gap-7 text-black dark:text-white">
          <h2 className="text-[21px] sm:text-2xl font-semibold leading-tight text-orange-500">
            {text.title}
          </h2>
          <p className="text-base leading-[1.55]">{text.intro}</p>
          <p className="body-small text-neutral-600 dark:text-neutral-400">
            {referencesLine(
              numbered.total,
              isError ? null : lastChecked(data),
              text,
              uiLanguage,
            )}
          </p>
          {numbered.groups.map((group) =>
            numbered.folded ? (
              <FoldedChapter
                key={`${group.chapter.number ?? ''}|${group.chapter.title}`}
                group={group}
              />
            ) : (
              <section
                key={`${group.chapter.number ?? ''}|${group.chapter.title}`}
                className="flex flex-col gap-2.5 min-w-0"
              >
                <h3 className="mt-1.5">
                  <ChapterTitle chapter={group.chapter} />
                </h3>
                <References citations={group.citations} />
              </section>
            ),
          )}
        </div>
      )}
    </PageLayout>
  );
};

/** A chapter heading: its book number in the accent, then its title. */
const ChapterTitle = ({ chapter }: { chapter: ChapterHeading }) => (
  <span className="flex gap-2.5 min-w-0 text-base font-semibold leading-[1.35]">
    {chapter.number && (
      <span className="shrink-0 tabular-nums text-orange-500">
        {chapter.number}
      </span>
    )}
    <span className="min-w-0 [overflow-wrap:anywhere]">{chapter.title}</span>
  </span>
);

/** A chapter of a long list: folded, opened by its heading. */
const FoldedChapter = ({ group }: { group: NumberedGroup }) => (
  <Collapsible className="min-w-0">
    <CollapsibleTrigger className="group flex w-full items-center gap-2.5 mt-1.5 text-left">
      <ChapterTitle chapter={group.chapter} />
      <TbChevronDown
        size={18}
        className="ml-auto shrink-0 text-neutral-400 transition-transform -rotate-90 group-data-[state=open]:rotate-0"
      />
    </CollapsibleTrigger>
    <CollapsibleContent className="mt-2.5">
      <References citations={group.citations} />
    </CollapsibleContent>
  </Collapsible>
);

/** The numbered references of a chapter. */
const References = ({ citations }: { citations: NumberedCitation[] }) => (
  <ol className="flex flex-col gap-3 min-w-0">
    {citations.map(({ n, citation }) => (
      <li
        key={n}
        className="grid grid-cols-[2.6em_minmax(0,1fr)] sm:grid-cols-[3.2em_minmax(0,1fr)] gap-x-1.5 text-[14.5px] sm:text-[15px] leading-[1.55] min-w-0"
      >
        <span className="text-right pr-1.5 tabular-nums text-neutral-500">
          [{n}]
        </span>
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {citationParts(citation).map((part, i) => (
            <Fragment key={`${part.emphasis}${part.text}`}>
              {i > 0 && ' '}
              {part.emphasis ? <em>{part.text}</em> : part.text}
            </Fragment>
          ))}
          {citation.url && (
            <a
              href={citation.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-[13px] text-neutral-600 dark:text-neutral-400 [overflow-wrap:anywhere] hover:text-orange-500 hover:underline"
            >
              {citation.url}
            </a>
          )}
        </span>
      </li>
    ))}
  </ol>
);
