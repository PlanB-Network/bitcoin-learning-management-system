/// <reference types="mocha" />

import assert from 'node:assert';

import { translateIn } from '../locales.fixture.ts';
import {
  type Attempt,
  type DiplomaQuestion,
  type DiplomaState,
  type ExamResult,
  emptyState,
  finishAttempt,
} from './diploma.ts';
import {
  answeredCount,
  attemptQuestions,
  bestResult,
  canSetMode,
  certificateDataOf,
  type DiplomaModel,
  type DiplomaPart,
  diplomaReducer,
  examRules,
  filterTags,
  formatTime,
  openDiploma,
  PART_STAGES,
  practiceCounters,
  practiceView,
  reviewRows,
  settleStage,
} from './flow.ts';
import { emptyPractice } from './practice.ts';
import { filterOptions, noFilter } from './practice-filter.ts';
import { certificateText, diplomaText } from './text.ts';

const q = (
  id: string,
  extra: Partial<DiplomaQuestion> = {},
): DiplomaQuestion => ({
  id,
  difficulty: 'easy',
  question: `Question ${id}?`,
  answer: `right ${id}`,
  wrongAnswers: [`wrong a ${id}`, `wrong b ${id}`],
  explanation: null,
  ...extra,
});
const attempt = (ids: string[], startedAt = 0): Attempt => ({
  questionIds: ids,
  startedAt,
  answers: {},
});
const result = (score: number, finishedAt = 2): ExamResult => ({
  questionIds: [],
  answers: {},
  startedAt: 1,
  finishedAt,
  correct: 0,
  total: 10,
  score,
  passed: score >= 80,
});
const model = (
  part: DiplomaPart,
  state: Partial<DiplomaState> = {},
  extra: Partial<DiplomaModel> = {},
): DiplomaModel => ({
  part,
  stage: part === 'certificate' ? 'locked' : 'intro',
  state: { ...emptyState(), ...state },
  shown: null,
  mode: 'final',
  moves: 0,
  ...extra,
});
const fr = diplomaText(translateIn('fr'));

describe('diploma flow: moves between stages', () => {
  it('never moves a part to another part’s stage', () => {
    for (const part of ['all', 'exam', 'certificate'] as const) {
      for (const stage of [
        'intro',
        'exam',
        'result',
        'practice',
        'name',
        'certificate',
        'locked',
      ] as const) {
        const start = model(part);
        const next = diplomaReducer(start, { type: 'go', stage });
        if (PART_STAGES[part].includes(stage))
          assert.strictEqual(next.moves, 1, `${part} ${stage}`);
        else assert.strictEqual(next, start, `${part} ${stage}`);
      }
    }
  });

  it('starts an exam in the exam and all parts only, with questions', () => {
    const start = { type: 'start', attempt: attempt(['a', 'b']) } as const;
    const exam = diplomaReducer(model('exam'), start);
    assert.strictEqual(exam.stage, 'exam');
    assert.deepStrictEqual(exam.state.attempt?.questionIds, ['a', 'b']);
    assert.strictEqual(exam.moves, 1);
    assert.strictEqual(diplomaReducer(model('all'), start).stage, 'exam');
    const refused = diplomaReducer(model('certificate'), start);
    assert.strictEqual(refused.state.attempt, null);
    assert.strictEqual(refused.stage, 'locked');
    const empty = diplomaReducer(model('exam'), {
      type: 'start',
      attempt: attempt([]),
    });
    assert.strictEqual(empty.state.attempt, null);
    assert.strictEqual(empty.stage, 'intro');
  });

  it('picks an answer, changes it, takes it back; ignores another question', () => {
    let m = diplomaReducer(model('exam'), {
      type: 'start',
      attempt: attempt(['a', 'b']),
    });
    m = diplomaReducer(m, { type: 'answer', questionId: 'a', order: 2 });
    assert.deepStrictEqual(m.state.attempt?.answers, { a: 2 });
    m = diplomaReducer(m, { type: 'answer', questionId: 'a', order: 0 });
    assert.deepStrictEqual(m.state.attempt?.answers, { a: 0 });
    m = diplomaReducer(m, { type: 'answer', questionId: 'a', order: 0 });
    assert.deepStrictEqual(m.state.attempt?.answers, {});
    const same = diplomaReducer(m, {
      type: 'answer',
      questionId: 'zz',
      order: 0,
    });
    assert.strictEqual(same, m);
    assert.strictEqual(m.moves, 1); // answering stays where it is
  });

  it('submits: grades, keeps the result, shows it; nothing without an attempt', () => {
    let m = diplomaReducer(model('exam'), {
      type: 'start',
      attempt: attempt(['a', 'b'], 100),
    });
    m = diplomaReducer(m, { type: 'answer', questionId: 'a', order: 0 });
    m = diplomaReducer(m, { type: 'submit', now: 500 });
    assert.strictEqual(m.stage, 'result');
    assert.strictEqual(m.state.attempt, null);
    assert.strictEqual(m.state.results.length, 1);
    assert.strictEqual(m.shown?.score, 50);
    assert.strictEqual(m.shown?.finishedAt, 500);
    assert.strictEqual(diplomaReducer(m, { type: 'submit', now: 600 }), m);
  });

  it('names the certificate and moves as each part does', () => {
    const passed = { results: [result(90)] };
    const cert = diplomaReducer(
      model('certificate', passed, { stage: 'name' }),
      {
        type: 'name',
        name: '  Ada  ',
      },
    );
    assert.strictEqual(cert.state.name, 'Ada');
    assert.strictEqual(cert.stage, 'certificate');
    const blank = diplomaReducer(
      model('certificate', passed, { stage: 'name' }),
      {
        type: 'name',
        name: '   ',
      },
    );
    assert.strictEqual(blank.stage, 'name');
    const all = diplomaReducer(model('all', passed, { stage: 'result' }), {
      type: 'name',
      name: '',
    });
    assert.strictEqual(all.stage, 'result');
    const long = diplomaReducer(model('all', passed), {
      type: 'name',
      name: 'x'.repeat(100),
    });
    assert.strictEqual(long.state.name.length, 80);
  });

  it('switches between the exam and the practice in the exam part, never during an attempt', () => {
    const practice = diplomaReducer(model('exam'), {
      type: 'mode',
      mode: 'practice',
    });
    assert.strictEqual(practice.stage, 'practice');
    assert.strictEqual(practice.mode, 'practice');
    const back = diplomaReducer(
      { ...practice, state: { ...practice.state, results: [result(50)] } },
      { type: 'mode', mode: 'final' },
    );
    assert.strictEqual(back.stage, 'result');
    const busy = model('exam', { attempt: attempt(['a']) }, { stage: 'exam' });
    assert.strictEqual(canSetMode(busy), false);
    assert.strictEqual(
      diplomaReducer(busy, { type: 'mode', mode: 'practice' }),
      busy,
    );
    assert.strictEqual(canSetMode(model('all')), false);
  });

  it('falls back from a stage missing what it shows', () => {
    const empty = emptyState();
    assert.strictEqual(settleStage('exam', 'exam', empty, null), 'intro');
    assert.strictEqual(settleStage('exam', 'result', empty, null), 'intro');
    assert.strictEqual(
      settleStage(
        'all',
        'certificate',
        { ...empty, results: [result(50)] },
        null,
      ),
      'result',
    );
    assert.strictEqual(settleStage('all', 'certificate', empty, null), 'intro');
    assert.strictEqual(
      settleStage(
        'certificate',
        'certificate',
        { ...empty, results: [result(90)] },
        null,
      ),
      'name',
    );
    assert.strictEqual(
      settleStage('certificate', 'name', empty, null),
      'locked',
    );
  });
});

