/**
 * The cover of a course book: page 1, edge to edge, in
 * the brand's cover colours (`identity.bookCover` of the academy's config): a dark
 * ground, soft halos, one accent, the mark, the title large, the course
 * code, the teachers, the brand name at the bottom. Not from Content-to-PDF:
 * the tool's text cover follows it as page 2.
 *
 * Sizes are in CSS pixels of an A4 page (794 × 1123, which is 210 × 297 mm
 * at 96 dpi), so the screen and the PDF lay it out the same.
 */
import { getSharedCss } from './styles.ts';
import { escapeHtml, formatCourseCode, getLanguageName } from './utils.ts';

export interface CoverStyle {
  background: string;
  halo: string;
  accent: string;
  text: string;
  /** URL of the mark drawn at the top. */
  mark: string;
}

export const COVER_CSS = `
.book-cover {
  position: absolute; inset: 0; overflow: hidden;
  background: var(--cover-bg); color: var(--cover-text);
  font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
}
.book-cover-halo { position: absolute; border-radius: 50%; pointer-events: none; }
.book-cover-halo-1 {
  width: 980px; height: 980px; right: -420px; top: -360px;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--cover-halo) 48%, transparent), transparent);
}
.book-cover-halo-2 {
  width: 760px; height: 760px; left: -360px; bottom: -300px;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--cover-halo) 26%, transparent), transparent);
}
.book-cover img.book-cover-mark {
  position: absolute; left: 76px; top: 80px; height: 44px; width: auto;
  max-width: none; max-height: none; margin: 0; display: block;
}
.book-cover-main { position: absolute; left: 76px; right: 96px; bottom: 260px; }
.book-cover-code {
  font-size: 14px; font-weight: 700; letter-spacing: 4px; text-transform: uppercase;
  color: var(--cover-accent); margin: 0 0 22px;
}
.book-cover h1.book-cover-title {
  font-size: 58px; line-height: 1.04; font-weight: 800; letter-spacing: -1.2px;
  color: var(--cover-text); margin: 0; text-align: left;
}
.book-cover-rule { width: 72px; height: 4px; border-radius: 2px; background: var(--cover-accent); margin: 36px 0 22px; }
.book-cover-author { font-size: 18px; line-height: 1.4; opacity: 0.85; margin: 0; }
.book-cover-foot {
  position: absolute; left: 76px; right: 76px; bottom: 72px;
  display: flex; justify-content: space-between; align-items: baseline; gap: 16px;
}
.book-cover-brand { font-size: 24px; font-weight: 800; letter-spacing: -0.4px; }
.book-cover-meta { font-size: 13px; opacity: 0.6; }
.pdf-page.pdf-bleed { padding: 0 !important; }
`;

/** An image and its caption, one block (see `wrapImages`). */
export const FIGURE_CSS = `
.img-wrap { margin: 14px 0; }
.final-header .final-kicker {
  font-size: 10pt; font-weight: 700; letter-spacing: 2px; text-transform: uppercase;
  color: #FF5C00; margin: 0 0 8px;
}
.img-wrap img { margin: 0 auto; }
.img-wrap .img-caption {
  max-width: 80%; margin: 6px auto 0; text-align: center;
  font-size: 9pt; line-height: 1.35; font-style: italic; color: #666;
}
`;

/** The book's CSS: the tool's, plus the covers' and the figures'. */
export const bookCss = (root = 'body'): string =>
  `${getSharedCss(root)}\n${COVER_CSS}\n${BACK_COVER_CSS}\n${FIGURE_CSS}`;

export const BACK_COVER_CSS = `
.book-back-cover {
  position: absolute; inset: 0; overflow: hidden;
  background: var(--cover-bg); color: var(--cover-text);
  font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
  display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
}
.book-back-cover .book-cover-halo-1 { left: -420px; right: auto; top: auto; bottom: -380px; }
.book-back-cover .book-cover-halo-2 { right: -360px; left: auto; top: -300px; bottom: auto; }
.book-back-cover img.book-back-mark {
  position: relative; height: 56px; width: auto; max-width: none; max-height: none; margin: 0 0 40px; display: block;
}
.book-back-line { position: relative; font-size: 15px; line-height: 1.5; opacity: 0.75; margin: 0 96px; }
.book-back-rule { position: relative; width: 48px; height: 3px; border-radius: 2px; background: var(--cover-accent); margin: 28px 0; }
.book-back-brand { position: relative; font-size: 30px; font-weight: 800; letter-spacing: -0.5px; }
`;

const coverVars = (style: CoverStyle) =>
  [
    `--cover-bg:${style.background}`,
    `--cover-halo:${style.halo}`,
    `--cover-accent:${style.accent}`,
    `--cover-text:${style.text}`,
  ]
    .map(escapeHtml)
    .join(';');

/**
 * The back cover (4e de couverture), last page of the book: the front
 * cover's ground and halos, the mark, one line, the brand name.
 */
export function generateBackCoverHtml(options: {
  line: string;
  brandName: string;
  style: CoverStyle;
}): string {
  const { line, brandName, style } = options;
  return `
    <div class="book-back-cover" style="${coverVars(style)}">
      <div class="book-cover-halo book-cover-halo-1"></div>
      <div class="book-cover-halo book-cover-halo-2"></div>
      <img class="book-back-mark" src="${escapeHtml(style.mark)}" alt="" />
      <p class="book-back-line">${escapeHtml(line)}</p>
      <div class="book-back-rule"></div>
      <span class="book-back-brand">${escapeHtml(brandName)}</span>
    </div>
  `;
}

export function generateBookCoverHtml(options: {
  name: string;
  courseCode: string;
  lang: string;
  authors: string[];
  brandName: string;
  style: CoverStyle;
  year: string;
}): string {
  const { name, courseCode, lang, authors, brandName, style, year } = options;
  const vars = coverVars(style);

  return `
    <div class="book-cover" style="${vars}">
      <div class="book-cover-halo book-cover-halo-1"></div>
      <div class="book-cover-halo book-cover-halo-2"></div>
      <img class="book-cover-mark" src="${escapeHtml(style.mark)}" alt="" />
      <div class="book-cover-main">
        <p class="book-cover-code">${escapeHtml(formatCourseCode(courseCode))}</p>
        <h1 class="book-cover-title">${escapeHtml(name)}</h1>
        <div class="book-cover-rule"></div>
        ${authors.length > 0 ? `<p class="book-cover-author">${escapeHtml(authors.join(', '))}</p>` : ''}
      </div>
      <div class="book-cover-foot">
        <span class="book-cover-brand">${escapeHtml(brandName)}</span>
        <span class="book-cover-meta">${escapeHtml(getLanguageName(lang))} · ${escapeHtml(year)}</span>
      </div>
    </div>
  `;
}
