/// <reference types="mocha" />

import assert from 'node:assert';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { translateIn } from '../locales.fixture.ts';
import type { DiplomaQuestion, KeyValueStorage } from './diploma.ts';
import {
  emptyPractice,
  PRACTICE_PREFIX,
  practiceStats,
  practiceWithin,
  refilterPractice,
} from './practice.ts';
import {
  canFilter,
  draftOf,
  filterCounts,
  filterOfDraft,
  filterOptions,
  filterPool,
  filterScope,
  loadPracticeFilter,
  noFilter,
  normalizeFilter,
  OTHER_CHAPTER,
  openPractice,
  type PlanPart,
  PRACTICE_FILTER_PREFIX,
  partTick,
  savePracticeFilter,
  toggled,
  withPart,
} from './practice-filter.ts';
import { diplomaText } from './text.ts';

const q = (
  id: string,
  difficulty: string,
  chapterId?: string,
): DiplomaQuestion => ({
  id,
  difficulty,
  chapterId,
  question: `question ${id}`,
  answer: 'right',
  wrongAnswers: ['wrong'],
});

const plan: PlanPart[] = [
  { title: 'Intro', chapters: [{ chapterId: 'c11', title: 'Overview' }] },
  {
    title: 'Money',
    chapters: [
      { chapterId: 'c21', title: 'History' },
      { chapterId: 'c22', title: 'Fiat' },
      { chapterId: 'c23', title: 'No questions here' },
    ],
  },
  { title: 'Empty part', chapters: [{ chapterId: 'c31', title: 'Nothing' }] },
  { title: 'Wallets', chapters: [{ chapterId: 'c41', title: 'Keys' }] },
];

const pool = [
  q('a', 'easy', 'c11'),
  q('b', 'hard', 'c21'),
  q('c', 'intermediate', 'c21'),
  q('d', 'hard', 'c22'),
  q('e', 'easy', 'c41'),
  q('f', 'hard', 'c41'),
  q('g', 'hard', 'gone'), // a chapter not in the plan
];

const memory = (): KeyValueStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
};

describe('practice filter: what the course offers', () => {
  it('lists the difficulties easy to hard, with their counts', () => {
    const options = filterOptions(pool, plan);
    assert.deepStrictEqual(options.difficulties, [
      { value: 'easy', count: 2 },
      { value: 'intermediate', count: 1 },
      { value: 'hard', count: 4 },
    ]);
  });

  it('numbers parts and chapters as the book, drops the ones without questions, groups the others last', () => {
    const options = filterOptions(pool, plan);
    assert.deepStrictEqual(
      options.parts.map((p) => [
        p.number,
        p.title,
        p.count,
        p.chapters.map((c) => `${c.number}:${c.count}`),
      ]),
      [
        [1, 'Intro', 1, ['1.1:1']],
        [2, 'Money', 3, ['2.1:2', '2.2:1']],
        // part 3 has no question: gone, part 4 keeps its number
        [4, 'Wallets', 2, ['4.1:2']],
        [null, '', 1, [':1']],
      ],
    );
    assert.deepStrictEqual(options.chapterIds, [
      'c11',
      'c21',
      'c22',
      'c41',
      OTHER_CHAPTER,
    ]);
  });

  it('puts unknown and missing difficulties after the known ones', () => {
    const odd = [
      q('a', 'easy'),
      q('b', 'legendary'),
      q('c', ''),
      q('d', 'hard'),
    ];
    assert.deepStrictEqual(
      filterOptions(odd, null).difficulties.map((d) => d.value),
      ['easy', 'hard', 'legendary', ''],
    );
    const fr = diplomaText(translateIn('fr'));
    assert.strictEqual(fr.difficultyName('legendary'), 'Legendary');
    assert.strictEqual(fr.difficultyName('intermediate'), 'Moyen');
    assert.strictEqual(
      diplomaText(translateIn('en')).difficultyName('hard'),
      'Hard',
    );
  });

  it('offers no axis with a single value', () => {
    const flat = [q('a', 'hard', 'c11'), q('b', 'hard', 'c11')];
    const options = filterOptions(flat, plan);
    assert.deepStrictEqual(options.difficulties, []);
    assert.deepStrictEqual(options.parts, []);
    assert.strictEqual(canFilter(options), false);
    // no plan and no chapters: difficulty only
    const levels = filterOptions([q('a', 'easy'), q('b', 'hard')], undefined);
    assert.deepStrictEqual(levels.parts, []);
    assert.strictEqual(canFilter(levels), true);
    assert.strictEqual(canFilter(filterOptions([], plan)), false);
  });
});

