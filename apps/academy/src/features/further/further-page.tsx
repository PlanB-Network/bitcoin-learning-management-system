import { formatNameForURL } from '@blms/shared';
import { Loader } from '@blms/ui';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import { type ReactNode, useContext, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { TbChevronRight } from 'react-icons/tb';
import { CategoryIcon } from '#src/components/category-icon.tsx';
import { PageLayout } from '#src/components/page-layout.tsx';
import { CourseCard } from '#src/patterns/course-card.tsx';
import { AppContext } from '#src/providers/context.tsx';
import { CourseContext } from '#src/providers/courseContext.tsx';
import { courseNavbar } from '#src/routes/$lang/_course/courses/$courseSlug/-utils/course-navbar.tsx';
import { ResourceCard } from '#src/routes/$lang/resources/-components/cards/resource-card.tsx';
import { GlossaryList } from '#src/routes/$lang/resources/-components/glossary-list.tsx';
import { TutorialCard } from '#src/routes/$lang/tutorials/-components/tutorial-card.tsx';
import { TUTORIALS_CATEGORIES } from '#src/services/utils.tsx';
import { assetUrl, resourceImgUrl, trpc } from '#src/utils/index.ts';
import { scrollPageToTop } from '../scroll.ts';
import { useTranslate } from '../use-translate.ts';
import {
  type FurtherItem,
  type FurtherText,
  furtherLinks,
  furtherNeeds,
  furtherText,
  glossaryLabel,
  hasFurther,
  itemWords,
  localHref,
  resolveFurther,
} from './further.ts';

const CATEGORY_NAMES = TUTORIALS_CATEGORIES.map((category) => category.name);

/**
 * The further reading tab (feature `furtherReading`), drawn with the
 * app's own cards: the courses explorer's course card, the tutorials
 * pages' tutorial row, the resources pages' book and film cards, the
 * glossary page's list. A page the app's lists don't know is a plain link
 * with the words of the chapter. Open to everyone; a paid course opens
 * with its access, as the chapters do. Only what the chapters cite.
 */
/** "Autres cours" shows this many courses, at the top. */
const MAX_COURSES = 3;

export const FurtherPage = () => {
  const { t, i18n } = useTranslation();
  const { course, courseProgress, isLoggedIn, isCoursePaid, featureData } =
    useContext(CourseContext);
  const { courses, tutorials } = useContext(AppContext);
  const { lang } = useParams({ strict: false }) as { lang?: string };
  const uiLanguage = lang ?? i18n.language ?? 'en';
  const pageT = useTranslate(uiLanguage).t;
  const text = useMemo(() => furtherText(pageT), [pageT]);

  // Same rule as the chapter page and the book: a paid course opens with
  // its access.
  const needsAccess = Boolean(
    course?.requiresPayment && (!isLoggedIn || isCoursePaid === false),
  );

  const groups = useMemo(
    () => (course ? furtherLinks(course) : null),
    [course],
  );
  const canShow = Boolean(groups && hasFurther(groups)) && !needsAccess;
  const needs = groups
    ? furtherNeeds(groups)
    : { books: false, movies: false, words: false };

  // The queries the resources pages use (same keys: shared cache), only when cited.
  const books = useQuery(
    trpc.content.getBooks.queryOptions(
      {},
      { staleTime: 300_000, enabled: canShow && needs.books },
    ),
  );
  const movies = useQuery(
    trpc.content.getMovies.queryOptions(
      {},
      { staleTime: 300_000, enabled: canShow && needs.movies },
    ),
  );
  const words = useQuery(
    trpc.content.getGlossaryWords.queryOptions(
      { language: i18n.language ?? 'en' },
      { staleTime: 300_000, enabled: canShow && needs.words },
    ),
  );

  const blocks = useMemo(
    () =>
      groups
        ? resolveFurther(groups, {
            courses,
            tutorials,
            books: books.data,
            movies: movies.data,
            words: words.data,
            categories: CATEGORY_NAMES,
            language: uiLanguage,
          })
        : null,
    [
      groups,
      courses,
      tutorials,
      books.data,
      movies.data,
      words.data,
      uiLanguage,
    ],
  );

  const glossaryWords = useMemo(
    () =>
      (blocks?.glossary ?? []).flatMap((entry) =>
        entry.type === 'word' ? [entry.word] : [],
      ),
    [blocks],
  );

  useEffect(() => {
    scrollPageToTop();
  }, []);

  // A tutorial category's title, from the app's locales.
  const nameOf = (item: FurtherItem): string | null => {
    const parts = item.path.split('/').filter(Boolean);
    if (item.kind !== 'tutorials' || parts.length !== 2) return null;
    const key = `tutorials.${parts[1]}.title`;
    const title = t(key);
    return title && title !== key ? title : null;
  };

  // The entries of a block the app has no card for.
  const links = (entries: readonly { type: string; item?: FurtherItem }[]) =>
    entries.flatMap((entry) =>
      entry.type === 'link' && entry.item ? [entry.item] : [],
    );

  // the other courses first, three at most
  const topCourses = blocks ? blocks.courses.slice(0, MAX_COURSES) : [];

  const readingLoading =
    (needs.books && books.isLoading) || (needs.movies && movies.isLoading);

  return (
    <PageLayout
      title={text.title}
      description={canShow ? text.intro : undefined}
      layoutSize="wide"
      overTitleMobile={course ? course.name : undefined}
      {...courseNavbar(course, courseProgress?.[0], featureData)}
    >
      {!canShow || !blocks ? (
        <p className="body-16px text-neutral-600 py-10 text-center w-full">
          {needsAccess ? text.locked : text.empty}
        </p>
      ) : (
        <div className="flex flex-col w-full min-w-0 gap-8 md:gap-14">
          {topCourses.length > 0 && (
            <Block title={text.courses}>
              <div className="flex flex-wrap gap-2 md:gap-4">
                {topCourses.map((entry) =>
                  entry.type === 'course' ? (
                    <CourseCard key={entry.key} course={entry.course} />
                  ) : null,
                )}
              </div>
              <PlainLinks
                items={links(blocks.courses)}
                text={text}
                language={uiLanguage}
              />
            </Block>
          )}

          {blocks.tutorials.length > 0 && (
            <Block title={text.tutorials}>
              <div className="grid grid-cols-1 lg:grid-cols-2 w-full min-w-0 gap-x-6 md:gap-y-2">
                {blocks.tutorials.map((entry) => {
                  if (entry.type === 'tutorial') {
                    return (
                      <TutorialCard key={entry.key} tutorial={entry.tutorial} />
                    );
                  }
                  if (entry.type === 'category') {
                    return (
                      <CategoryRow
                        key={entry.key}
                        name={entry.category}
                        title={t(`tutorials.${entry.category}.title`)}
                        meta={text.tutorialCategory}
                      />
                    );
                  }
                  if (entry.type === 'link') {
                    return (
                      <PlainLink
                        key={entry.key}
                        item={entry.item}
                        text={text}
                        language={uiLanguage}
                        nameOf={nameOf}
                      />
                    );
                  }
                  return null;
                })}
              </div>
            </Block>
          )}

          {blocks.reading.length > 0 && (
            <Block title={text.reading}>
              {readingLoading ? (
                <Loader size="s" />
              ) : (
                <>
                  <div className="flex flex-wrap gap-0.5 sm:gap-6">
                    {blocks.reading.map((entry) => {
                      if (entry.type === 'book') {
                        const { book } = entry;
                        return (
                          <Link
                            key={entry.key}
                            to={`/resources/books/${formatNameForURL(book.title)}-${book.id}`}
                            className="max-sm:w-full"
                          >
                            <ResourceCard
                              name={book.title}
                              author={book.author}
                              imageSrc={
                                book.cover && assetUrl(book.path, book.cover)
                              }
                              year={book.publicationYear}
                            />
                          </Link>
                        );
                      }
                      if (entry.type === 'movie') {
                        const { movie } = entry;
                        return (
                          <Link
                            key={entry.key}
                            to={`/resources/movies/${formatNameForURL(movie.title)}-${movie.id}`}
                            className="max-sm:w-full"
                          >
                            <ResourceCard
                              name={movie.title}
                              author={movie.author}
                              imageSrc={resourceImgUrl(movie)}
                              language={movie.language}
                            />
                          </Link>
                        );
                      }
                      return null;
                    })}
                  </div>
                  <PlainLinks
                    items={links(blocks.reading)}
                    text={text}
                    language={uiLanguage}
                  />
                </>
              )}
            </Block>
          )}

          {blocks.glossary.length > 0 && (
            <Block title={text.glossary}>
              <p className="body-base text-neutral-800">{text.glossaryNote}</p>
              {needs.words && words.isLoading ? (
                <Loader size="s" />
              ) : (
                <>
                  {glossaryWords.length > 0 && (
                    <GlossaryList
                      glossaryTerms={glossaryWords}
                      selectedLetter={null}
                      searchTerm=""
                    />
                  )}
                  <GlossaryChips
                    items={links(blocks.glossary)}
                    language={uiLanguage}
                  />
                </>
              )}
            </Block>
          )}
        </div>
      )}
    </PageLayout>
  );
};

/** A block: the section title of the course tabs (credits). */
const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="w-full min-w-0 flex flex-col gap-3 md:gap-4">
    <h3 className="title-medium md:title-large text-orange-500">{title}</h3>
    {children}
  </section>
);

