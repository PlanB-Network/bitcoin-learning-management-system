/**
 * Ported from Content-to-PDF (`src/lib/templates/cover.ts`, `course.ts`,
 * `styles.ts` footer, commit 39385a9): cover, table of contents, body,
 * final credits page, page footer. Same markup and classes as the tool.
 *
 * Changed: the brand (logo, name, site) and the QR codes are given by the
 * caller instead of PlanB's logo and api.qrserver.com, and the review link
 * points at the LMS that shows the book.
 */
import type { CoverStyle } from './cover.ts';
import { type BookWords, type Translations, t } from './i18n.ts';
import {
  type ImageUrl,
  type MarkdownToHtml,
  type Part,
  renderMarkdown,
} from './markdown.ts';
import {
  escapeHtml,
  formatCourseCode,
  getLanguageName,
  getTodayDate,
} from './utils.ts';

export interface BookBrand {
  /** The academy's name: the instructor line and the closing words. */
  name: string;
  /** URL of the logo for light pages (cover, page footer, last page). */
  logo: string;
  /**
   * The site's address (origin): "Discover more courses on <name>" links
   * to it. The book prints the brand name, never a host (it once printed
   * the dev server's address).
   */
  url: string;
  /** Colours and mark of the designed cover (page 1). */
  cover: CoverStyle;
}

/** A QR code for a URL, as HTML (an inline SVG or an image). */
export type QrCode = (url: string, size: number) => string;

export interface CourseCredits {
  teachers: string[];
  contributors: string[];
  proofreaders: string[];
}

export interface Locales {
  locale: Translations | null;
  enLocale: Translations | null;
  /** The book's language, for the words the LMS locales lack. */
  lang?: string;
  /** The book's own words, in the book's language (`bookWords`). */
  words: BookWords;
}

const say = (locales: Locales, key: string) =>
  t(locales.locale, locales.enLocale, key, locales.lang, locales.words);

// As an image: an inline SVG with text glitched when the page is scaled.
const logo = (brand: BookBrand, className: string) =>
  `<img class="${className}" src="${escapeHtml(brand.logo)}" alt="${escapeHtml(brand.name)}" style="margin:0" />`;

export function generateCoverHtml(options: {
  courseCode: string;
  lang: string;
  name: string;
  goal: string;
  objectives: string[];
  brand: BookBrand;
  locales: Locales;
  today?: string;
}): string {
  const { courseCode, lang, name, goal, objectives, brand } = options;
  const locales = options.locales;

  const today = options.today ?? getTodayDate();
  const langName = getLanguageName(lang);
  const formattedCode = formatCourseCode(courseCode);
  const learningLabel = say(locales, 'courses.details.learning');
  const objectivesTitle = say(locales, 'courses.details.objectivesTitle');
  const translatedGoal = say(locales, 'words.goal');

  let objectivesHtml = '';
  if (objectives && objectives.length > 0) {
    objectivesHtml = `
      <div class="cover-objectives">
        <div class="cover-objectives-label">${escapeHtml(learningLabel)}</div>
        <p class="cover-objectives-title">${escapeHtml(objectivesTitle)}</p>
        <ul class="objectives-list">
          ${objectives.map((o) => `<li>${escapeHtml(o)}</li>`).join('\n          ')}
        </ul>
      </div>
    `;
  }

  const instructorHtml = `
    <div class="instructor-section">
      <div class="instructor-logo-wrap">${logo(brand, 'instructor-logo-svg')}</div>
      <hr class="instructor-divider" />
      <div class="instructor-name-line">${escapeHtml(say(locales, 'book.instructor'))}: ${escapeHtml(brand.name)}</div>
      <hr class="instructor-divider" />
    </div>
  `;

  return `
    <div class="cover-page">
      ${instructorHtml}
      <h1 class="cover-title">${escapeHtml(name)}</h1>
      <p class="cover-code">${formattedCode}</p>
      <p class="cover-meta">${langName} | ${today}</p>

      <div class="cover-goal">
        <div class="cover-goal-label">${escapeHtml(translatedGoal)}</div>
        ${escapeHtml(goal)}
      </div>

      ${objectivesHtml}
    </div>
  `;
}

export function generateTocHtml(parts: Part[], locales: Locales): string {
  const curriculumLabel = say(locales, 'courses.details.curriculum');

  let tocEntries = '';
  for (let pi = 0; pi < parts.length; pi++) {
    const part = parts[pi];
    tocEntries += `<div class="toc-part">${escapeHtml(part.title.toUpperCase())}</div>\n`;
    for (let ci = 0; ci < part.chapters.length; ci++) {
      const ch = part.chapters[ci];
      const num = `${pi + 1}.${ci + 1}`;
      const anchor = `chapter-${pi}-${ci}`;
      tocEntries += `<div class="toc-chapter"><a href="#${anchor}">${num} - ${escapeHtml(ch.title)}</a></div>\n`;
    }
  }

  return `
    <div class="toc-heading">${escapeHtml(curriculumLabel)}</div>
    ${tocEntries}
    <div class="toc-end"></div>
  `;
}

