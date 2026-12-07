/**
 * Ported from Content-to-PDF (`src/lib/markdown.ts`, commit 39385a9), the
 * "course" book only (no full-course resource cards, no teacher guide).
 *
 * Two changes, both injections so the module needs no package:
 * - the markdown → HTML step is given by the caller (`MarkdownToHtml`);
 *   the tool used markdown-it `{ html, linkify, typographer }`;
 * - where an image lives is given by the caller (`ImageUrl`); the tool
 *   pointed at GitHub raw or its local `/bec` copy.
 */

export interface CourseFrontmatter {
  name: string;
  goal: string;
  objectives: string[];
}

export interface Chapter {
  title: string;
  chapterId: string;
  content: string;
}

export interface Part {
  title: string;
  partId: string;
  chapters: Chapter[];
}

export interface ParsedCourse {
  frontmatter: CourseFrontmatter;
  intro: string;
  parts: Part[];
  reviewChapterId: string | null;
}

export type MarkdownToHtml = (markdown: string) => string;
export type ImageUrl = (src: string) => string;
export type ParseYaml = (text: string) => unknown;

function extractFrontmatter(
  raw: string,
  parseYaml: ParseYaml,
): { data: Record<string, unknown>; content: string } {
  const match = raw.match(/^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/);
  if (!match) {
    return { data: {}, content: raw };
  }
  try {
    const data = parseYaml(match[1]) as Record<string, unknown>;
    return { data: data || {}, content: match[2] };
  } catch {
    return { data: {}, content: raw };
  }
}

const SKIP_TITLES = new Set([
  'final section',
  'reviews & ratings',
  'final exam',
  'conclusion',
]);

/** A course `<lang>.md` file as the content repo holds it. */
export function parseCourseMarkdown(
  rawContent: string,
  parseYaml: ParseYaml,
): ParsedCourse {
  const { data, content } = extractFrontmatter(rawContent, parseYaml);
  const frontmatter: CourseFrontmatter = {
    name: (data.name as string) || '',
    goal: (data.goal as string) || '',
    objectives: (data.objectives as string[]) || [],
  };

  const plusSepIdx = content.indexOf('\n+++\n');
  let intro = '';
  let mainContent = content;

  if (plusSepIdx !== -1) {
    intro = content.substring(0, plusSepIdx).trim();
    mainContent = content.substring(plusSepIdx + 5).trim();
  }

  let reviewChapterId: string | null = null;
  const reviewMatch = mainContent.match(
    /<chapterId>([^<]+)<\/chapterId>\s*\n\s*<isCourseReview>true<\/isCourseReview>/,
  );
  if (reviewMatch) {
    reviewChapterId = reviewMatch[1].trim();
  }

  const parts: Part[] = [];
  const partMatches = [
    ...mainContent.matchAll(/^# (.+)\n+<partId>([^<]+)<\/partId>/gm),
  ];

  for (let i = 0; i < partMatches.length; i++) {
    const match = partMatches[i];
    const partTitle = match[1].trim();
    const partId = match[2].trim();

    if (SKIP_TITLES.has(partTitle.toLowerCase())) continue;

    const partStart = (match.index ?? 0) + match[0].length;
    const partEnd =
      i + 1 < partMatches.length
        ? (partMatches[i + 1].index ?? mainContent.length)
        : mainContent.length;
    const partContent = mainContent.substring(partStart, partEnd).trim();

    const chapterMatches = [
      ...partContent.matchAll(/^## (.+)\n+<chapterId>([^<]+)<\/chapterId>/gm),
    ];
    const chapters: Chapter[] = [];

    for (let j = 0; j < chapterMatches.length; j++) {
      const cm = chapterMatches[j];
      const chapterTitle = cm[1].trim();
      const chapterId = cm[2].trim();

      if (SKIP_TITLES.has(chapterTitle.toLowerCase())) continue;

      const chStart = (cm.index ?? 0) + cm[0].length;
      const chEnd =
        j + 1 < chapterMatches.length
          ? (chapterMatches[j + 1].index ?? partContent.length)
          : partContent.length;
      const chapterContent = partContent.substring(chStart, chEnd).trim();

      if (
        /<isCourseReview>true<\/isCourseReview>/.test(chapterContent) ||
        /<isCourseExam>/.test(chapterContent) ||
        /<isCourseConclusion>/.test(chapterContent)
      ) {
        continue;
      }

      const cleaned = cleanContent(chapterContent);
      if (!cleaned) continue;

      chapters.push({ title: chapterTitle, chapterId, content: cleaned });
    }

    if (chapters.length > 0) {
      parts.push({ title: partTitle, partId, chapters });
    }
  }

  return { frontmatter, intro: cleanContent(intro), parts, reviewChapterId };
}

/** The tool's clean-up of a chapter (simplified mode: no standalone URLs). */
export function cleanContent(content: string): string {
  let c = content;
  c = c.replace(/<partId>[^<]*<\/partId>/g, '');
  c = c.replace(/<chapterId>[^<]*<\/chapterId>/g, '');
  c = c.replace(/<isCourseReview>[^<]*<\/isCourseReview>/g, '');
  c = c.replace(/<isCourseExam>[^<]*<\/isCourseExam>/g, '');
  c = c.replace(/<isCourseConclusion>[^<]*<\/isCourseConclusion>/g, '');
  c = c.replace(/^\+\+\+\s*$/gm, '');
  c = c.replace(/^:::\w.*$/gm, '');
  c = c.replace(
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\s*$/gm,
    '',
  );
  c = c.replace(/^\s*(true|false)\s*$/gm, '');
  c = c.replace(/^https?:\/\/[^\s]+\s*$/gm, '');
  c = c.replace(
    /^!\[[^\]]*\]\(https?:\/\/(?:www\.)?(?:youtu\.be|youtube\.com)[^)]*\)\s*$/gm,
    '',
  );
  c = c.replace(/^---\s*\n.*?name:.*?\n---\s*$/gms, '');
  c = c.replace(/\n{3,}/g, '\n\n');
  return c.trim();
}

