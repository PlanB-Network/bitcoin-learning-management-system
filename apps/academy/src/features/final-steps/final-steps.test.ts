/// <reference types="mocha" />

import assert from 'node:assert';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import type { CourseResponse } from '@blms/types';
import type { Features } from '../../brands/schema.ts';
import { bookFeature } from '../book/book.ts';
import { brandDiplomaTabs, brandTabOrder } from '../course-tabs.ts';
import { conclusionTab } from '../diploma/conclusion.ts';
import { diplomaReducer, openingStage, PART_STAGES } from '../diploma/flow.ts';
import { ALL_ON, PLANB } from '../features.fixture.ts';
import { translateIn, translateKeyIn } from '../locales.fixture.ts';
import { getFeatureTabs } from '../registry.ts';
import {
  finalStepCard,
  finalStepFeatures,
  finalStepHref,
  finalStepOf,
  finalStepsText,
  hasExam,
  hasReview,
  reviewChapterOf,
} from './final-steps.ts';

/** Browser diploma, final steps as tabs, the row ordered, the book on. */
const TABS: Features = ALL_ON;
const words = (lang: string) => finalStepsText(translateIn(lang));
const CHAPTERS: Features = { ...ALL_ON, finalSteps: 'chapters' };
const ACCOUNT: Features = {
  ...ALL_ON,
  diploma: 'account',
  finalSteps: 'chapters',
};

/** A course as the markdown makes it: chapters, then review, exam, conclusion. */
const courseWith = (
  final: object[],
  extra: Partial<CourseResponse> = {},
): CourseResponse =>
  ({
    id: 'c-1',
    language: 'fr',
    hasAssignment: false,
    parts: [
      {
        partIndex: 1,
        title: 'Partie',
        chapters: [
          {
            chapterId: 'ch-1',
            chapterIndex: 1,
            title: 'Un',
            rawContent: '# Un\n\nTexte.',
          },
        ],
      },
      { partIndex: 2, title: 'Fin', chapters: final },
    ],
    ...extra,
  }) as unknown as CourseResponse;

const FINAL = [
  { chapterId: 'rev', chapterIndex: 1, isCourseReview: true, rawContent: '' },
  { chapterId: 'exa', chapterIndex: 2, isCourseExam: true, rawContent: '' },
  {
    chapterId: 'con',
    chapterIndex: 3,
    isCourseConclusion: true,
    rawContent: '',
  },
];
const course = courseWith(FINAL);

/** The row `get-tabs.tsx` builds for a self-paced course with a course exam. */
const row = (
  brand: Features,
  features = [bookFeature(brand), ...finalStepFeatures(brand)],
) => {
  const upstream = [
    {
      id: 'courseChapter',
      label: 'words.course',
      href: '/courses/c-1/ch-1',
      onlyForLoggedIn: false,
    },
    {
      id: 'overview',
      label: 'words.overview',
      href: '/courses/c-1/overview',
      onlyForLoggedIn: false,
    },
    {
      id: 'retakeExam',
      label: 'words.diploma',
      href: '/courses/c-1/retake-exam',
      onlyForLoggedIn: true,
    },
    { id: 'credits', label: 'words.credits', href: '/courses/c-1/credits' },
  ];
  return brandTabOrder(
    brandDiplomaTabs(
      [
        ...upstream,
        ...getFeatureTabs(course, features, undefined, translateKeyIn),
      ],
      brand,
    ),
    '/courses/name-c-1',
    brand,
  );
};