export function generateCourseBodyHtml(
  parts: Part[],
  locales: Locales,
  toHtml: MarkdownToHtml,
  imageUrl: ImageUrl,
): string {
  let html = '';

  for (let pi = 0; pi < parts.length; pi++) {
    const part = parts[pi];

    html += `
      <div class="part-header">
        <div class="part-label">${escapeHtml(say(locales, 'book.part'))} ${pi + 1}</div>
        <h1 class="part-title">${escapeHtml(part.title)}</h1>
      </div>
    `;

    for (let ci = 0; ci < part.chapters.length; ci++) {
      const ch = part.chapters[ci];
      const num = `${pi + 1}.${ci + 1}`;
      const anchor = `chapter-${pi}-${ci}`;

      html += `
        <div class="chapter-header" id="${anchor}">
          <div class="chapter-part-name">${escapeHtml(part.title)}</div>
          <div class="chapter-number">${say(locales, 'words.chapter')} ${num}</div>
          <h2 class="chapter-title">${escapeHtml(ch.title)}</h2>
        </div>
      `;

      html += `${renderMarkdown(ch.content, toHtml, imageUrl)}\n`;
    }
  }

  return html;
}

export function generateFinalPageHtml(options: {
  courseName: string;
  /** Where a reader leaves a review (the course, or its review chapter). */
  reviewUrl: string;
  credits: CourseCredits;
  brand: BookBrand;
  qr: QrCode;
  locales: Locales;
}): string {
  const { courseName, reviewUrl, credits, brand, qr, locales } = options;
  const tr = (key: string) => escapeHtml(say(locales, key));

  const row = (label: string, value: string) => `
      <div class="final-credit-row">
        <span class="final-credit-label">${label}</span>
        <span class="final-credit-value">${value}</span>
      </div>`;

  let creditsHtml = '';
  if (credits.teachers.length > 0) {
    creditsHtml += row(
      tr('courses.final.teacher'),
      escapeHtml(credits.teachers.join(', ')),
    );
  }
  if (credits.contributors.length > 0) {
    creditsHtml += row(
      tr('courses.final.contributors'),
      escapeHtml(credits.contributors.join(', ')),
    );
  }
  if (credits.proofreaders.length > 0) {
    creditsHtml += row(
      tr('courses.final.proofreaders'),
      escapeHtml(credits.proofreaders.join(', ')),
    );
  }
  creditsHtml += row(tr('courses.final.license'), 'CC BY-SA 4.0');

  // The tool's "Source" row (a GitHub link) and "contribute" box (a Discord
  // link) are left out: an academy's config has no such links yet.
  return `
    <div class="final-page">
      <div class="final-header">
        <div class="final-header-rule"></div>
        <p class="final-kicker">${tr('book.endOfCourse')}</p>
        <h2>${escapeHtml(courseName)}</h2>
        <p>${tr('courses.final.thankYouCompleting')}</p>
      </div>

      <div class="final-review">
        <div class="final-review-text">
          <p>${tr('courses.final.leaveReview')}</p>
        </div>
        <div class="final-review-qr">
          <a href="${escapeHtml(reviewUrl)}">${qr(reviewUrl, 100)}</a>
          <a class="resource-card-url" href="${escapeHtml(reviewUrl)}">${tr('book.seeMore')}</a>
        </div>
      </div>

      <div class="final-credits">
        <div class="final-credits-heading">${tr('courses.final.credits')}</div>
        ${creditsHtml}
      </div>

      <div class="final-cta">
        <p>${tr('courses.final.discoverMore')} <a href="${escapeHtml(brand.url)}"><strong>${escapeHtml(brand.name)}</strong></a></p>
        <p>${tr('courses.final.thankYouDedication')}</p>
        <p class="final-cta-instructor">${tr('courses.final.thankYouInstructor')}</p>
      </div>

      <div class="final-logo">
        ${logo(brand, 'pdf-footer-logo')}
      </div>
    </div>
  `;
}

export function generateFooterHtml(
  courseCode: string,
  courseName: string,
  brand: BookBrand,
): string {
  return `
    <div class="pdf-footer">
      <div class="pdf-footer-top">
        <div class="pdf-footer-course">${courseCode} — ${courseName}</div>
        <div class="pdf-footer-right">
          <span class="pdf-footer-chapter"></span>
          <span class="pdf-footer-sep">|</span>
          <span class="pdf-footer-page"></span>/<span class="pdf-footer-total"></span>
        </div>
      </div>
      <div class="pdf-footer-logos">
        ${logo(brand, 'pdf-footer-logo')}
      </div>
    </div>
  `;
}
