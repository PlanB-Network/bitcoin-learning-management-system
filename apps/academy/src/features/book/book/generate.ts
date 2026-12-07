/**
 * The book of a course, as the tool's `/api/generate` type "course" made
 * it (commit 39385a9): cover, table of contents, parts and chapters, final
 * credits page, then the footer the paginator copies onto every page.
 * No I/O here: the caller brings the course, and this works the same in
 * the LMS and in the harness.
 */
import {
  bookCss,
  generateBackCoverHtml,
  generateBookCoverHtml,
} from './cover.ts';
import {
  type ImageUrl,
  type MarkdownToHtml,
  type Part,
  renderMarkdown,
} from './markdown.ts';
import {
  type BookBrand,
  type CourseCredits,
  generateCourseBodyHtml,
  generateCoverHtml,
  generateFinalPageHtml,
  generateFooterHtml,
  generateTocHtml,
  type Locales,
  type QrCode,
} from './templates.ts';
import { escapeHtml, formatCourseCode } from './utils.ts';

export interface BookInput {
  /** Folder name of the course in the content repo (`btc101`). */
  code: string;
  lang: string;
  name: string;
  goal: string;
  objectives: string[];
  parts: Part[];
  reviewUrl: string;
  credits: CourseCredits;
  brand: BookBrand;
  qr: QrCode;
  locales: Locales;
  toHtml: MarkdownToHtml;
  imageUrl: ImageUrl;
  /** The date on the cover (default: today). */
  today?: string;
}

export interface Book {
  title: string;
  lang: string;
  /** Everything that goes in the book's body, in order. */
  bodyHtml: string;
}

export function generateBook(input: BookInput): Book {
  const title = input.name || input.code.toUpperCase();
  const locales = { ...input.locales, lang: input.lang };

  const bodyHtml = [
    generateBookCoverHtml({
      name: title,
      courseCode: input.code,
      lang: input.lang,
      authors: input.credits.teachers,
      brandName: input.brand.name,
      style: input.brand.cover,
      year: (input.today ?? new Date().toISOString()).slice(0, 4),
    }),
    generateCoverHtml({
      courseCode: input.code,
      lang: input.lang,
      name: input.name,
      goal: input.goal,
      objectives: input.objectives,
      brand: input.brand,
      locales,
      today: input.today,
    }),
    generateTocHtml(input.parts, locales),
    generateCourseBodyHtml(input.parts, locales, input.toHtml, input.imageUrl),
    generateFinalPageHtml({
      courseName: title,
      reviewUrl: input.reviewUrl,
      credits: input.credits,
      brand: input.brand,
      qr: input.qr,
      locales,
    }),
    // The book always closes on its back cover.
    generateBackCoverHtml({
      line: `${formatCourseCode(input.code)} · ${title}`,
      brandName: input.brand.name,
      style: input.brand.cover,
    }),
    generateFooterHtml(
      formatCourseCode(input.code),
      escapeHtml(title),
      input.brand,
    ),
  ].join('\n');

  return { title, lang: input.lang, bodyHtml };
}

/**
 * The same book, chapter by chapter, letting the browser paint between
 * chapters and reporting `done / total` (the book's progress bar). The
 * markdown of each chapter is rendered once, ahead, then reused.
 */
export async function generateBookAsync(
  input: BookInput,
  onChapter: (done: number, total: number) => void,
  pause: () => Promise<void> = () => new Promise((r) => setTimeout(r, 0)),
): Promise<Book> {
  const rendered = new Map<string, string>();
  const toHtml: MarkdownToHtml = (markdown) => {
    const known = rendered.get(markdown);
    if (known !== undefined) return known;
    const html = input.toHtml(markdown);
    rendered.set(markdown, html);
    return html;
  };
  const chapters = input.parts.flatMap((part) => part.chapters);
  onChapter(0, chapters.length);
  for (let i = 0; i < chapters.length; i++) {
    renderMarkdown(chapters[i].content, toHtml, input.imageUrl);
    onChapter(i + 1, chapters.length);
    await pause();
  }
  return generateBook({ ...input, toHtml });
}

/** The whole book as one HTML document (the tool's output, unpaginated). */
export function bookDocument(book: Book, extraHead = ''): string {
  return `<!DOCTYPE html>
<html lang="${escapeHtml(book.lang)}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(book.title)}</title>
  <style>${bookCss()}</style>
  ${extraHead}
</head>
<body>
${book.bodyHtml}
</body>
</html>`;
}
