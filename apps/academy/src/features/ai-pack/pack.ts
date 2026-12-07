/**
 * The AI pack: one markdown document a learner
 * pastes into, or attaches to, THEIR OWN AI (ChatGPT, Claude…) so that it
 * can help them with the course. The LMS runs no AI: the pack is made in the
 * browser from what the course page already loads (`getCourse`: parts,
 * chapters, raw chapter markdown; `content.getCourseQuizQuestions`: the
 * question bank), in the COURSE language. The content repo does not change.
 *
 * In this order: instructions for the AI, the course's identity card, the
 * plan (numbered as in the book), the full text chapter by chapter, the
 * question bank grouped by chapter, the credits.
 *
 * Plain TypeScript, no DOM, no React: the unit tests and the harness
 * import it as is.
 */
import type { CourseResponse } from '@blms/types';
import { formatCourseCode, getLanguageName } from '../book/book/utils.ts';
import { bookParts } from '../book/book.ts';
import { type DiplomaQuestion, examAnswers } from '../diploma/diploma.ts';
import type { Translate } from '../text.ts';

/** `<code>-<lang>-agent-ia.md`, safe as a file name. */
export const packFilename = (code: string, language: string): string => {
  const safe = (value: string) =>
    value
      .trim()
      .replace(/[^A-Za-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  return `${safe(code).toLowerCase() || 'course'}-${safe(language) || 'xx'}-agent-ia.md`;
};

/** Characters, and rough tokens (characters / 4). */
export const packSize = (pack: string): { chars: number; tokens: number } => ({
  chars: pack.length,
  tokens: Math.ceil(pack.length / 4),
});

// ---------------------------------------------------------------- cleaning

/**
 * Tags the content sync reads and removes (`service-content/.../courses/
 * import/index.ts`), plus `partId`: none of them is text for a reader.
 */
const INTERNAL_TAGS = [
  'partId',
  'chapterId',
  'professor',
  'professorId',
  'releasePlace',
  'isOnline',
  'isInPerson',
  'isCourseReview',
  'isCourseExam',
  'isCourseConclusion',
  'isSingleTrialExam',
  'rateWeight',
  'isGdprCompliance',
  'customTcDisclaimer',
  'startDate',
  'endDate',
  'releaseDate',
  'timeZone',
  'addressLine1',
  'addressLine2',
  'addressLine3',
  'liveUrl',
  'chatUrl',
  'availableSeats',
  'liveLanguage',
];
const TAG = new RegExp(`<(${INTERNAL_TAGS.join('|')})>[\\s\\S]*?</\\1>`, 'g');

/** `![alt](src "title")`: the alt, then the title when it adds something. */
const imageText = (alt: string, title: string, words: PackWords): string => {
  const a = alt.trim().replace(/\s+/g, ' ');
  const t = title.trim().replace(/\s+/g, ' ');
  const parts = [a, t && t !== a ? t : ''].filter(Boolean);
  return parts.length > 0 ? `[${words.imageWord}${parts.join(' — ')}]` : '';
};

const YOUTUBE = /^https?:\/\/(?:www\.)?(?:youtu\.be|youtube\.com)\//;

/**
 * A chapter's markdown, for an AI: internal tags and video players
 * removed, images replaced by their description (`[Image : <alt> — <title>]`),
 * a video embedded as an image by its link (`[Vidéo : <url>]`),
 * links kept, the chapter's own headings pushed two levels down (the pack
 * puts the part at ### and the chapter at ####).
 */
export const cleanChapterMarkdown = (
  markdown: string,
  words: PackWords,
): string => {
  let c = markdown.replace(/\r\n?/g, '\n');
  c = c.replace(TAG, '');
  c = c.replace(/<isCourse\w*>[^<]*<\/isCourse\w*>/g, '');
  // directives (`:::video id=…:::`): the AI cannot play them
  c = c.replace(/^\s*:::.*$/gm, '');
  c = c.replace(/^\+\+\+\s*$/gm, '');
  // images: `![alt](src)` and `![alt](src "title")`; a video embed
  // (`![…](https://youtu.be/…)`) becomes its link
  c = c.replace(
    /!\[([^\]]*)\]\(\s*(\S+?)(?:\s+(?:"([^"]*)"|'([^']*)'))?\s*\)/g,
    (_m, alt: string, src: string, t1?: string, t2?: string) =>
      YOUTUBE.test(src)
        ? `[${words.videoWord}${src}]`
        : imageText(alt, t1 ?? t2 ?? '', words),
  );
  // headings inside the chapter: ### → #####, never deeper than ######
  c = c.replace(
    /^(#{1,6})(\s)/gm,
    (_m, hashes: string, space: string) =>
      `${'#'.repeat(Math.min(6, hashes.length + 2))}${space}`,
  );
  c = c.replace(/[ \t]+$/gm, '');
  c = c.replace(/\n{3,}/g, '\n\n');
  return c.trim();
};

// ---------------------------------------------------------------- plan

export interface PackChapter {
  /** `2.3`: part and chapter, as the book numbers them. */
  number: string;
  chapterId: string;
  title: string;
  /** The chapter's sections (its `###` headings), when the course has them. */
  sections: string[];
  /** Cleaned markdown. */
  text: string;
}

export interface PackPart {
  number: number;
  title: string;
  chapters: PackChapter[];
}

type CourseParts = Pick<CourseResponse, 'parts'>;

/**
 * The parts and chapters of the pack, numbered exactly as the book: the
 * book's chapter list (`bookParts`: review, exam and conclusion left out,
 * empty chapters and parts dropped), each chapter's raw markdown cleaned
 * for an AI.
 */
export const packParts = (
  course: CourseParts | null | undefined,
  words: PackWords,
): PackPart[] => {
  const raw = new Map(
    (course?.parts ?? [])
      .flatMap((part) => part.chapters ?? [])
      .flatMap((chapter) =>
        chapter ? [[chapter.chapterId, chapter] as const] : [],
      ),
  );
  return bookParts(course).map((part, pi) => ({
    number: pi + 1,
    title: part.title,
    chapters: part.chapters.map((chapter, ci) => {
      const source = raw.get(chapter.chapterId);
      return {
        number: `${pi + 1}.${ci + 1}`,
        chapterId: chapter.chapterId,
        title: chapter.title,
        sections: (source?.sections ?? []).filter((s) => s?.trim()),
        text: cleanChapterMarkdown(source?.rawContent ?? '', words),
      };
    }),
  }));
};

// ---------------------------------------------------------------- words

const LICENCE_URL = 'https://creativecommons.org/licenses/by-sa/4.0/';

/** The pack's own words, in the COURSE language (`packWords`). */
export interface PackWords {
  title: (name: string) => string;
  lead: string;
  h: {
    instructions: string;
    course: string;
    plan: string;
    text: string;
    bank: string;
    credits: string;
  };
  instructions: (v: {
    name: string;
    code: string;
    site: string;
    hasBank: boolean;
  }) => string;
  field: {
    title: string;
    code: string;
    teachers: string;
    level: string;
    hours: string;
    language: string;
    goal: string;
    objectives: string;
    licence: string;
    url: string;
  };
  hours: (h: number) => string;
  part: string;
  chapter: string;
  sections: string;
  bankLead: (count: number) => string;
  bankEmpty: string;
  otherQuestions: string;
  correct: string;
  explanation: string;
  attribution: (v: { name: string; code: string; teachers: string }) => string;
  credits: (v: {
    site: string;
    url: string;
    date: string;
    teachers: string;
    associated: string;
  }) => string;
  /** A course level's name (`beginner`…), or the level itself. */
  level: (level: string) => string;
  /** A question's difficulty (`easy`…), or the difficulty itself. */
  difficulty: (difficulty: string) => string;
  /** Before an image's description: `Image : ` / `Image: `. */
  imageWord: string;
  /** Before a video's link. */
  videoWord: string;
  /** A colon as the language writes it (French puts a space before). */
  colon: string;
}

const LEVELS = ['beginner', 'intermediate', 'advanced', 'expert', 'wizard'];
const DIFFICULTIES = ['easy', 'intermediate', 'hard'];

/** The pack's words (`features.aiPack.document.*`), from the course language's `t`. */
export const packWords = (t: Translate): PackWords => ({
  title: (name) => t('features.aiPack.document.title', { name }),
  lead: t('features.aiPack.document.lead'),
  h: {
    instructions: t('features.aiPack.document.headings.instructions'),
    course: t('features.aiPack.document.headings.course'),
    plan: t('features.aiPack.document.headings.plan'),
    text: t('features.aiPack.document.headings.text'),
    bank: t('features.aiPack.document.headings.bank'),
    credits: t('features.aiPack.document.headings.credits'),
  },
  instructions: ({ name, code, site, hasBank }) =>
    [
      t('features.aiPack.document.instructions.lead', {
        name,
        code,
        site,
        bank: hasBank
          ? t('features.aiPack.document.instructions.bankMention')
          : '',
      }),
      t('features.aiPack.document.instructions.explain'),
      hasBank
        ? t('features.aiPack.document.instructions.quizBank')
        : t('features.aiPack.document.instructions.quizText'),
      t('features.aiPack.document.instructions.guide'),
      t('features.aiPack.document.instructions.start'),
    ].join('\n\n'),
  field: {
    title: t('features.aiPack.document.field.title'),
    code: t('features.aiPack.document.field.code'),
    teachers: t('features.aiPack.document.field.teachers'),
    level: t('features.aiPack.document.field.level'),
    hours: t('features.aiPack.document.field.hours'),
    language: t('features.aiPack.document.field.language'),
    goal: t('features.aiPack.document.field.goal'),
    objectives: t('features.aiPack.document.field.objectives'),
    licence: t('features.aiPack.document.field.licence'),
    url: t('features.aiPack.document.field.url'),
  },
  hours: (hours) => t('features.aiPack.document.hours', { hours }),
  part: t('features.aiPack.document.part'),
  chapter: t('features.aiPack.document.chapter'),
  sections: t('features.aiPack.document.sections'),
  bankLead: (n) => t('features.aiPack.document.bankLead', { n }),
  bankEmpty: t('features.aiPack.document.bankEmpty'),
  otherQuestions: t('features.aiPack.document.otherQuestions'),
  correct: t('features.aiPack.document.correct'),
  explanation: t('features.aiPack.document.explanation'),
  attribution: ({ name, code, teachers }) =>
    t('features.aiPack.document.attribution', {
      name,
      code,
      by: teachers
        ? t('features.aiPack.document.attributionBy', { teachers })
        : '',
      licenceUrl: LICENCE_URL,
    }),
  credits: ({ site, url, date, teachers, associated }) =>
    [
      teachers
        ? t('features.aiPack.document.credits.teacher', { teachers })
        : '',
      associated
        ? t('features.aiPack.document.credits.associated', {
            teachers: associated,
          })
        : '',
      t('features.aiPack.document.credits.translations'),
      t('features.aiPack.document.credits.licence', {
        licenceUrl: LICENCE_URL,
      }),
      t('features.aiPack.document.credits.prepared', {
        site,
        date,
        courseUrl: url,
      }),
    ]
      .filter(Boolean)
      .join('\n'),
  level: (level) =>
    LEVELS.includes(level)
      ? t(`features.aiPack.document.levels.${level}`)
      : level,
  difficulty: (difficulty) =>
    DIFFICULTIES.includes(difficulty)
      ? t(`features.aiPack.document.difficulty.${difficulty}`)
      : difficulty,
  imageWord: t('features.aiPack.document.imageWord'),
  videoWord: t('features.aiPack.document.videoWord'),
  colon: t('features.aiPack.document.colon'),
});

// ---------------------------------------------------------------- question bank

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const DIFFICULTY_ORDER: Record<string, number> = {
  easy: 0,
  intermediate: 1,
  hard: 2,
};

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

/** One question: text, lettered answers (alphabetical, as in the exam), the correct one marked, explanation. */
export const formatQuestion = (
  question: DiplomaQuestion,
  index: number,
  words: PackWords,
): string => {
  const difficulty = words.difficulty(question.difficulty);
  const answers = examAnswers(question).map(
    (answer, i) =>
      `- ${LETTERS[i]}. ${oneLine(answer.text)}${answer.order === 0 ? ` ✅ (${words.correct})` : ''}`,
  );
  const explanation = question.explanation?.trim();
  return [
    `**Q${index}** · ${difficulty}`,
    oneLine(question.question),
    '',
    ...answers,
    ...(explanation
      ? ['', `*${words.explanation}*${words.colon} ${oneLine(explanation)}`]
      : []),
  ].join('\n');
};

const usable = (rows: readonly DiplomaQuestion[] | null | undefined) =>
  (rows ?? []).filter(
    (q) =>
      q?.question?.trim() &&
      q.answer?.trim() &&
      (q.wrongAnswers ?? []).some((w) => w?.trim()),
  );

/**
 * The bank, grouped by the plan's chapters (a question carries its
 * `chapterId`), easy to hard inside a chapter; questions of a chapter that
 * is not in the plan come last, under one heading. Numbered Q1…Qn.
 */
export const questionBank = (
  parts: readonly PackPart[],
  rows: readonly DiplomaQuestion[] | null | undefined,
  words: PackWords,
): { markdown: string; count: number } => {
  const questions = usable(rows);
  if (questions.length === 0) return { markdown: words.bankEmpty, count: 0 };

  const sorted = (list: DiplomaQuestion[]) =>
    [...list].sort(
      (a, b) =>
        (DIFFICULTY_ORDER[a.difficulty] ?? 3) -
          (DIFFICULTY_ORDER[b.difficulty] ?? 3) || a.id.localeCompare(b.id),
    );
  const chapters = parts.flatMap((part) => part.chapters);
  const known = new Set(chapters.map((c) => c.chapterId));
  const groups: { heading: string; list: DiplomaQuestion[] }[] = chapters.map(
    (c) => ({
      heading: `${words.chapter} ${c.number} — ${c.title}`,
      list: sorted(questions.filter((q) => q.chapterId === c.chapterId)),
    }),
  );
  groups.push({
    heading: words.otherQuestions,
    list: sorted(
      questions.filter((q) => !q.chapterId || !known.has(q.chapterId)),
    ),
  });

  let n = 0;
  const blocks = groups
    .filter((g) => g.list.length > 0)
    .map(
      (g) =>
        `### ${g.heading}\n\n${g.list.map((q) => formatQuestion(q, ++n, words)).join('\n\n')}`,
    );
  return {
    markdown: `${words.bankLead(n)}\n\n${blocks.join('\n\n')}`,
    count: n,
  };
};

// ---------------------------------------------------------------- the pack

export interface PackCourse {
  id: string;
  /** The course code (`btc101`). */
  code: string;
  name: string;
  /** The course language: the pack's language. */
  language: string;
  level?: string | null;
  hours?: number | null;
  goal?: string | null;
  objectives?: readonly string[] | null;
  teachers: readonly string[];
  associatedTeachers?: readonly string[];
  parts: CourseParts['parts'];
}

export interface PackInput {
  course: PackCourse;
  /** The course questions (`content.getCourseQuizQuestions`); null when they could not be loaded. */
  questions: readonly DiplomaQuestion[] | null | undefined;
  /** The site name (`brand.siteName`). */
  siteName: string;
  /** The course page's address. */
  courseUrl: string;
  /** YYYY-MM-DD. */
  today?: string;
  /** The pack's own words, in the course language (`packWords`). */
  words: PackWords;
}

const list = (names: readonly string[] | undefined) =>
  (names ?? []).filter((n) => n?.trim()).join(', ');

export interface Pack {
  markdown: string;
  parts: PackPart[];
  questionCount: number;
  filename: string;
}

/** The whole pack. */
export const buildPack = (input: PackInput): Pack => {
  const { course, siteName, courseUrl, words } = input;
  const parts = packParts(course, words);
  const bank = questionBank(parts, input.questions, words);
  const code = formatCourseCode(course.code);
  const teachers = list(course.teachers);
  const today = input.today ?? new Date().toISOString().split('T')[0];
  const f = words.field;
  const c = words.colon;

  const objectives = (course.objectives ?? []).filter((o) => o?.trim());
  const identity = [
    `- **${f.title}**${c} ${course.name}`,
    `- **${f.code}**${c} ${code}`,
    teachers ? `- **${f.teachers}**${c} ${teachers}` : '',
    course.level ? `- **${f.level}**${c} ${words.level(course.level)}` : '',
    course.hours ? `- **${f.hours}**${c} ${words.hours(course.hours)}` : '',
    `- **${f.language}**${c} ${getLanguageName(course.language)}`,
    course.goal?.trim() ? `- **${f.goal}**${c} ${oneLine(course.goal)}` : '',
    objectives.length > 0
      ? `- **${f.objectives}**${c}\n${objectives.map((o) => `  - ${oneLine(o)}`).join('\n')}`
      : '',
    `- **${f.licence}**${c} ${words.attribution({ name: course.name, code, teachers })}`,
    `- **${f.url}**${c} ${courseUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  const plan = parts
    .map(
      (part) =>
        `**${words.part} ${part.number} — ${part.title}**\n${part.chapters
          .map(
            (c) =>
              `- ${c.number} ${c.title}${
                c.sections.length > 0
                  ? `\n  - ${words.sections}${words.colon} ${c.sections.join(' · ')}`
                  : ''
              }`,
          )
          .join('\n')}`,
    )
    .join('\n\n');

  const text = parts
    .map(
      (part) =>
        `### ${words.part} ${part.number} — ${part.title}\n\n${part.chapters
          .map(
            (c) =>
              `#### ${words.chapter} ${c.number} — ${c.title}\n\n${c.text}`,
          )
          .join('\n\n')}`,
    )
    .join('\n\n');

  const credits = words.credits({
    site: siteName,
    url: courseUrl,
    date: today,
    teachers,
    associated: list(course.associatedTeachers),
  });

  const markdown = [
    `# ${words.title(course.name)}`,
    `> ${words.lead}`,
    `## ${words.h.instructions}`,
    words.instructions({
      name: course.name,
      code,
      site: siteName,
      hasBank: bank.count > 0,
    }),
    `## ${words.h.course}`,
    identity,
    `## ${words.h.plan}`,
    plan,
    `## ${words.h.text}`,
    text,
    `## ${words.h.bank}`,
    bank.markdown,
    `## ${words.h.credits}`,
    credits,
  ].join('\n\n');

  return {
    markdown: `${markdown.trim()}\n`,
    parts,
    questionCount: bank.count,
    filename: packFilename(course.code, course.language),
  };
};

/** The pack's course from what `getCourse` returns. */
export const packCourseOf = (course: CourseResponse): PackCourse => ({
  id: course.id,
  code: course.index,
  name: course.name,
  language: course.language,
  level: course.level,
  hours: course.hours,
  goal: course.goal,
  objectives: course.objectives,
  teachers: course.mainProfessors.map((p) => p.name),
  associatedTeachers: course.associatedProfessors.map((p) => p.name),
  parts: course.parts,
});
