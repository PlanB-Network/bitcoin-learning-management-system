// Ported from Content-to-PDF (src/lib/i18n.ts, commit 39385a9).
// Keys are the LMS locale keys (public/locales/<lang>.json).

import type { Translate } from '../../text.ts';

export type Translations = Record<string, unknown>;

const DEFAULTS: Record<string, string> = {
  'words.course': 'Course',
  'words.chapter': 'Chapter',
  'words.hours': 'hours',
  'words.goal': 'Goal',
  'words.description': 'Description',
  'words.free': 'Free',
  'words.online': 'Online',
  'words.level.beginner': 'Beginner',
  'words.level.intermediate': 'Intermediate',
  'words.level.advanced': 'Advanced',
  'words.level.expert': 'Expert',
  'words.level.level': 'Level',
  'courses.details.curriculum': 'Curriculum',
  'courses.details.objectives': 'Objectives',
  'courses.details.objectivesTitle': 'What you will learn:',
  'courses.details.taughtBy': 'This course is taught by',
  'courses.details.description': 'Description',
  'courses.details.learning': 'Learning path',
  'courses.quizz.quizz': 'Quiz',
  'courses.exam.answersReview': 'Answers review',
  'courses.exam.finalExam': 'Final exam',
  'courses.exam.explanations': 'Explanations',
  'courses.final.endOfCourse': 'End of',
  'courses.final.thankYouCompleting': 'Thank you for completing this course.',
  'courses.final.leaveReview':
    'Your feedback means a lot! Drop us a comment online for the next student to start learning.',
  'courses.final.credits': 'Credits',
  'courses.final.teacher': 'Teacher',
  'courses.final.contributors': 'Contributors',
  'courses.final.proofreaders': 'Proofreaders',
  'courses.final.license': 'License',
  'courses.final.source': 'Source',
  'courses.final.contribute':
    'If you want to contribute or make improvements, feel free to join our community or create a PR.',
  'courses.final.discoverMore': 'Discover more courses on',
  'courses.final.thankYouDedication':
    'Thank you for your dedication to Bitcoin study.',
  'courses.final.thankYouInstructor':
    'Thank you to the instructor who chose to use our free and open-source educational content.',
};

/**
 * The book's own words, for the keys the LMS locales lack (the
 * credits page, labels the tool wrote in English). They live in the
 * locale files under `features.book.document.*` (French and English; other
 * languages fall back to English) and come in the book's language
 * (`bookWords`, from the course language's `t`).
 */
export interface BookWords {
  instructor: string;
  part: string;
  seeMore: string;
  // "End of" + title read "Fin de Le parcours…": a line of its own.
  endOfCourse: string;
  teacher: string;
  contributors: string;
  proofreaders: string;
  license: string;
  thankYouCompleting: string;
  leaveReview: string;
  credits: string;
  discoverMore: string;
  thankYouDedication: string;
  thankYouInstructor: string;
}

/** The tool's key for each of the book's own words. */
const BOOK_WORD_KEYS: Record<string, keyof BookWords> = {
  'book.instructor': 'instructor',
  'book.part': 'part',
  'book.seeMore': 'seeMore',
  'book.endOfCourse': 'endOfCourse',
  'courses.final.teacher': 'teacher',
  'courses.final.contributors': 'contributors',
  'courses.final.proofreaders': 'proofreaders',
  'courses.final.license': 'license',
  'courses.final.thankYouCompleting': 'thankYouCompleting',
  'courses.final.leaveReview': 'leaveReview',
  'courses.final.credits': 'credits',
  'courses.final.discoverMore': 'discoverMore',
  'courses.final.thankYouDedication': 'thankYouDedication',
  'courses.final.thankYouInstructor': 'thankYouInstructor',
};

/** The book's own words (`features.book.document.*`), from the book language's `t`. */
export const bookWords = (tr: Translate): BookWords => ({
  instructor: tr('features.book.document.instructor'),
  part: tr('features.book.document.part'),
  seeMore: tr('features.book.document.seeMore'),
  endOfCourse: tr('features.book.document.endOfCourse'),
  teacher: tr('features.book.document.teacher'),
  contributors: tr('features.book.document.contributors'),
  proofreaders: tr('features.book.document.proofreaders'),
  license: tr('features.book.document.license'),
  thankYouCompleting: tr('features.book.document.thankYouCompleting'),
  leaveReview: tr('features.book.document.leaveReview'),
  credits: tr('features.book.document.credits'),
  discoverMore: tr('features.book.document.discoverMore'),
  thankYouDedication: tr('features.book.document.thankYouDedication'),
  thankYouInstructor: tr('features.book.document.thankYouInstructor'),
});

/**
 * "End of the course" in languages whose locale files lack the book's
 * own words (only en and fr have them); they win over the English
 * fallback.
 */
const OTHER_LANGUAGES: Record<string, Partial<BookWords>> = {
  de: { endOfCourse: 'Ende des Kurses' },
  es: { endOfCourse: 'Fin del curso' },
  it: { endOfCourse: 'Fine del corso' },
  pt: { endOfCourse: 'Fim do curso' },
  nl: { endOfCourse: 'Einde van de cursus' },
};

function getNestedValue(
  obj: Translations,
  keyPath: string,
): string | undefined {
  const keys = keyPath.split('.');
  let current: unknown = obj;
  for (const k of keys) {
    if (current == null || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[k];
  }
  return typeof current === 'string' ? current : undefined;
}

/**
 * Translate a key path using pre-loaded locale data.
 * Falls back to English locale, then to hardcoded defaults.
 * The book's own words (`words`) come before English.
 */
export function t(
  locale: Translations | null,
  enLocale: Translations | null,
  keyPath: string,
  lang?: string,
  words?: BookWords | null,
): string {
  // Try requested language
  if (locale) {
    const val = getNestedValue(locale, keyPath);
    if (val) return val;
  }

  // The book's own words, for keys the LMS locales do not have
  const word = BOOK_WORD_KEYS[keyPath];
  if (word) {
    const own =
      (lang ? OTHER_LANGUAGES[lang.split('-')[0]]?.[word] : undefined) ??
      words?.[word];
    if (own) return own;
  }

  // Fallback to English
  if (enLocale) {
    const val = getNestedValue(enLocale, keyPath);
    if (val) return val;
  }

  // Fallback to hardcoded defaults
  return DEFAULTS[keyPath] || keyPath;
}