describe('practice filter: filtering and counting', () => {
  const options = filterOptions(pool, plan);

  it('keeps everything without a filter', () => {
    assert.strictEqual(
      filterPool(pool, noFilter(), options).length,
      pool.length,
    );
  });

  it('crosses the two axes', () => {
    const ids = (f: Parameters<typeof filterPool>[1]) =>
      filterPool(pool, f, options).map((x) => x.id);
    assert.deepStrictEqual(ids({ difficulties: ['hard'], chapters: null }), [
      'b',
      'd',
      'f',
      'g',
    ]);
    assert.deepStrictEqual(ids({ difficulties: null, chapters: ['c21'] }), [
      'b',
      'c',
    ]);
    assert.deepStrictEqual(
      ids({ difficulties: ['hard'], chapters: ['c21', OTHER_CHAPTER] }),
      ['b', 'g'],
    );
    assert.deepStrictEqual(
      ids({ difficulties: ['easy'], chapters: ['c22'] }),
      [],
    );
  });

  it('counts each choice against the other axis', () => {
    const counts = filterCounts(
      pool,
      { difficulties: ['hard'], chapters: ['c21', 'c41'] },
      options,
    );
    // difficulties: within chapters c21 + c41
    assert.deepStrictEqual(Object.fromEntries(counts.difficulties), {
      hard: 2,
      intermediate: 1,
      easy: 1,
    });
    // chapters: within the hard questions
    assert.deepStrictEqual(Object.fromEntries(counts.chapters), {
      c21: 1,
      c22: 1,
      c41: 1,
      [OTHER_CHAPTER]: 1,
    });
    assert.strictEqual(counts.total, 2);
  });

  it('checks a filter against the course: unknown values dropped, whole axes become null, nothing left = no filter', () => {
    assert.deepStrictEqual(
      normalizeFilter(
        { difficulties: ['hard', 'mythic'], chapters: ['c21', 'old-chapter'] },
        pool,
        options,
      ),
      { difficulties: ['hard'], chapters: ['c21'] },
    );
    assert.deepStrictEqual(
      normalizeFilter(
        { difficulties: ['hard', 'easy', 'intermediate'], chapters: [] },
        pool,
        options,
      ),
      noFilter(),
    );
    // only unknown values: everything
    assert.deepStrictEqual(
      normalizeFilter(
        { difficulties: ['mythic'], chapters: null },
        pool,
        options,
      ),
      noFilter(),
    );
    // known values that match nothing together: everything
    assert.deepStrictEqual(
      normalizeFilter(
        { difficulties: ['easy'], chapters: ['c22'] },
        pool,
        options,
      ),
      noFilter(),
    );
  });

  it('says what a filter keeps: whole parts by number, chapters of parts kept in part', () => {
    assert.strictEqual(filterScope(noFilter(), options), null);
    assert.deepStrictEqual(
      filterScope(
        { difficulties: ['hard'], chapters: ['c21', 'c22', 'c41'] },
        options,
      ),
      {
        difficulties: ['hard'],
        parts: [2, 4],
        chapters: [],
      },
    );
    assert.deepStrictEqual(
      filterScope(
        { difficulties: null, chapters: ['c21', OTHER_CHAPTER] },
        options,
      ),
      {
        difficulties: null,
        parts: [null],
        chapters: ['2.1'],
      },
    );
    const fr = diplomaText(translateIn('fr'));
    assert.strictEqual(fr.filterParts(['2', '3']), 'Parties 2, 3');
    assert.strictEqual(fr.filterParts(['2']), 'Partie 2');
    assert.strictEqual(fr.filterMatch(87), '87 questions correspondent');
    assert.strictEqual(fr.filterMatch(1), '1 question correspond');
    assert.strictEqual(
      diplomaText(translateIn('en')).filterMatch(0),
      'No question matches',
    );
  });
});