describe('final steps as tabs: the feature', () => {
  it('is off by default (Plan ₿ Academy: chapters) and in chapters mode', () => {
    assert.strictEqual(PLANB.finalSteps, 'chapters');
    for (const features of [PLANB, CHAPTERS, ACCOUNT]) {
      assert.deepStrictEqual(
        getFeatureTabs(course, finalStepFeatures(features)),
        [],
      );
    }
    assert.strictEqual(
      getFeatureTabs(course, finalStepFeatures(TABS)).length,
      3,
    );
  });

  it('knows which chapter stands for which tab, the conclusion for none', () => {
    assert.strictEqual(finalStepOf({ isCourseExam: true }), 'exam');
    assert.strictEqual(finalStepOf({ isSingleTrialExam: true }), 'exam');
    assert.strictEqual(finalStepOf({ isCourseReview: true }), 'review');
    assert.strictEqual(
      finalStepOf({ isCourseConclusion: true } as Parameters<
        typeof finalStepOf
      >[0]),
      null,
    );
    assert.strictEqual(finalStepOf({}), null);
    assert.strictEqual(finalStepOf(null), null);
    assert.strictEqual(finalStepOf(undefined), null);
  });

  it('finds the exam (course, single trial, assignment) and the review chapter', () => {
    assert.ok(hasExam(course));
    assert.ok(hasExam(courseWith([{ isSingleTrialExam: true }])));
    assert.ok(hasExam(courseWith([], { hasAssignment: true })));
    assert.ok(!hasExam(courseWith([FINAL[0], FINAL[2]])));
    assert.ok(hasReview(course));
    assert.ok(!hasReview(courseWith([FINAL[1]])));
    assert.deepStrictEqual(reviewChapterOf(course)?.chapterId, 'rev');
    assert.strictEqual(reviewChapterOf(courseWith([FINAL[1]])), null);
    assert.strictEqual(reviewChapterOf(undefined), null);
    // a course without parts (the registry's test course) has neither
    assert.ok(!hasExam({} as CourseResponse));
    assert.ok(!hasReview({} as CourseResponse));
  });
});

describe('final steps as tabs: the tab row', () => {
  it('tabs mode: …, book, exam, diploma, review, credits last; no Plan ₿ diploma tab', () => {
    const tabs = row(TABS);
    assert.deepStrictEqual(
      tabs.map((t) => t.id),
      [
        'overview',
        'courseChapter',
        'book',
        'exam',
        'diploma',
        'review',
        'credits',
      ],
    );
    assert.deepStrictEqual(
      tabs.find((t) => t.id === 'diploma'),
      {
        id: 'diploma',
        label: 'Diplôme',
        href: '/courses/c-1/diploma',
        onlyForLoggedIn: false,
      },
    );
    const exam = tabs.find((t) => t.id === 'exam');
    const review = tabs.find((t) => t.id === 'review');
    assert.deepStrictEqual(exam, {
      id: 'exam',
      label: 'Examen',
      href: '/courses/c-1/exam',
      onlyForLoggedIn: false,
    });
    // visible to logged-out readers: the form asks them to sign in itself
    assert.deepStrictEqual(review, {
      id: 'review',
      label: 'Évaluation',
      href: '/courses/c-1/review',
      onlyForLoggedIn: false,
    });
    assert.ok(
      !tabs.some((t) => t.id === 'retakeExam' || t.id === 'singleTrialExam'),
    );
  });

  it('tabs mode, a course with both exams: no Plan ₿ diploma tab', () => {
    const both = [
      { id: 'retakeExam', href: '/r', onlyForLoggedIn: true },
      { id: 'singleTrialExam', href: '/s', onlyForLoggedIn: true },
      { id: 'exam', href: '/courses/c-1/exam' },
    ];
    assert.deepStrictEqual(
      brandDiplomaTabs(both, TABS).map((t) => t.id),
      ['exam'],
    );
  });

  it('chapters mode: Plan ₿’s diploma tab stays, no exam, diploma nor review tab', () => {
    assert.deepStrictEqual(
      row(CHAPTERS).map((t) => t.id),
      ['overview', 'courseChapter', 'retakeExam', 'book', 'credits'],
    );
    assert.strictEqual(
      row(CHAPTERS).find((t) => t.id === 'retakeExam')?.onlyForLoggedIn,
      false,
    );
    // Plan ₿ Academy (account diploma): its diploma tab, logged-in only
    const planb = row(ACCOUNT, finalStepFeatures(ACCOUNT));
    assert.deepStrictEqual(
      planb.map((t) => t.id),
      ['overview', 'courseChapter', 'retakeExam', 'credits'],
    );
    assert.strictEqual(
      planb.find((t) => t.id === 'retakeExam')?.onlyForLoggedIn,
      true,
    );
    // and with Plan ₿'s tab order (no brand ordering) nothing moves
    const upstream = [
      { id: 'courseChapter', href: '/a' },
      { id: 'overview', href: '/b' },
    ];
    assert.deepStrictEqual(brandTabOrder(upstream, '/x', PLANB), upstream);
  });

  it('shows only the final steps a course has, none for a course without them', () => {
    // a course with a review but no exam: review only
    assert.deepStrictEqual(
      getFeatureTabs(
        courseWith([FINAL[0], FINAL[2]]),
        finalStepFeatures(TABS),
      ).map((t) => t.id),
      ['review'],
    );
    const noFinal = courseWith([FINAL[2]]);
    assert.deepStrictEqual(
      getFeatureTabs(noFinal, finalStepFeatures(TABS)),
      [],
    );
  });

  it('the registry carries the three tabs, labelled in the course language', () => {
    assert.deepStrictEqual(
      getFeatureTabs(
        course,
        finalStepFeatures(TABS),
        undefined,
        translateKeyIn,
      ).map((t) => t.label),
      ['Examen', 'Diplôme', 'Évaluation'],
    );
    const en = courseWith(FINAL, { language: 'en' });
    assert.deepStrictEqual(
      getFeatureTabs(
        en,
        finalStepFeatures(TABS),
        undefined,
        translateKeyIn,
      ).map((t) => t.label),
      ['Exam', 'Diploma', 'Review'],
    );
    assert.strictEqual(finalStepsText(translateIn('de')).exam, 'Exam');
  });
});

