import type { Translate } from '../text.ts';

/**
 * Words of the diploma in the browser (`features.diploma.*` in the locale
 * files). The page speaks the interface language (`$lang` of the URL), the
 * certificate the course's: each is built from that language's `t`.
 */

export interface DiplomaText {
  tab: string;
  percent: (n: number) => string;
  title: string;
  intro: string;
  instructions: string;
  rules: (questions: number, minutes: number, pass: number) => string[];
  privacy: string;
  noStorage: string;
  start: string;
  exam: string;
  answered: (n: number, total: number) => string;
  timeLeft: string;
  submit: string;
  confirmSubmit: (missing: number) => string;
  yesSubmit: string;
  noGoBack: string;
  passed: string;
  failed: string;
  score: string;
  correct: (n: number, total: number) => string;
  passHint: (pass: number) => string;
  tryAgain: string;
  retake: string;
  nameLabel: string;
  namePlaceholder: string;
  getCertificate: string;
  certificate: string;
  savePdf: string;
  printHint: string;
  editName: string;
  back: string;
  review: string;
  yourAnswer: string;
  noAnswer: string;
  rightAnswer: string;
  history: string;
  best: string;
  loading: string;
  noQuestions: string;
  failedLoad: string;
  // the diploma block of the course conclusion
  conclusionHeadline: string;
  conclusionAbout: (questions: number, pass: number) => string;
  conclusionPassed: (score: string) => string;
  conclusionFailed: (score: string) => string;
  conclusionNotTaken: string;
  conclusionTake: string;
  // the two modes of the exam tab (final steps as tabs)
  modeFinal: string;
  modeFinalHint: string;
  modePractice: string;
  modePracticeHint: string;
  modeLabel: string;
  practiceRight: string;
  practiceWrong: string;
  practiceRightAnswer: string;
  practiceNext: string;
  practiceRestart: string;
  practiceAnswered: (n: number) => string;
  practiceCorrect: (percent: string) => string;
  practiceSeen: (n: number, total: number) => string;
  practiceNote: string;
  // the practice filter
  practiceSettings: string;
  filterTitle: string;
  filterDifficulty: string;
  difficultyName: (value: string) => string;
  filterTopics: string;
  filterPart: (n: number, title: string) => string;
  filterOther: string;
  filterShowChapters: (part: string) => string;
  filterAll: string;
  filterNone: string;
  filterMatch: (n: number) => string;
  filterApply: string;
  filterReset: string;
  filterClose: string;
  filterActive: string;
  filterEdit: string;
  filterOpen: string;
  filterParts: (numbers: string[]) => string;
  filterChapters: (numbers: string[]) => string;
  // the diploma tab before a pass (final steps as tabs)
  lockedHeadline: string;
  lockedAction: string;
}

/** `none` for 0, `one` for 1, `many` above: the keys of a counted text. */
const counted = (n: number) => (n > 1 ? 'many' : n > 0 ? 'one' : 'none');

const DIFFICULTIES = ['easy', 'intermediate', 'hard'];

