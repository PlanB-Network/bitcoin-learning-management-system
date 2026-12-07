/// <reference types="mocha" />

import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { translateIn } from '../locales.fixture.ts';
import { type KeyValueStorage, STORAGE_PREFIX } from './diploma.ts';
import {
  answerPractice,
  EXAM_MODE_KEY,
  emptyPractice,
  loadExamMode,
  loadPractice,
  MISSED_GAP,
  newCycle,
  nextPractice,
  PRACTICE_PREFIX,
  type PracticeState,
  practiceFor,
  practiceStats,
  saveExamMode,
  savePractice,
  shuffle,
} from './practice.ts';
import { diplomaText } from './text.ts';

const ids = Array.from({ length: 12 }, (_, i) => `q${i}`);

/** A seeded random, so the shuffles are repeatable. */
const seeded = (seed: number) => {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
};

const memory = (): KeyValueStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
};

/** Answers the current question (right or wrong), then goes on; returns the question asked. */
const step = (state: PracticeState, right: boolean, random: () => number) => {
  const asked = state.queue[0];
  const next = nextPractice(answerPractice(state, right ? 0 : 1), ids, random);
  return { asked, next };
};

describe('practice test: the shuffled cycle', () => {
  it('shuffles without losing or doubling a question', () => {
    const out = shuffle(ids, seeded(3));
    assert.deepStrictEqual([...out].sort(), [...ids].sort());
    assert.notDeepStrictEqual(out, ids);
  });

  it('asks every question once before any repeats, then reshuffles forever', () => {
    const random = seeded(7);
    let state = practiceFor(emptyPractice(), ids, random);
    const cycles: string[][] = [];
    for (let c = 0; c < 4; c += 1) {
      const asked: string[] = [];
      for (let i = 0; i < ids.length; i += 1) {
        const r = step(state, true, random);
        asked.push(r.asked);
        state = r.next;
      }
      // each cycle covers all the questions, each once
      assert.deepStrictEqual([...asked].sort(), [...ids].sort(), `cycle ${c}`);
      cycles.push(asked);
      // never the same question twice in a row across the boundary
      if (c > 0)
        assert.notStrictEqual(cycles[c][0], cycles[c - 1][ids.length - 1]);
    }
    // a new order each cycle
    assert.notDeepStrictEqual(cycles[0], cycles[1]);
    assert.strictEqual(state.seen.length, ids.length);
  });

  it('avoids opening a new cycle with the question just asked', () => {
    for (let seed = 1; seed < 40; seed += 1) {
      assert.notStrictEqual(newCycle(ids, seeded(seed), 'q0')[0], 'q0');
    }
    assert.deepStrictEqual(newCycle(['only'], seeded(1), 'only'), ['only']);
  });
});

describe('practice test: missed questions come back sooner', () => {
  it('puts a missed question back a few questions later', () => {
    let state = practiceFor(emptyPractice(), ids, seeded(11));
    const missed = state.queue[0];
    const after = state.queue.slice(1, 1 + MISSED_GAP);
    state = nextPractice(answerPractice(state, 2), ids, seeded(11));
    assert.strictEqual(MISSED_GAP, 3);
    assert.deepStrictEqual(state.queue.slice(0, MISSED_GAP), after);
    assert.strictEqual(state.queue[MISSED_GAP], missed);
    // it is asked again well before the end of the cycle
    assert.strictEqual(state.queue.length, ids.length);
  });

  it('a right answer is not put back; a missed one near the end comes right after the rest', () => {
    let state = practiceFor(emptyPractice(), ids, seeded(5));
    const first = state.queue[0];
    state = nextPractice(answerPractice(state, 0), ids, seeded(5));
    assert.ok(!state.queue.includes(first));
    const tail: PracticeState = { ...emptyPractice(), queue: ['a', 'b'] };
    assert.deepStrictEqual(nextPractice(answerPractice(tail, 1), ids).queue, [
      'b',
      'a',
    ]);
  });

  it('answers once per question: a second click changes nothing', () => {
    const state = practiceFor(emptyPractice(), ids, seeded(2));
    const once = answerPractice(state, 1);
    assert.strictEqual(answerPractice(once, 0), once);
    assert.deepStrictEqual(once.last, { id: state.queue[0], order: 1 });
  });
});