/**
 * A chapter's markdown as book HTML: local images pointed at `imageUrl`,
 * task lists as checkboxes, a lone image wrapped so it never splits.
 */
export function renderMarkdown(
  md: string,
  toHtml: MarkdownToHtml,
  imageUrl: ImageUrl,
): string {
  const processed = md.replace(
    /!\[([^\]]*)\]\(([^)]+)\)/g,
    (_match, alt: string, target: string) => {
      if (target.startsWith('http://') || target.startsWith('https://')) {
        return `![${alt}](${target})`;
      }
      // `src "title"`: only the path is rewritten
      const [src, ...title] = target.split(' ');
      const rest = title.length > 0 ? ` ${title.join(' ')}` : '';
      return `![${alt}](${imageUrl(src)}${rest})`;
    },
  );

  let html = toHtml(processed);

  html = html.replace(/<li>\s*\[( |x)\]\s*/gi, (_match, check: string) => {
    const checked = check.toLowerCase() === 'x' ? ' checked' : '';
    return `<li class="task-list-item"><input type="checkbox" disabled${checked}> `;
  });

  return wrapImages(html);
}

const IMG = /<img\b[^>]*>/g;
const title = (img: string) => /\stitle="([^"]*)"/.exec(img)?.[1] ?? '';
const figure = (img: string, caption: string) =>
  `<div class="img-wrap">${img}${caption ? `<p class="img-caption">${caption}</p>` : ''}</div>`;

/**
 * The image rule (not in the tool; images were cut on a long course):
 * every image is a block of its own, with its caption inside, so the
 * paginator moves image and caption together and never has to place a
 * paragraph of several images taller than a page.
 *
 * - a paragraph of images only (consecutive `![]()` lines) becomes one
 *   block per image;
 * - an image followed in its paragraph by one short line of text (the
 *   caption written under it) becomes one block, that line as caption;
 * - otherwise the image's title (`![alt](src "title")`) is its caption.
 */
export function wrapImages(html: string): string {
  return html
    .replace(
      /<p>((?:\s*<img\b[^>]*>\s*(?:<br\s*\/?>)?)+)\s*<\/p>/g,
      (_match, imgs: string) =>
        (imgs.match(IMG) ?? [])
          .map((img) => figure(img, title(img)))
          .join('\n'),
    )
    .replace(
      /<p>\s*(<img\b[^>]*>)\s*(?:<br\s*\/?>)?\s*([^<>]{1,200}?)\s*<\/p>/g,
      (_match, img: string, caption: string) => figure(img, caption),
    );
}

/** The tool's image rule for a content repo laid out on disk or on GitHub. */
export const contentRepoImageUrl =
  (base: string, code: string, lang: string): ImageUrl =>
  (imgRef) => {
    const cleaned = imgRef.replace(/^\.\//, '');
    if (cleaned.startsWith('assets/')) {
      return `${base}/courses/${code}/${cleaned}`;
    }
    return `${base}/courses/${code}/assets/${lang}/${cleaned}`;
  };