describe('final steps as tabs: chapter cards', () => {
  it('lead to the tabs the row shows', () => {
    const tabs = row(TABS);
    for (const step of ['exam', 'review'] as const) {
      const card = finalStepCard(step, 'c-1', words('fr'));
      assert.strictEqual(card.href, finalStepHref('c-1', step));
      assert.strictEqual(
        card.href,
        tabs.find((t) => t.id === step)?.href,
        step,
      );
    }
  });

  it('say "Passer l’examen final →" and "Donner votre avis →"', () => {
    assert.strictEqual(
      finalStepCard('exam', 'c', words('fr')).action,
      'Passer l’examen final →',
    );
    assert.strictEqual(
      finalStepCard('review', 'c', words('fr')).action,
      'Donner votre avis →',
    );
    assert.strictEqual(
      finalStepCard('exam', 'c', words('en')).action,
      'Take the final exam →',
    );
    assert.strictEqual(
      finalStepCard('review', 'c', words('en-GB')).action,
      'Give your feedback →',
    );
  });
});

describe('final steps as tabs: guard', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const src = path.resolve(here, '../..');
  const courseDir = path.join(src, 'routes/$lang/_course/courses/$courseSlug');
  const pages = path.join(courseDir, '_$courseSlug');
  const read = (file: string) => readFileSync(file, 'utf8');
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const file = path.join(dir, name);
      if (statSync(file).isDirectory()) return files(file);
      return /\.tsx?$/.test(name) && !name.endsWith('.test.ts') ? [file] : [];
    });

  it('mounts the exam view only from the exam tab route in tabs mode', () => {
    const diplomaDir = path.join(here, '../diploma');
    // every file outside the diploma feature that draws the exam
    const drawing = files(src)
      .filter((file) => !file.startsWith(diplomaDir))
      .filter((file) =>
        /\b(DiplomaPanel|DiplomaPage|ExamTabPage|DiplomaTabPage|mountDiploma)\b/.test(
          read(file),
        ),
      )
      .map((file) => path.relative(pages, file))
      .sort();
    assert.deepStrictEqual(drawing, [
      '$chapterSlug.tsx',
      'diploma.tsx',
      'exam.tsx',
      'retake-exam.tsx',
      'single-trial-exam.tsx',
    ]);
    // the exam tab draws the exam part, the diploma tab the certificate part, nothing else does
    assert.match(
      read(path.join(pages, 'exam.tsx')),
      /component:\s*academy\.features\.finalSteps === 'tabs' \? ExamTabPage : CourseHomeRedirect,/,
    );
    assert.match(
      read(path.join(pages, 'diploma.tsx')),
      /component:\s*academy\.features\.finalSteps === 'tabs'\s*\? DiplomaTabPage\s*: CourseHomeRedirect,/,
    );
    const using = (name: string) =>
      drawing.filter((file) =>
        new RegExp(`\\b${name}\\b`).test(read(path.join(pages, file))),
      );
    assert.deepStrictEqual(using('ExamTabPage'), ['exam.tsx']);
    assert.deepStrictEqual(using('DiplomaTabPage'), ['diploma.tsx']);
    const page = read(path.join(here, '../diploma/diploma-page.tsx'));
    assert.deepStrictEqual(page.match(/part="\w+"/g), [
      'part="all"',
      'part="exam"',
      'part="certificate"',
    ]);
    assert.match(
      page,
      /export const ExamTabPage = \(\) => \(\s*<DiplomaShell\s+tab=\{[^}]+\}\s+part="exam"\s*\/>/,
    );
    assert.match(
      page,
      /export const DiplomaTabPage = \(\) => \(\s*<DiplomaShell\s+tab=\{[^}]+\}\s+part="certificate"/,
    );
    // the old URLs: a redirect before anything else
    for (const name of ['retake-exam.tsx', 'single-trial-exam.tsx']) {
      assert.match(
        read(path.join(pages, name)),
        /component:\s*academy\.features\.finalSteps === 'tabs'\s*\? DiplomaTabRedirect\s*:/,
        name,
      );
    }
    // the chapters: the card, never the exam nor the form
    const chapter = read(path.join(pages, '$chapterSlug.tsx'));
    assert.match(
      chapter,
      /const finalStepTab =\s*academy\.features\.finalSteps === 'tabs' \? finalStepOf\(chapter\) : null;/,
    );
    assert.match(
      chapter,
      /\{finalStepTab && \(\s*<FinalStepCard\s+step=\{finalStepTab\}/,
    );
    assert.match(chapter, /\{chapter\.isCourseReview && !finalStepTab && \(/);
    for (const flag of ['isCourseExam', 'isSingleTrialExam']) {
      assert.match(
        chapter,
        new RegExp(
          `\\{chapter\\.${flag} &&\\s*!finalStepTab &&\\s*\\(academy\\.features\\.diploma === 'browser'`,
        ),
        flag,
      );
    }
    // the chapters keep the whole diploma (part 'all'), only when the final steps are chapters
    assert.strictEqual(chapter.match(/<DiplomaPanel \/>/g)?.length, 2);
    // the card and the pages draw no exam
    for (const name of [
      'final-step-card.tsx',
      'final-step-pages.tsx',
      'final-steps.ts',
    ]) {
      assert.doesNotMatch(
        read(path.join(here, name)),
        /DiplomaPanel|mountDiploma/,
        name,
      );
    }
  });

  it('redirects the old exam URLs to the diploma tab, the tab URLs home in chapters mode', () => {
    const pagesCode = read(path.join(here, 'final-step-pages.tsx'));
    assert.match(
      pagesCode,
      /export const DiplomaTabRedirect = \(\) => <FinalStepRedirect step="diploma" \/>;/,
    );
    for (const name of ['retake-exam.tsx', 'single-trial-exam.tsx']) {
      assert.match(
        read(path.join(pages, name)),
        /component:\s*academy\.features\.finalSteps === 'tabs'\s*\? DiplomaTabRedirect\s*:/,
        name,
      );
    }
    assert.match(
      pagesCode,
      /<Navigate replace to=\{finalStepHref\(course\.id, step\)\} \/>/,
    );
    assert.strictEqual(finalStepHref('c-1', 'exam'), '/courses/c-1/exam');
    assert.match(
      read(path.join(pages, 'review.tsx')),
      /component:\s*academy\.features\.finalSteps === 'tabs' \? ReviewPage : CourseHomeRedirect,/,
    );
    // the routes exist in the route tree
    const tree = read(path.join(src, 'routeTree.gen.ts'));
    for (const step of ['exam', 'diploma', 'review']) {
      assert.ok(existsSync(path.join(pages, `${step}.tsx`)), step);
      assert.ok(
        tree.includes(
          `'/$lang/_course/courses/$courseSlug/_$courseSlug/${step}': {`,
        ),
        `routeTree: ${step}`,
      );
      assert.ok(
        tree.includes(`fullPath: '/$lang/courses/$courseSlug/${step}';`),
        step,
      );
    }
  });

  it('the card links to its tab; the review tab keeps the form’s login rule', () => {
    const card = read(path.join(here, 'final-step-card.tsx'));
    assert.match(card, /finalStepCard\(step, courseId,/);
    assert.match(card, /<Link to=\{card\.href\}/);
    const pagesCode = read(path.join(here, 'final-step-pages.tsx'));
    assert.match(
      pagesCode,
      /<CourseReviewComponent[\s\S]*formDisabled=\{!isLoggedIn\}/,
    );
    assert.match(pagesCode, /chapterId=\{reviewChapter\.chapterId\}/);
  });

  it('the conclusion leads to the tabs', () => {
    const block = read(path.join(here, '../diploma/conclusion-diploma.tsx'));
    assert.match(
      block,
      /academy\.features\.finalSteps === 'tabs'\s*\? finalStepHref\(course\.id, conclusionTab\(outcome\)\)/,
    );
    // passed → diploma, otherwise → exam
    assert.strictEqual(
      conclusionTab({ status: 'passed', score: 90, startedAt: 1 }),
      'diploma',
    );
    assert.strictEqual(
      conclusionTab({ status: 'failed', score: 50, startedAt: 1 }),
      'exam',
    );
    assert.strictEqual(conclusionTab({ status: 'notTaken' }), 'exam');
    const conclusion = read(
      path.join(
        courseDir,
        '-components/course-conclusion/course-conclusion.tsx',
      ),
    );
    assert.match(
      conclusion,
      /course && reviewChapterId && finalStepsAsTabs \? \([^\n]*\n\s*<div[^>]*>\s*<Link to=\{finalStepHref\(course\.id, 'review'\)\}>/,
    );
    assert.match(
      conclusion,
      /finalStepsAsTabs && course \/\/ the exam tab\s*\? finalStepHref\(course\.id, 'exam'\)/,
    );
  });

  it('every step change of the exam and the tab opening go to the top of the page', () => {
    // each move to a step counts (`moves`), the view scrolls up when it changes
    const view = read(path.join(here, '../diploma/diploma-view.tsx'));
    assert.match(
      view,
      /useEffect\(\(\) => \{\s*if \(model\.moves === moves\.current\) return;\s*moves\.current = model\.moves;\s*scrollPageToTop\(\);\s*\}, \[model\.moves\]\);/,
    );
    let model = diplomaReducer(
      {
        part: 'exam',
        stage: 'intro',
        state: { attempt: null, results: [], name: '' },
        shown: null,
        mode: 'final',
        moves: 0,
      },
      {
        type: 'start',
        attempt: { questionIds: ['q'], startedAt: 0, answers: {} },
      },
    );
    assert.strictEqual(model.moves, 1);
    model = diplomaReducer(model, {
      type: 'answer',
      questionId: 'q',
      order: 0,
    });
    assert.strictEqual(model.moves, 1);
    model = diplomaReducer(model, { type: 'submit', now: 1 });
    assert.strictEqual(model.moves, 2);
    model = diplomaReducer(model, { type: 'mode', mode: 'practice' });
    assert.strictEqual(model.moves, 3);
    for (const file of [
      '../diploma/diploma-page.tsx',
      'final-step-pages.tsx',
    ]) {
      assert.match(
        read(path.join(here, file)),
        /useEffect\(\(\) => \{\s*scrollPageToTop\(\);\s*\}, \[\]\);/,
        file,
      );
    }
  });
});

describe('final steps as tabs: scrollPageToTop', () => {
  it('scrolls the window to its top at once, and never throws without a window', async () => {
    const { scrollPageToTop } = await import('../scroll.ts');
    const g = globalThis as { window?: unknown };
    const saved = g.window;
    try {
      delete g.window;
      scrollPageToTop();
      const calls: unknown[] = [];
      g.window = { scrollTo: (...args: unknown[]) => calls.push(args) };
      scrollPageToTop();
      assert.deepStrictEqual(calls, [
        [{ top: 0, left: 0, behavior: 'instant' }],
      ]);
    } finally {
      if (saved === undefined) delete g.window;
      else g.window = saved;
    }
  });
});

describe('final steps as tabs: the two parts of the diploma view', () => {
  const pass = (score: number) => ({
    questionIds: [],
    answers: {},
    startedAt: 1,
    finishedAt: 2,
    correct: 0,
    total: 40,
    score,
    passed: score >= 80,
  });

  it('never lets the exam tab draw the certificate, nor the diploma tab the exam', () => {
    assert.deepStrictEqual(PART_STAGES.exam, [
      'intro',
      'exam',
      'result',
      'practice',
    ]);
    assert.deepStrictEqual(PART_STAGES.certificate, [
      'locked',
      'name',
      'certificate',
    ]);
    for (const stage of PART_STAGES.exam) {
      assert.ok(!PART_STAGES.certificate.includes(stage), stage);
    }
    assert.deepStrictEqual(PART_STAGES.all, [
      'intro',
      'exam',
      'result',
      'certificate',
    ]);
    // a part never moves to another part's stage; start and submit need the exam
    const certificatePart = {
      part: 'certificate' as const,
      stage: 'locked' as const,
      state: {
        attempt: { questionIds: ['q'], startedAt: 0, answers: {} },
        results: [],
        name: '',
      },
      shown: null,
      mode: 'final' as const,
      moves: 0,
    };
    for (const stage of PART_STAGES.exam) {
      assert.strictEqual(
        diplomaReducer(certificatePart, { type: 'go', stage }),
        certificatePart,
        stage,
      );
    }
    assert.strictEqual(
      diplomaReducer(certificatePart, {
        type: 'start',
        attempt: { questionIds: ['q'], startedAt: 0, answers: {} },
      }),
      certificatePart,
    );
    assert.strictEqual(
      diplomaReducer(certificatePart, { type: 'submit', now: 1 }),
      certificatePart,
    );
  });

  it('opens each part where the reader stands', () => {
    const empty = { attempt: null, results: [], name: '' };
    const attempt = { questionIds: [], answers: {}, startedAt: 1 };
    assert.strictEqual(openingStage('exam', empty), 'intro');
    assert.strictEqual(openingStage('exam', { ...empty, attempt }), 'exam');
    assert.strictEqual(
      openingStage('exam', { ...empty, results: [pass(95)] }),
      'result',
    );
    assert.strictEqual(
      openingStage('all', { ...empty, results: [pass(50)] }),
      'result',
    );
    // the diploma tab: locked before a pass (failed attempts included), the name, then the certificate
    assert.strictEqual(openingStage('certificate', empty), 'locked');
    assert.strictEqual(
      openingStage('certificate', { ...empty, results: [pass(50), pass(75)] }),
      'locked',
    );
    assert.strictEqual(
      openingStage('certificate', { ...empty, attempt }),
      'locked',
    );
    assert.strictEqual(
      openingStage('certificate', { ...empty, results: [pass(50), pass(85)] }),
      'name',
    );
    assert.strictEqual(
      openingStage('certificate', {
        ...empty,
        results: [pass(85)],
        name: 'Ada',
      }),
      'certificate',
    );
  });
});