describe('practice test: counters', () => {
  it('counts answered, % right this session and distinct questions seen', () => {
    const random = seeded(9);
    let state = practiceFor(emptyPractice(), ids, random);
    assert.deepStrictEqual(practiceStats(state, ids.length), {
      answered: 0,
      correct: 0,
      percent: 0,
      seen: 0,
      total: 12,
    });
    // right, wrong, right, then the missed one again (right)
    for (const right of [true, false, true, true])
      state = step(state, right, random).next;
    const stats = practiceStats(state, ids.length);
    assert.strictEqual(stats.answered, 4);
    assert.strictEqual(stats.correct, 3);
    assert.strictEqual(stats.percent, 75);
    assert.strictEqual(stats.seen, 4);
  });

  it('restarts from zero', () => {
    const state = practiceFor(emptyPractice(), ids, seeded(1));
    assert.deepStrictEqual(practiceStats(state, 12), {
      answered: 0,
      correct: 0,
      percent: 0,
      seen: 0,
      total: 12,
    });
  });

  it('drops questions the course no longer has', () => {
    const stale: PracticeState = {
      queue: ['gone', 'q1'],
      seen: ['gone', 'q1'],
      answered: 2,
      correct: 1,
      last: { id: 'gone', order: 0 },
    };
    const state = practiceFor(stale, ids);
    assert.deepStrictEqual(state.queue, ['q1']);
    assert.deepStrictEqual(state.seen, ['q1']);
    assert.strictEqual(state.last, null);
    assert.strictEqual(
      practiceFor({ ...stale, queue: ['gone'] }, ids).queue.length,
      ids.length,
    );
  });
});

describe('practice test: storage, never the diploma', () => {
  it('keeps its own key apart from the exam’s', () => {
    assert.notStrictEqual(PRACTICE_PREFIX, STORAGE_PREFIX);
    const store = memory();
    const state = answerPractice(
      practiceFor(emptyPractice(), ids, seeded(4)),
      0,
    );
    assert.ok(savePractice('c', state, store));
    assert.deepStrictEqual([...store.data.keys()], [`${PRACTICE_PREFIX}c`]);
    assert.deepStrictEqual(loadPractice('c', store), state);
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
    const garbage: KeyValueStorage = {
      getItem: () => '{nope',
      setItem: () => {},
    };
    const wrong: KeyValueStorage = {
      getItem: () => '{"queue":3}',
      setItem: () => {},
    };
    for (const storage of [null, throwing, garbage, wrong]) {
      assert.deepStrictEqual(loadPractice('c', storage), emptyPractice());
      assert.strictEqual(loadExamMode(storage), 'final');
    }
    assert.strictEqual(savePractice('c', emptyPractice(), null), false);
    assert.strictEqual(savePractice('c', emptyPractice(), throwing), false);
    assert.doesNotThrow(() => saveExamMode('practice', throwing));
    // counters stay sane when tampered with
    const tampered: KeyValueStorage = {
      getItem: () =>
        JSON.stringify({
          queue: [],
          seen: [],
          answered: 2,
          correct: 9,
          last: null,
        }),
      setItem: () => {},
    };
    assert.strictEqual(loadPractice('c', tampered).correct, 2);
  });

  it('remembers the mode of the exam tab', () => {
    const store = memory();
    assert.strictEqual(loadExamMode(store), 'final');
    saveExamMode('practice', store);
    assert.strictEqual(store.data.get(EXAM_MODE_KEY), 'practice');
    assert.strictEqual(loadExamMode(store), 'practice');
  });

  it('never touches the exam state, the results or the certificate', () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const code = readFileSync(path.join(here, 'practice.ts'), 'utf8');
    assert.doesNotMatch(
      code,
      /saveState|loadState|finishAttempt|certifiedResult|results/,
    );
    // the practice stage draws and reports; it never reaches the exam's state
    const stage = readFileSync(path.join(here, 'practice-stage.tsx'), 'utf8');
    assert.doesNotMatch(
      stage,
      /saveState|loadState|finishAttempt|startAttempt|dispatch|savePractice/,
    );
  });

  it('speaks French for French and English otherwise', () => {
    const fr = diplomaText(translateIn('fr'));
    const en = diplomaText(translateIn('en'));
    assert.strictEqual(fr.modeFinal, 'Examen final');
    assert.strictEqual(fr.modePractice, 'Entraînement');
    assert.strictEqual(fr.practiceRestart, 'Recommencer');
    assert.strictEqual(en.modePractice, 'Practice test');
    assert.strictEqual(fr.practiceSeen(3, 236), '3 / 236 questions');
    assert.strictEqual(en.practiceAnswered(1), '1 answered');
    assert.match(fr.modePracticeHint, /Ne compte pas pour le diplôme/);
  });
});
