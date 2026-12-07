/// <reference types="mocha" />

import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { brandDiplomaTabs, brandTabOrder } from '../course-tabs.ts';
import { ALL_ON, PLANB } from '../features.fixture.ts';
import { translateIn } from '../locales.fixture.ts';
import { certificateDocument, certificateHtml } from './certificate.ts';
import {
  conclusionOutcome,
  diplomaRoute,
  localExamResults,
  readConclusionOutcome,
} from './conclusion.ts';
import {
  certifiedResult,
  type DiplomaQuestion,
  EXAM_QUESTION_COUNT,
  emptyState,
  examAnswers,
  finishAttempt,
  gradeExam,
  type KeyValueStorage,
  loadState,
  pickExamQuestions,
  STORAGE_PREFIX,
  saveState,
  secondsLeft,
  startAttempt,
  usableQuestions,
} from './diploma.ts';
import { certificateText, diplomaText } from './text.ts';

const q = (id: string, difficulty: string): DiplomaQuestion => ({
  id,
  difficulty,
  question: `Question ${id}?`,
  answer: `right ${id}`,
  wrongAnswers: [`wrong a ${id}`, `wrong b ${id}`, `wrong c ${id}`],
  explanation: null,
});
const pool = (hard: number, intermediate: number, easy: number) => [
  ...Array.from({ length: hard }, (_, i) => q(`h${i}`, 'hard')),
  ...Array.from({ length: intermediate }, (_, i) => q(`i${i}`, 'intermediate')),
  ...Array.from({ length: easy }, (_, i) => q(`e${i}`, 'easy')),
];
const count = (picked: DiplomaQuestion[], difficulty: string) =>
  picked.filter((x) => x.difficulty === difficulty).length;
const ids = (n: number) => Array.from({ length: n }, (_, i) => `q${i}`);
const answered = (questionIds: string[], right: number) =>
  Object.fromEntries(questionIds.map((id, i) => [id, i < right ? 0 : 2]));

describe('diploma in the browser: questions', () => {
  it('picks 40 questions as the server does: 20 hard, 15 intermediate, 5 easy', () => {
    const picked = pickExamQuestions(pool(30, 30, 30));
    assert.strictEqual(picked.length, EXAM_QUESTION_COUNT);
    assert.deepStrictEqual(
      [
        count(picked, 'hard'),
        count(picked, 'intermediate'),
        count(picked, 'easy'),
      ],
      [20, 15, 5],
    );
    assert.strictEqual(new Set(picked.map((x) => x.id)).size, 40);
  });

  it('makes up a missing level with the easier ones', () => {
    const picked = pickExamQuestions(pool(5, 40, 40));
    // intermediate: 15 + (20 - 5) = 30, easy: 5 + max(0, 15 + (15 - 30)) = 5
    assert.deepStrictEqual(
      [
        count(picked, 'hard'),
        count(picked, 'intermediate'),
        count(picked, 'easy'),
      ],
      [5, 30, 5],
    );
    const fewer = pickExamQuestions(pool(2, 3, 50));
    // intermediate: all 3 of 33 allowed, easy: 5 + (18 + 12) = 35
    assert.strictEqual(fewer.length, 40);
    assert.deepStrictEqual(
      [count(fewer, 'hard'), count(fewer, 'intermediate')],
      [2, 3],
    );
  });

  it('takes every question of a small course', () => {
    assert.strictEqual(pickExamQuestions(pool(3, 4, 5)).length, 12);
    assert.deepStrictEqual(pickExamQuestions([]), []);
  });

  it('drops questions without a right or a wrong answer', () => {
    const broken = [
      { ...q('x', 'easy'), answer: '' },
      { ...q('y', 'easy'), wrongAnswers: [] },
      q('z', 'easy'),
    ];
    assert.deepStrictEqual(
      usableQuestions(broken).map((x) => x.id),
      ['z'],
    );
  });

  it('shows the answers in alphabetical order, the right one as order 0', () => {
    const question: DiplomaQuestion = {
      ...q('a', 'easy'),
      answer: 'En 2017.',
      wrongAnswers: ['En 2008.', 'En 2019.', 'En 2010.'],
    };
    const answers = examAnswers(question);
    assert.deepStrictEqual(
      answers.map((a) => a.text),
      ['En 2008.', 'En 2010.', 'En 2017.', 'En 2019.'],
    );
    assert.strictEqual(answers.find((a) => a.order === 0)?.text, 'En 2017.');
  });
});