describe('practice filter: the practice queue', () => {
  const all = pool.map((x) => x.id);
  const hard = ['b', 'd', 'f', 'g'];

  it('asks the filtered questions only, counting the seen ones in the filter', () => {
    const state = practiceWithin(
      { ...emptyPractice(), seen: ['a', 'b', 'gone'], answered: 5, correct: 3 },
      all,
      hard,
    );
    assert.deepStrictEqual([...state.queue].sort(), hard);
    // seen kept for the whole course, unknown ids dropped
    assert.deepStrictEqual(state.seen, ['a', 'b']);
    assert.deepStrictEqual(practiceStats(state, hard.length, hard), {
      answered: 5,
      correct: 3,
      percent: 60,
      seen: 1,
      total: 4,
    });
  });

  it('a new filter starts a fresh cycle; the counters go on', () => {
    const before = {
      queue: ['a', 'b'],
      seen: ['a'],
      answered: 2,
      correct: 1,
      last: { id: 'a', order: 0 },
    };
    const after = refilterPractice(before, hard);
    assert.deepStrictEqual([...after.queue].sort(), hard);
    assert.strictEqual(after.last, null);
    assert.strictEqual(after.answered, 2);
    assert.strictEqual(after.correct, 1);
    assert.deepStrictEqual(after.seen, ['a']);
  });
});

describe('practice filter: storage', () => {
  it('has its own key per course, apart from the practice’s', () => {
    assert.notStrictEqual(PRACTICE_FILTER_PREFIX, PRACTICE_PREFIX);
    assert.ok(!PRACTICE_FILTER_PREFIX.startsWith(PRACTICE_PREFIX));
    const store = memory();
    const filter = { difficulties: ['hard'], chapters: ['c21'] };
    assert.ok(savePracticeFilter('btc101', filter, store));
    assert.deepStrictEqual(
      [...store.data.keys()],
      [`${PRACTICE_FILTER_PREFIX}btc101`],
    );
    assert.deepStrictEqual(loadPracticeFilter('btc101', store), filter);
    assert.deepStrictEqual(loadPracticeFilter('other', store), noFilter());
  });

  it('works without storage: missing, throwing or holding garbage', () => {
    const throwing: KeyValueStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceeded');
      },
    };
    for (const raw of [
      '{nope',
      '3',
      'null',
      '{"difficulties":"hard","chapters":[1]}',
    ]) {
      assert.deepStrictEqual(
        loadPracticeFilter('c', { getItem: () => raw, setItem: () => {} }),
        noFilter(),
        raw,
      );
    }
    assert.deepStrictEqual(loadPracticeFilter('c', null), noFilter());
    assert.deepStrictEqual(loadPracticeFilter('c', throwing), noFilter());
    assert.strictEqual(savePracticeFilter('c', noFilter(), null), false);
    assert.strictEqual(savePracticeFilter('c', noFilter(), throwing), false);
  });

  it('never touches the exam, the results or the certificate', () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const code = readFileSync(path.join(here, 'practice-filter.ts'), 'utf8');
    assert.doesNotMatch(
      code,
      /saveState|loadState|finishAttempt|certifiedResult|results|startAttempt/,
    );
    // the panel hands its filter over; it never reaches the exam's state
    const stage = readFileSync(path.join(here, 'practice-stage.tsx'), 'utf8');
    const panel = stage.split('const FilterPanel = (')[1] ?? '';
    assert.ok(panel.length > 0);
    assert.doesNotMatch(
      panel,
      /saveState|finishAttempt|dispatch|savePracticeFilter|savePractice/,
    );
  });
});