describe('diploma flow: opening', () => {
  const open = (
    part: DiplomaPart,
    state: Partial<DiplomaState>,
    extra: {
      resumable?: boolean;
      now?: number;
      storedMode?: 'final' | 'practice';
    } = {},
  ) =>
    openDiploma({
      part,
      state: { ...emptyState(), ...state },
      resumable: extra.resumable ?? true,
      now: extra.now ?? 1000,
      storedMode: extra.storedMode ?? 'final',
    });

  it('resumes an attempt under way, drops one whose questions left', () => {
    const running = attempt(['a'], 900);
    assert.strictEqual(open('exam', { attempt: running }).stage, 'exam');
    const dropped = open('exam', { attempt: running }, { resumable: false });
    assert.strictEqual(dropped.state.attempt, null);
    assert.strictEqual(dropped.stage, 'intro');
  });

  it('grades an attempt whose time ran out and shows its result, without a move', () => {
    const late = open(
      'exam',
      { attempt: { ...attempt(['a'], 0), answers: { a: 0 } } },
      { now: 61_000 },
    );
    assert.strictEqual(late.stage, 'result');
    assert.strictEqual(late.state.attempt, null);
    assert.strictEqual(late.shown?.score, 100);
    assert.strictEqual(late.moves, 0);
  });

  it('reopens the practice when the exam tab was left there', () => {
    assert.strictEqual(
      open('exam', {}, { storedMode: 'practice' }).stage,
      'practice',
    );
    assert.strictEqual(
      open('all', {}, { storedMode: 'practice' }).stage,
      'intro',
    );
    // an attempt under way wins over the remembered practice
    const busy = open(
      'exam',
      { attempt: attempt(['a'], 900) },
      { storedMode: 'practice' },
    );
    assert.strictEqual(busy.stage, 'exam');
    assert.strictEqual(busy.mode, 'final');
  });

  it('opens the certificate part on the lock, the name, or the certificate', () => {
    assert.strictEqual(open('certificate', {}).stage, 'locked');
    assert.strictEqual(
      open('certificate', { results: [result(85)] }).stage,
      'name',
    );
    assert.strictEqual(
      open('certificate', { results: [result(85)], name: 'Ada' }).stage,
      'certificate',
    );
  });
});