describe('diploma in the browser: grading', () => {
  it('passes at 80 % of right answers, as the server does', () => {
    const forty = ids(40);
    assert.deepStrictEqual(gradeExam(forty, answered(forty, 32)), {
      correct: 32,
      total: 40,
      score: 80,
      passed: true,
    });
    assert.deepStrictEqual(gradeExam(forty, answered(forty, 31)), {
      correct: 31,
      total: 40,
      score: 78,
      passed: false,
    });
    assert.strictEqual(gradeExam(forty, answered(forty, 40)).score, 100);
  });

  it('counts an unanswered question as wrong', () => {
    const ten = ids(10);
    const grade = gradeExam(ten, {
      q0: 0,
      q1: 0,
      q2: 0,
      q3: 0,
      q4: 0,
      q5: 0,
      q6: 0,
      q7: 0,
    });
    assert.strictEqual(grade.correct, 8);
    assert.strictEqual(grade.passed, true);
    assert.strictEqual(gradeExam(ten, {}).passed, false);
  });

  it('never passes an exam without questions', () => {
    assert.deepStrictEqual(gradeExam([], {}), {
      correct: 0,
      total: 0,
      score: 0,
      passed: false,
    });
  });

  it('times an attempt at 60 s per question and grades it when finished', () => {
    const attempt = startAttempt(pool(20, 15, 5), 1_000);
    assert.strictEqual(attempt.questionIds.length, 40);
    assert.strictEqual(secondsLeft(attempt, 1_000), 40 * 60);
    assert.strictEqual(secondsLeft(attempt, 1_000 + 40 * 60_000 + 5), 0);
    const result = finishAttempt(
      { ...attempt, answers: answered(attempt.questionIds, 35) },
      9_000,
    );
    assert.strictEqual(result.passed, true);
    assert.strictEqual(result.finishedAt, 9_000);
  });

  it('certifies the best passed result, and none when all failed', () => {
    const forty = ids(40);
    const at = (right: number, finishedAt: number) =>
      finishAttempt(
        { questionIds: forty, startedAt: 0, answers: answered(forty, right) },
        finishedAt,
      );
    const state = {
      ...emptyState(),
      results: [at(10, 1), at(33, 2), at(38, 3), at(20, 4)],
    };
    assert.strictEqual(certifiedResult(state)?.finishedAt, 3);
    assert.strictEqual(
      certifiedResult({ ...state, results: [at(10, 1)] }),
      null,
    );
  });
});

describe('diploma in the browser: storage', () => {
  const memory = (): KeyValueStorage & { data: Map<string, string> } => {
    const data = new Map<string, string>();
    return {
      data,
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => {
        data.set(key, value);
      },
    };
  };

  it('keeps progress and results per course', () => {
    const storage = memory();
    const forty = ids(40);
    const state = {
      attempt: { questionIds: forty, startedAt: 5, answers: { q1: 2 } },
      results: [
        finishAttempt(
          { questionIds: forty, startedAt: 0, answers: answered(forty, 36) },
          4,
        ),
      ],
      name: 'Ada',
    };
    assert.strictEqual(saveState('course-a', state, storage), true);
    assert.ok(storage.data.has(`${STORAGE_PREFIX}course-a`));
    assert.deepStrictEqual(loadState('course-a', storage), state);
    assert.deepStrictEqual(loadState('course-b', storage), emptyState());
  });

  it('works without storage: missing, throwing or holding garbage', () => {
    const throwing: KeyValueStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    assert.deepStrictEqual(loadState('c', null), emptyState());
    assert.strictEqual(saveState('c', emptyState(), null), false);
    assert.deepStrictEqual(loadState('c', throwing), emptyState());
    assert.strictEqual(saveState('c', emptyState(), throwing), false);

    const storage = memory();
    storage.setItem(`${STORAGE_PREFIX}c`, '{not json');
    assert.deepStrictEqual(loadState('c', storage), emptyState());
    storage.setItem(
      `${STORAGE_PREFIX}c`,
      JSON.stringify({
        attempt: { questionIds: 'x' },
        results: [{ score: 100 }],
        name: 3,
      }),
    );
    assert.deepStrictEqual(loadState('c', storage), emptyState());
  });

  it('recomputes grades from the answers instead of trusting stored ones', () => {
    const storage = memory();
    const forty = ids(40);
    storage.setItem(
      `${STORAGE_PREFIX}c`,
      JSON.stringify({
        attempt: null,
        name: '',
        results: [
          {
            questionIds: forty,
            startedAt: 0,
            finishedAt: 1,
            answers: {},
            score: 100,
            passed: true,
          },
        ],
      }),
    );
    const [result] = loadState('c', storage).results;
    assert.strictEqual(result.passed, false);
    assert.strictEqual(result.score, 0);
  });
});