/** A tutorial category, in the row of the tutorials pages (TutorialCard). */
const CategoryRow = ({
  name,
  title,
  meta,
}: {
  name: string;
  title: string;
  meta: string;
}) => {
  const category = TUTORIALS_CATEGORIES.find((c) => c.name === name);
  return (
    <Link
      to={`/tutorials/${name}`}
      className="w-full flex items-center justify-between p-2 hover:bg-neutral-50 rounded-2xl"
    >
      <div className="flex gap-6 items-center min-w-0">
        {category && <CategoryIcon src={category.image} />}
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="body-base-bold md:subtitle-base text-black">
            {title}
          </span>
          <span className="body-base text-neutral-800 max-md:hidden">
            {meta}
          </span>
        </div>
      </div>
      <TbChevronRight className="text-neutral-300 shrink-0" size={20} />
    </Link>
  );
};

/** A page the app has no card for: its words from the chapter, in an app row. */
const PlainLink = ({
  item,
  text,
  language,
  nameOf,
}: {
  item: FurtherItem;
  text: FurtherText;
  language: string;
  nameOf?: (item: FurtherItem) => string | null;
}) => {
  const { label, meta } = itemWords(item, text, nameOf);
  return (
    <Link
      to={localHref(item.path, language)}
      className="w-full flex items-center justify-between gap-4 px-4 py-3 border border-neutral-100 hover:bg-neutral-50 rounded-2xl"
    >
      <div className="flex flex-col gap-0.5 min-w-0">
        <span className="body-base-bold text-black [overflow-wrap:anywhere]">
          {label}
        </span>
        {meta && (
          <span className="body-small text-neutral-600 [overflow-wrap:anywhere]">
            {meta}
          </span>
        )}
      </div>
      <TbChevronRight className="text-neutral-300 shrink-0" size={20} />
    </Link>
  );
};

const PlainLinks = ({
  items,
  text,
  language,
}: {
  items: FurtherItem[];
  text: FurtherText;
  language: string;
}) =>
  items.length > 0 ? (
    <div className="flex flex-col w-full gap-2">
      {items.map((item) => (
        <PlainLink
          key={item.path}
          item={item}
          text={text}
          language={language}
        />
      ))}
    </div>
  ) : null;

/** Glossary words the list does not have: the glossary page's word link. */
const GlossaryChips = ({
  items,
  language,
}: {
  items: FurtherItem[];
  language: string;
}) =>
  items.length > 0 ? (
    <div className="flex flex-wrap gap-x-6 gap-y-3">
      {items.map((item) => (
        <Link
          key={item.path}
          to={localHref(item.path, language)}
          className="text-orange-500 underline underline-offset-4 capitalize label-strong [overflow-wrap:anywhere]"
        >
          {glossaryLabel(item)}
        </Link>
      ))}
    </div>
  ) : null;
