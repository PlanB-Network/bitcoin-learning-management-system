import type { CourseResponse } from '@blms/types';
import { academy } from '../../brands/academy.ts';
import type { Features } from '../../brands/schema.ts';
import { placeholders, type Translate } from '../text.ts';
import type { Feature } from '../types.ts';
import { cleanContent, type Part } from './book/markdown.ts';

/**
 * The course book: the book of Content-to-PDF, ported into the LMS
 * (`book/`, from the tool's commit 39385a9). The course the LMS already loads
 * (`getCourse`: parts, chapters, chapter markdown) becomes the tool's book:
 * cover, table of contents, chapters, credits page, cut into A4 pages shown
 * as a book; "Télécharger le PDF" prints those pages. No tool beside the
 * LMS, nothing generated in advance, nothing stored.
 */

type CourseParts = Pick<CourseResponse, 'parts'>;

/**
 * The tool's parts and chapters from the course: exams, review and
 * conclusion left out, chapters cleaned as the tool cleaned them, empty
 * ones and empty parts dropped.
 */
export const bookParts = (course: CourseParts | null | undefined): Part[] => {
  const parts = [...(course?.parts ?? [])].sort(
    (a, b) => a.partIndex - b.partIndex,
  );
  const book: Part[] = [];
  for (const part of parts) {
    const chapters = [...(part.chapters ?? [])]
      .filter(
        (chapter) =>
          chapter &&
          !chapter.isCourseReview &&
          !chapter.isCourseExam &&
          !chapter.isSingleTrialExam &&
          !chapter.isCourseConclusion,
      )
      .sort((a, b) => a.chapterIndex - b.chapterIndex)
      .map((chapter) => ({
        title: chapter.title,
        chapterId: chapter.chapterId,
        content: cleanContent(chapter.rawContent ?? ''),
      }))
      .filter((chapter) => chapter.content !== '');
    if (chapters.length > 0) {
      book.push({ title: part.title, partId: part.partId, chapters });
    }
  }
  return book;
};

/** The chapter where a reader leaves a review, if the course has one. */
export const reviewChapterId = (
  course: CourseParts | null | undefined,
): string | null =>
  course?.parts
    ?.flatMap((part) => part.chapters ?? [])
    .find((chapter) => chapter?.isCourseReview)?.chapterId ?? null;

export const hasBook = (course: CourseParts): boolean =>
  bookParts(course).length > 0;

/** An image of a chapter, where the chapter page finds it (CDN prefix). */
export const courseImageUrl =
  (assetPrefix: string) =>
  (src: string): string =>
    src.startsWith('http') || src.startsWith('/')
      ? src
      : `${assetPrefix}/${src}`;

export interface BookText {
  tab: string;
  failed: string;
  locked: string;
  empty: string;
  loading: string;
  previous: string;
  next: string;
  download: string;
  downloadShort: string;
  bookView: string;
  scrollView: string;
  /** The print window's waiting screen. */
  preparing: string;
  printHint: string;
  /** Stage lines under the progress bar; {done}, {total}, {pages} filled in. */
  stageHtml: string;
  stageImages: string;
  stagePages: string;
}

/**
 * The words of the book page itself (`features.book.*`), from the interface
 * language's `t` (the `$lang` of the URL). The book's own text stays in
 * the course's language (`book/i18n.ts`, `bookWords`). The stage lines
 * keep `{done}`, `{total}`, `{pages}` for the reader to fill in.
 */
export const bookText = (t: Translate): BookText => ({
  tab: t('features.book.tab'),
  failed: t('features.book.failed'),
  loading: t('features.book.loading'),
  stageHtml: placeholders(t, 'features.book.stageHtml', 'done', 'total'),
  stageImages: placeholders(t, 'features.book.stageImages', 'done', 'total'),
  stagePages: placeholders(t, 'features.book.stagePages', 'pages'),
  previous: t('features.book.previous'),
  next: t('features.book.next'),
  download: t('features.book.download'),
  downloadShort: t('features.book.downloadShort'),
  bookView: t('features.book.bookView'),
  scrollView: t('features.book.scrollView'),
  preparing: t('features.book.preparing'),
  printHint: t('features.book.printHint'),
  locked: t('features.book.locked'),
  empty: t('features.book.empty'),
});

/** The tab, for an academy: on when it turns it on and the course has chapters. */
export const bookFeature = (
  features: Pick<Features, 'book'> = academy.features,
): Feature => ({
  id: 'book',
  tab: {
    appliesTo: (course) => features.book && hasBook(course),
    id: 'book',
    label: 'features.book.tab',
    path: 'book',
  },
});

export const book = bookFeature();