describe('diploma in the browser: words and certificate', () => {
  it('speaks French for French and English otherwise', () => {
    assert.strictEqual(
      diplomaText(translateIn('fr')).start,
      'Commencer l’examen',
    );
    assert.strictEqual(diplomaText(translateIn('de')).start, 'Start the exam');
    assert.strictEqual(diplomaText(translateIn('xx')).start, 'Start the exam');
    assert.strictEqual(
      certificateText(translateIn('fr'), 'fr').unverified,
      'Attestation générée dans le navigateur — non vérifiée',
    );
    assert.strictEqual(
      certificateText(translateIn('es'), 'es').unverified,
      'Certificate generated in the browser — not verified',
    );
  });

  const data = {
    name: 'Ada <Lovelace>',
    courseTitle: 'Le Bitcoin de A à Z',
    courseCode: 'btc101',
    lang: 'fr',
    text: certificateText(translateIn('fr'), 'fr'),
    date: Date.UTC(2026, 11, 2, 12),
    score: 92,
    brand: {
      siteName: 'Example Academy',
      logo: 'logo.svg',
      cover: {
        background: '#0d0d12',
        halo: '#ff5c00',
        accent: '#ff5c00',
        text: '#fff',
        mark: 'mark.svg',
      },
    },
  };

  it('shows the name, the course, its code, the date, the score and the unverified line', () => {
    const html = certificateHtml(data);
    for (const part of [
      'Ada &lt;Lovelace&gt;',
      'Le Bitcoin de A à Z',
      'BTC 101',
      '2 décembre 2026',
      '92\u202f%',
      'Example Academy',
      'Attestation générée dans le navigateur — non vérifiée',
    ]) {
      assert.ok(html.includes(part), part);
    }
    assert.ok(!html.includes('<Lovelace>'));
  });

  it('prints on one A4 landscape sheet without margin', () => {
    const doc = certificateDocument(data);
    assert.match(doc, /@page \{ size: A4 landscape; margin: 0; \}/);
    assert.strictEqual(doc.match(/class="cert"/g)?.length, 1);
  });
});

describe('diploma in the browser: course conclusion', () => {
  const forty = ids(40);
  const result = (right: number, startedAt: number) =>
    finishAttempt(
      { questionIds: forty, startedAt, answers: answered(forty, right) },
      startedAt + 1,
    );
  const stored = (...results: ReturnType<typeof result>[]): KeyValueStorage => {
    const raw = JSON.stringify({ attempt: null, name: '', results });
    return { getItem: () => raw, setItem: () => {} };
  };
  const chapters = (...flags: object[]) => ({
    parts: [{ chapters: [{}, ...flags] }],
  });

  it('leads to the diploma tab the course row keeps', () => {
    assert.strictEqual(
      diplomaRoute(chapters({ isCourseExam: true })),
      'retake-exam',
    );
    assert.strictEqual(
      diplomaRoute(
        chapters({ isCourseExam: true }, { isSingleTrialExam: true }),
      ),
      'retake-exam',
    );
    assert.strictEqual(
      diplomaRoute(chapters({ isSingleTrialExam: true })),
      'single-trial-exam',
    );
    assert.strictEqual(
      diplomaRoute({ ...chapters(), hasAssignment: true }),
      'single-trial-exam',
    );
    assert.strictEqual(
      diplomaRoute({ parts: [{ chapters: [null, undefined, {}] }] }),
      null,
    );
  });

  it('reads "passed, score X %", a failed best score, or "not taken yet"', () => {
    assert.deepStrictEqual(readConclusionOutcome('c', stored()), {
      status: 'notTaken',
    });
    assert.deepStrictEqual(
      readConclusionOutcome('c', stored(result(20, 1), result(30, 2))),
      {
        status: 'failed',
        score: 75,
        startedAt: 2,
      },
    );
    // the certified result: the best passed one, even after a later fail
    assert.deepStrictEqual(
      readConclusionOutcome(
        'c',
        stored(result(33, 1), result(38, 2), result(10, 3)),
      ),
      { status: 'passed', score: 95, startedAt: 2 },
    );
    assert.deepStrictEqual(conclusionOutcome(emptyState()), {
      status: 'notTaken',
    });
  });

  it('reads "not taken yet" when storage is missing, throwing or broken', () => {
    const throwing: KeyValueStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {},
    };
    const garbage: KeyValueStorage = {
      getItem: () => '{not json',
      setItem: () => {},
    };
    for (const storage of [null, throwing, garbage]) {
      assert.deepStrictEqual(readConclusionOutcome('c', storage), {
        status: 'notTaken',
      });
    }
  });

  it('gives the conclusion steps the fields they read, nothing when not taken', () => {
    assert.strictEqual(localExamResults({ status: 'notTaken' }), undefined);
    assert.deepStrictEqual(
      localExamResults({ status: 'passed', score: 90, startedAt: 7 }),
      {
        succeeded: true,
        score: 90,
        startedAt: new Date(7),
      },
    );
    assert.strictEqual(
      localExamResults({ status: 'failed', score: 50, startedAt: 7 })
        ?.succeeded,
      false,
    );
  });

  it('describes the browser exam in the interface language, never timestamping', () => {
    const fr = diplomaText(translateIn('fr'));
    const en = diplomaText(translateIn('de'));
    assert.match(
      fr.conclusionAbout(40, 80),
      /40 questions, 80 % .*quand vous voulez.*n’est pas vérifiée/,
    );
    assert.match(
      en.conclusionAbout(40, 80),
      /40 questions, 80% .*whenever you like.*not verified/,
    );
    assert.strictEqual(
      fr.conclusionPassed(fr.percent(92)),
      'Examen réussi, score 92 %.',
    );
    assert.strictEqual(
      en.conclusionPassed(en.percent(92)),
      'Exam passed, score 92%.',
    );
    assert.strictEqual(fr.conclusionNotTaken, 'Examen pas encore passé.');
    assert.strictEqual(en.conclusionNotTaken, 'Exam not taken yet.');
    for (const text of [fr, en]) {
      const words = [
        text.conclusionHeadline,
        text.conclusionAbout(40, 80),
        text.conclusionPassed('1'),
        text.conclusionFailed('1'),
        text.conclusionNotTaken,
        text.conclusionTake,
      ].join(' ');
      assert.doesNotMatch(words, /horodat|timestamp|24\s*h/i);
    }
  });
});