describe('diploma flow: what the stages show', () => {
  it('states the rules: 40 questions at most, a minute each, 80 %', () => {
    assert.deepStrictEqual(examRules(236), {
      questions: 40,
      minutes: 40,
      pass: 80,
    });
    assert.deepStrictEqual(examRules(7), {
      questions: 7,
      minutes: 7,
      pass: 80,
    });
    assert.deepStrictEqual(examRules(0), {
      questions: 40,
      minutes: 40,
      pass: 80,
    });
    assert.strictEqual(formatTime(2400), '40:00');
    assert.strictEqual(formatTime(65), '1:05');
  });

  it('counts answers, finds an attempt’s questions, the best score', () => {
    const byId = new Map([q('a'), q('b')].map((x) => [x.id, x]));
    const a = { ...attempt(['a', 'b']), answers: { a: 1 } };
    assert.strictEqual(answeredCount(a), 1);
    assert.deepStrictEqual(
      attemptQuestions(a, byId)?.map((x) => x.id),
      ['a', 'b'],
    );
    assert.strictEqual(attemptQuestions(attempt(['a', 'gone']), byId), null);
    assert.strictEqual(
      bestResult([result(50), result(75), result(60)])?.score,
      75,
    );
    assert.strictEqual(bestResult([]), null);
  });

  it('reviews each answer: given, right, explanation', () => {
    const qs = [q('a', { explanation: '  Because.  ' }), q('b')];
    const byId = new Map(qs.map((x) => [x.id, x]));
    const done = finishAttempt(
      { ...attempt(['a', 'b', 'gone']), answers: { a: 0, b: 1 } },
      5,
    );
    const rows = reviewRows(done, byId);
    assert.deepStrictEqual(
      rows.map((r) => [r.number, r.ok, r.chosen, r.right, r.explanation]),
      [
        [1, true, 'right a', 'right a', 'Because.'],
        [2, false, 'wrong a b', 'right b', null],
      ],
    );
    const blank = reviewRows(finishAttempt(attempt(['b']), 5), byId);
    assert.strictEqual(blank[0].chosen, null);
  });

  it('shows the practice’s question, the answer given, its counters', () => {
    const byId = new Map([q('a'), q('b')].map((x) => [x.id, x]));
    const practice = { ...emptyPractice(), queue: ['a', 'b'] };
    const before = practiceView(practice, byId);
    assert.strictEqual(before?.question.id, 'a');
    assert.strictEqual(before?.given, null);
    assert.deepStrictEqual(
      before?.answers.map((x) => x.order),
      [0, 1, 2],
    );
    const after = practiceView(
      { ...practice, last: { id: 'a', order: 2 } },
      byId,
    );
    assert.strictEqual(after?.given, 2);
    assert.strictEqual(after?.right, 'right a');
    assert.strictEqual(practiceView(emptyPractice(), byId), null);
    const counters = practiceCounters(
      { ...practice, answered: 2, correct: 1, seen: ['a', 'zz'] },
      ['a', 'b'],
      fr,
    );
    assert.deepStrictEqual(counters, {
      started: true,
      answered: '2 répondues',
      percent: `${fr.percent(50)} de bonnes réponses`,
      seen: '1 / 2 questions',
    });
    assert.strictEqual(
      practiceCounters(emptyPractice(), ['a', 'b'], fr).started,
      false,
    );
  });

  it('sums up the filter in force as tags', () => {
    const pool = [
      q('a', { difficulty: 'easy', chapterId: 'c1' }),
      q('b', { difficulty: 'hard', chapterId: 'c2' }),
      q('c', { difficulty: 'hard', chapterId: 'c3' }),
    ];
    const plan = [
      { title: 'One', chapters: [{ chapterId: 'c1', title: 'C1' }] },
      {
        title: 'Two',
        chapters: [
          { chapterId: 'c2', title: 'C2' },
          { chapterId: 'c3', title: 'C3' },
        ],
      },
    ];
    const offered = filterOptions(pool, plan);
    assert.deepStrictEqual(filterTags(noFilter(), offered, fr), []);
    assert.deepStrictEqual(
      filterTags(
        { difficulties: ['hard'], chapters: ['c1', 'c3'] },
        offered,
        fr,
      ),
      ['Difficile', 'Partie 1', 'Chapitre 2.2'],
    );
  });

  it('makes the certificate of the best pass once a name is set', () => {
    const words = certificateText(translateIn('fr'), 'fr');
    const brand = {
      siteName: 'Site',
      logo: 'logo.svg',
      cover: {
        background: '#000',
        halo: '#111',
        accent: '#222',
        text: '#fff',
        mark: 'm.svg',
      },
    };
    const course = { title: 'Le cours', code: 'btc101', lang: 'fr' };
    const state = {
      ...emptyState(),
      results: [result(85, 10), result(95, 20)],
    };
    assert.strictEqual(certificateDataOf(state, course, words, brand), null);
    const data = certificateDataOf(
      { ...state, name: ' Ada ' },
      course,
      words,
      brand,
    );
    assert.strictEqual(data?.name, 'Ada');
    assert.strictEqual(data?.score, 95);
    assert.strictEqual(data?.date, 20);
    assert.strictEqual(
      certificateDataOf(
        { ...emptyState(), results: [result(50)], name: 'Ada' },
        course,
        words,
        brand,
      ),
      null,
    );
  });
});