describe('practice filter: the panel', () => {
  const options = filterOptions(pool, plan);
  const money = options.parts[1];

  it('opens with the filter in force ticked, everything when none', () => {
    const all = draftOf(noFilter(), options);
    assert.deepStrictEqual(all.difficulties, ['easy', 'intermediate', 'hard']);
    assert.deepStrictEqual(all.chapters, options.chapterIds);
    assert.deepStrictEqual(filterOfDraft(all, options), noFilter());
    const some = { difficulties: ['hard'], chapters: ['c21'] };
    assert.deepStrictEqual(
      filterOfDraft(draftOf(some, options), options),
      some,
    );
  });

  it('ticks and unticks a difficulty, a chapter, a whole part', () => {
    assert.deepStrictEqual(toggled(['easy', 'hard'], 'easy'), ['hard']);
    assert.deepStrictEqual(toggled(['hard'], 'easy'), ['hard', 'easy']);
    assert.strictEqual(partTick(money, ['c21', 'c22']), true);
    assert.strictEqual(partTick(money, ['c21']), 'indeterminate');
    assert.strictEqual(partTick(money, ['c11']), false);
    assert.deepStrictEqual(withPart(['c11', 'c21'], money, true), [
      'c11',
      'c21',
      'c22',
    ]);
    assert.deepStrictEqual(withPart(['c11', 'c21'], money, false), ['c11']);
  });

  it('keeps the filter order of the course, not the order of the clicks', () => {
    const draft = { difficulties: ['hard', 'easy'], chapters: ['c41', 'c11'] };
    assert.deepStrictEqual(filterOfDraft(draft, options), {
      difficulties: ['easy', 'hard'],
      chapters: ['c11', 'c41'],
    });
  });

  it('opens the practice on the stored filter, checked against the course', () => {
    const kept = openPractice(pool, plan, {
      difficulties: ['hard'],
      chapters: null,
    });
    assert.strictEqual(kept.changed, false);
    assert.deepStrictEqual(kept.activeIds, ['b', 'd', 'f', 'g']);
    const stale = openPractice(pool, plan, {
      difficulties: ['legendary'],
      chapters: null,
    });
    assert.strictEqual(stale.changed, true);
    assert.deepStrictEqual(stale.filter, noFilter());
    assert.strictEqual(stale.activeIds.length, pool.length);
  });
});

// The real bank of btc101 (fr), when ASIMOV_CONTENT points to the content repo.
const contentRoot = process.env.ASIMOV_CONTENT;
const content = path.join(contentRoot ?? '', 'courses/btc101');

describe('practice filter: btc101, real questions', () => {
  it('offers its three levels and its parts, and filters them', () => {
    if (!contentRoot || !existsSync(path.join(content, 'quizz'))) return;
    const field = (yml: string, key: string) =>
      yml.match(new RegExp(`^${key}: *(.+)$`, 'm'))?.[1].trim();
    const real: DiplomaQuestion[] = readdirSync(path.join(content, 'quizz'))
      .filter((n) => existsSync(path.join(content, 'quizz', n, 'fr.yml')))
      .map((n) => {
        const yml = readFileSync(
          path.join(content, 'quizz', n, 'question.yml'),
          'utf8',
        );
        return q(
          field(yml, 'id') ?? n,
          field(yml, 'difficulty') ?? '',
          field(yml, 'chapterId'),
        );
      });
    const md = readFileSync(path.join(content, 'fr.md'), 'utf8');
    const realPlan: PlanPart[] = [];
    let heading = '';
    for (const line of md.split('\n')) {
      if (/^#{1,2} /.test(line)) heading = line;
      else if (line.startsWith('<partId>'))
        realPlan.push({ title: heading.slice(2), chapters: [] });
      else if (line.startsWith('<chapterId>') && realPlan.length > 0) {
        (
          realPlan[realPlan.length - 1].chapters as {
            chapterId: string;
            title: string;
          }[]
        ).push({
          chapterId: line.replace(/<\/?chapterId>/g, ''),
          title: heading.slice(3),
        });
      }
    }
    const options = filterOptions(real, realPlan);
    assert.deepStrictEqual(
      options.difficulties.map((d) => d.value),
      ['easy', 'intermediate', 'hard'],
    );
    assert.strictEqual(
      options.difficulties.reduce((n, d) => n + d.count, 0),
      real.length,
    );
    // every question sits in a chapter of the plan: no "other" group
    assert.ok(options.parts.length >= 5);
    assert.ok(options.parts.every((p) => p.number !== null));
    assert.strictEqual(
      options.parts.reduce((n, p) => n + p.count, 0),
      real.length,
    );
    const hardOfPart2 = filterPool(
      real,
      {
        difficulties: ['hard'],
        chapters: options.parts[1].chapters.map((c) => c.id),
      },
      options,
    );
    assert.ok(hardOfPart2.length > 0);
    assert.ok(hardOfPart2.every((x) => x.difficulty === 'hard'));
  });
});