describe('diploma in the browser: feature and tabs', () => {
  const BROWSER = { diploma: 'browser', finalSteps: 'chapters' } as const;
  const tabs = [
    { id: 'courseChapter', href: '/c/ch', onlyForLoggedIn: false },
    { id: 'overview', href: '/c/overview', onlyForLoggedIn: false },
    { id: 'retakeExam', href: '/c/retake-exam', onlyForLoggedIn: true },
    {
      id: 'singleTrialExam',
      href: '/c/single-trial-exam',
      onlyForLoggedIn: true,
    },
    { id: 'credits', href: '/c/credits' },
    { id: 'book', href: '/c/book' },
  ];

  it('is off by default (Plan ₿ Academy: the account diploma)', () => {
    assert.strictEqual(PLANB.diploma, 'account');
  });

  it('opens one diploma tab to everyone in browser mode', () => {
    const out = brandDiplomaTabs(tabs, BROWSER);
    assert.deepStrictEqual(
      out.map((t) => t.id),
      ['courseChapter', 'overview', 'retakeExam', 'credits', 'book'],
    );
    assert.strictEqual(
      out.find((t) => t.id === 'retakeExam')?.onlyForLoggedIn,
      false,
    );
    const singleOnly = brandDiplomaTabs(
      tabs.filter((t) => t.id !== 'retakeExam'),
      BROWSER,
    );
    assert.strictEqual(
      singleOnly.find((t) => t.id === 'singleTrialExam')?.onlyForLoggedIn,
      false,
    );
  });

  it('leaves Plan ₿ Academy’s tabs alone in account mode', () => {
    assert.deepStrictEqual(brandDiplomaTabs(tabs, PLANB), tabs);
  });

  it('keeps the credits last in the whole row', () => {
    const row = brandTabOrder(brandDiplomaTabs(tabs, BROWSER), '/c', ALL_ON);
    assert.deepStrictEqual(
      row.map((t) => t.id),
      ['overview', 'courseChapter', 'retakeExam', 'book', 'credits'],
    );
  });
});