/** The words of the diploma page, from the interface language's `t`. */
export const diplomaText = (t: Translate): DiplomaText => ({
  tab: t('features.diploma.tab'),
  percent: (n) => t('features.diploma.percent', { n }),
  title: t('features.diploma.title'),
  intro: t('features.diploma.intro'),
  instructions: t('features.diploma.instructions'),
  rules: (questions, minutes, pass) => [
    t('features.diploma.rules.questions', { questions }),
    t('features.diploma.rules.timer', { minutes }),
    t('features.diploma.rules.pass', { pass }),
    t('features.diploma.rules.retake'),
  ],
  privacy: t('features.diploma.privacy'),
  noStorage: t('features.diploma.noStorage'),
  start: t('features.diploma.start'),
  exam: t('features.diploma.exam'),
  answered: (n, total) => t('features.diploma.answered', { n, total }),
  timeLeft: t('features.diploma.timeLeft'),
  submit: t('features.diploma.submit'),
  confirmSubmit: (missing) =>
    t(`features.diploma.confirmSubmit.${counted(missing)}`, { n: missing }),
  yesSubmit: t('features.diploma.yesSubmit'),
  noGoBack: t('features.diploma.noGoBack'),
  passed: t('features.diploma.passed'),
  failed: t('features.diploma.failed'),
  score: t('features.diploma.score'),
  correct: (n, total) => t('features.diploma.correct', { n, total }),
  passHint: (pass) => t('features.diploma.passHint', { pass }),
  tryAgain: t('features.diploma.tryAgain'),
  retake: t('features.diploma.retake'),
  nameLabel: t('features.diploma.nameLabel'),
  namePlaceholder: t('features.diploma.namePlaceholder'),
  getCertificate: t('features.diploma.getCertificate'),
  certificate: t('features.diploma.certificate'),
  savePdf: t('features.diploma.savePdf'),
  printHint: t('features.diploma.printHint'),
  editName: t('features.diploma.editName'),
  back: t('features.diploma.back'),
  review: t('features.diploma.review'),
  yourAnswer: t('features.diploma.yourAnswer'),
  noAnswer: t('features.diploma.noAnswer'),
  rightAnswer: t('features.diploma.rightAnswer'),
  history: t('features.diploma.history'),
  best: t('features.diploma.best'),
  loading: t('features.diploma.loading'),
  noQuestions: t('features.diploma.noQuestions'),
  failedLoad: t('features.diploma.failedLoad'),
  conclusionHeadline: t('features.diploma.conclusionHeadline'),
  conclusionAbout: (questions, pass) =>
    t('features.diploma.conclusionAbout', { questions, pass }),
  conclusionPassed: (score) =>
    t('features.diploma.conclusionPassed', { score }),
  conclusionFailed: (score) =>
    t('features.diploma.conclusionFailed', { score }),
  conclusionNotTaken: t('features.diploma.conclusionNotTaken'),
  conclusionTake: t('features.diploma.conclusionTake'),
  modeFinal: t('features.diploma.modeFinal'),
  modeFinalHint: t('features.diploma.modeFinalHint'),
  modePractice: t('features.diploma.modePractice'),
  modePracticeHint: t('features.diploma.modePracticeHint'),
  modeLabel: t('features.diploma.modeLabel'),
  practiceRight: t('features.diploma.practiceRight'),
  practiceWrong: t('features.diploma.practiceWrong'),
  practiceRightAnswer: t('features.diploma.practiceRightAnswer'),
  practiceNext: t('features.diploma.practiceNext'),
  practiceRestart: t('features.diploma.practiceRestart'),
  practiceAnswered: (n) =>
    t(`features.diploma.practiceAnswered.${n > 1 ? 'many' : 'one'}`, { n }),
  practiceCorrect: (percent) =>
    t('features.diploma.practiceCorrect', { percent }),
  practiceSeen: (n, total) => t('features.diploma.practiceSeen', { n, total }),
  practiceNote: t('features.diploma.practiceNote'),
  practiceSettings: t('features.diploma.practiceSettings'),
  filterTitle: t('features.diploma.filterTitle'),
  filterDifficulty: t('features.diploma.filterDifficulty'),
  // a difficulty the locales do not know: its own name, capitalised
  difficultyName: (value) =>
    value === ''
      ? t('features.diploma.difficulty.none')
      : DIFFICULTIES.includes(value)
        ? t(`features.diploma.difficulty.${value}`)
        : value.charAt(0).toUpperCase() + value.slice(1),
  filterTopics: t('features.diploma.filterTopics'),
  filterPart: (n, title) => t('features.diploma.filterPart', { n, title }),
  filterOther: t('features.diploma.filterOther'),
  filterShowChapters: (part) =>
    t('features.diploma.filterShowChapters', { part }),
  filterAll: t('features.diploma.filterAll'),
  filterNone: t('features.diploma.filterNone'),
  filterMatch: (n) => {
    const count = n === 0 ? 'none' : n === 1 ? 'one' : 'many';
    return t(`features.diploma.filterMatch.${count}`, { n });
  },
  filterApply: t('features.diploma.filterApply'),
  filterReset: t('features.diploma.filterReset'),
  filterClose: t('features.diploma.filterClose'),
  filterActive: t('features.diploma.filterActive'),
  filterEdit: t('features.diploma.filterEdit'),
  filterOpen: t('features.diploma.filterOpen'),
  filterParts: (numbers) =>
    t(`features.diploma.filterParts.${numbers.length > 1 ? 'many' : 'one'}`, {
      list: numbers.join(', '),
    }),
  filterChapters: (numbers) =>
    t(
      `features.diploma.filterChapters.${numbers.length > 1 ? 'many' : 'one'}`,
      {
        list: numbers.join(', '),
      },
    ),
  lockedHeadline: t('features.diploma.lockedHeadline'),
  lockedAction: t('features.diploma.lockedAction'),
});

export interface CertificateText {
  heading: string;
  awarded: string;
  forCourse: string;
  score: string;
  date: string;
  code: string;
  unverified: string;
  percent: (n: number) => string;
  /** How the date is written (`toLocaleDateString`). */
  dateLocale: string;
}

/**
 * The words of the certificate, from the COURSE language's `t`; the date
 * as French for a French course, British English otherwise.
 */
export const certificateText = (
  t: Translate,
  courseLanguage: string | undefined,
): CertificateText => ({
  heading: t('features.diploma.certificateDocument.heading'),
  awarded: t('features.diploma.certificateDocument.awarded'),
  forCourse: t('features.diploma.certificateDocument.forCourse'),
  score: t('features.diploma.certificateDocument.score'),
  date: t('features.diploma.certificateDocument.date'),
  code: t('features.diploma.certificateDocument.code'),
  unverified: t('features.diploma.certificateDocument.unverified'),
  percent: (n) => t('features.diploma.certificateDocument.percent', { n }),
  dateLocale: courseLanguage?.toLowerCase().startsWith('fr')
    ? 'fr-FR'
    : 'en-GB',
});
