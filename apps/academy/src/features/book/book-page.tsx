import { brand, Loader } from '@blms/ui';
import { useCallback, useContext, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '#src/components/page-layout.tsx';
import { CourseContext } from '#src/providers/courseContext.tsx';
import { courseNavbar } from '#src/routes/$lang/_course/courses/$courseSlug/-utils/course-navbar.tsx';
import { cdnUrl } from '#src/utils/index.js';
import { useInterfaceTranslate, useTranslate } from '../use-translate.ts';
import { generateBookAsync } from './book/generate.ts';
import { bookWords, type Translations } from './book/i18n.ts';
import {
  bookParts,
  bookText,
  courseImageUrl,
  reviewChapterId,
} from './book.ts';
import { type BookBuilder, BookReader } from './book-reader.tsx';

/**
 * The book tab: the reader (`book-reader.tsx`) on the book the ported
 * generator (`book/`) makes from the course.
 */
export const BookPage = () => {
  const { i18n } = useTranslation();
  const { course, courseProgress, isLoggedIn, isCoursePaid, featureData } =
    useContext(CourseContext);
  const [failed, setFailed] = useState(false);
  // The page speaks the interface language, the book the course's (loaded
  // if need be: the book waits for it).
  const pageT = useInterfaceTranslate();
  const text = useMemo(() => bookText(pageT), [pageT]);
  const courseWords = useTranslate(course?.language);
  const words = useMemo(() => bookWords(courseWords.t), [courseWords.t]);
  const parts = useMemo(() => bookParts(course), [course]);

  // Same rule as the chapter page: a paid course opens with its access.
  const needsAccess = Boolean(
    course?.requiresPayment && (!isLoggedIn || isCoursePaid === false),
  );
  const canShow = Boolean(course) && !needsAccess && parts.length > 0;

  // The book is made in the browser, chapter by chapter, while the reader
  // shows its progress (react-dom/server and the QR code come with the
  // tab, not the app).
  const makeBook = useCallback<BookBuilder>(
    async (onChapter) => {
      if (!course) throw new Error('no course');
      const lang = course.language;
      const bundle = (lng: string) =>
        (i18n.getResourceBundle(lng, 'translation') as Translations) ?? null;
      const review = reviewChapterId(course);
      const courseUrl = `${window.location.origin}/${i18n.language}/courses/${course.id}`;
      const { markdownToHtml, qrSvg } = await import('./markdown-html.tsx');
      return generateBookAsync(
        {
          code: course.index,
          lang,
          name: course.name,
          goal: course.goal,
          objectives: course.objectives,
          parts,
          reviewUrl: review ? `${courseUrl}/${review}` : courseUrl,
          credits: {
            teachers: course.mainProfessors.map((p) => p.name),
            contributors: [],
            proofreaders: [],
          },
          brand: {
            name: brand.siteName,
            logo: brand.logo.black,
            url: window.location.origin,
            cover: brand.bookCover,
          },
          qr: qrSvg,
          locales: { locale: bundle(lang), enLocale: bundle('en'), words },
          toHtml: markdownToHtml,
          imageUrl: courseImageUrl(cdnUrl(`courses/${course.index}`)),
        },
        onChapter,
      );
    },
    [course, parts, i18n, words],
  );
  const onFailed = useCallback(() => setFailed(true), []);

  return (
    <PageLayout
      title={course ? `${course.name} · ${text.tab}` : text.tab}
      layoutSize="max"
      hideTitle={canShow && !failed}
      {...courseNavbar(course, courseProgress?.[0], featureData)}
      className="!px-4 md:!px-6"
    >
      {!course || !courseWords.ready ? (
        <Loader size="s" />
      ) : !canShow || failed ? (
        <p className="body-16px text-neutral-600 py-10 text-center w-full">
          {failed ? text.failed : needsAccess ? text.locked : text.empty}
        </p>
      ) : (
        <BookReader
          makeBook={makeBook}
          text={text}
          title={course.name}
          print={{
            logoWhite: brand.logo.white,
            loadingMark: brand.loadingMark.orange,
            accent:
              brand.progressMarker.kind === 'line'
                ? brand.progressMarker.color
                : brand.bookCover.accent,
          }}
          onFailed={onFailed}
        />
      )}
    </PageLayout>
  );
};