describe('diploma in the browser: guard', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const src = path.resolve(here, '../..');
  const course = path.join(src, 'routes/$lang/_course/courses/$courseSlug');
  const read = (file: string) => readFileSync(file, 'utf8');
  const featureFiles = readdirSync(here)
    .filter((name) => /\.(tsx?)$/.test(name) && !name.endsWith('.test.ts'))
    .map((name) => path.join(here, name));

  it('no diploma file gates on login or calls an authed procedure', () => {
    const stray = featureFiles.flatMap((file) => {
      const code = read(file);
      return [
        /trpc\.user\./,
        /useMutation|mutationOptions|mutateAsync/,
        /onlyForLoggedIn\s*:\s*true/,
        /\bredirect\(/,
        /AuthModal|isLoggedIn|AppContext|useSession|session\?\./,
        /fetch\(|XMLHttpRequest|sendBeacon/,
      ]
        .filter((re) => re.test(code))
        .map((re) => `${path.basename(file)}: ${re}`);
    });
    assert.deepStrictEqual(stray, []);
  });

  it('reads the questions through the public query only', () => {
    const page = read(path.join(here, 'diploma-page.tsx'));
    assert.deepStrictEqual(page.match(/trpc\.\w+\.[\w.]+/g), [
      'trpc.content.getCourseQuizQuestions.queryOptions',
    ]);
    const api = read(
      path.resolve(src, '../../api/src/routers/content/courses.ts'),
    );
    const procedure = api
      .split('const getCourseQuizQuestionsProcedure = ')[1]
      ?.split(';')[0];
    assert.ok(procedure?.startsWith('publicProcedure'), 'public');
    assert.ok(procedure.includes('.query('), 'a query');
    assert.ok(!procedure.includes('.mutation('), 'not a mutation');
    assert.match(
      api,
      /getCourseQuizQuestions: getCourseQuizQuestionsProcedure/,
    );
  });

  it('the course conclusion reads no server exam result in browser mode', () => {
    const dir = path.join(course, '-components/course-conclusion');
    const finish = read(path.join(dir, 'conclusion-finish.tsx'));
    // the browser block comes first, Plan ₿'s blocks (server results, timestamping) only in account mode
    assert.match(
      finish,
      /\{academy\.features\.diploma === 'browser' \? \(\s*<ConclusionDiploma course=\{course\} \/>\s*\) : hasSingleTrialExamOrAssignment \?/,
    );
    assert.strictEqual(
      finish.match(/<DiplomaSelfPaced |<DiplomaTeacherLed /g)?.length,
      2,
    );
    assert.doesNotMatch(finish, /trpc\.user\./);

    const conclusion = read(path.join(dir, 'course-conclusion.tsx'));
    // the server's exam results are never fetched in browser mode…
    const examQuery = conclusion
      .split('trpc.user.courses.getLatestExamResults.queryOptions(')[1]
      ?.split('),\n  );')[0];
    assert.match(examQuery ?? '', /enabled:[^}]*&& !diplomaInBrowser/);
    // …and never read: the result comes from this browser
    assert.match(
      conclusion,
      /const previousExamResults = diplomaInBrowser\s*\? \(browserExamResults as [\w ]+\| undefined\)\s*: serverExamResults;/,
    );
    assert.match(
      conclusion,
      /localExamResults\(readConclusionOutcome\(chapter\.courseId\)\)/,
    );
    // the 24 h wait does not apply
    assert.match(
      conclusion,
      /const isExamButtonDisabled =\s*!diplomaInBrowser &&/,
    );
    assert.match(
      conclusion,
      /!diplomaInBrowser && \/\/ no 24 h wait\s*t\('courses\.exam\.dontWorryRetake'\)/,
    );
    // the browser block itself calls no procedure at all
    assert.doesNotMatch(
      read(path.join(here, 'conclusion-diploma.tsx')),
      /trpc/,
    );
  });

  it('every diploma and exam route renders the browser diploma in browser mode', () => {
    // (or sends to the exam tab, which is the browser diploma, when the final steps are tabs)
    for (const name of ['retake-exam.tsx', 'single-trial-exam.tsx']) {
      assert.match(
        read(path.join(course, '_$courseSlug', name)),
        /component:\s*academy\.features\.finalSteps === 'tabs'\s*\? DiplomaTabRedirect\s*: academy\.features\.diploma === 'browser'\s*\? DiplomaPage\s*: \w+,/,
        name,
      );
    }
    const chapter = read(path.join(course, '_$courseSlug/$chapterSlug.tsx'));
    for (const workflow of ['CourseExamWorkflow', 'SingleTrialExamWorkflow']) {
      assert.match(
        chapter,
        new RegExp(
          `academy\\.features\\.diploma === 'browser' \\? \\(\\s*<DiplomaPanel />\\s*\\) : \\(\\s*<${workflow} `,
        ),
        workflow,
      );
    }
    // the diploma tabs go through brandDiplomaTabs, which opens them
    assert.match(
      read(path.join(course, '-utils/get-tabs.tsx')),
      /return brandTabOrder\(\s*brandDiplomaTabs\(tabs\),/,
    );
  });
});
