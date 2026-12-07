/// <reference types="mocha" />

import assert from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import yaml from 'js-yaml';

import {
  chapterIdsByTitle,
  courseSourcesFile,
  isCourseIndex,
  readCourseSources,
} from './course-sources.js';

// The legacy French keys and values of the first files.
const ENTRY = `
- chapitre: "The Prehistory of Bitcoin"
  passage: "written by Timothy C. May in 1988"
  affirmation: "The Crypto Anarchist Manifesto was written by Timothy C. May in 1988."
  statut: corrigee
  avant: "written by Timothy C. May in 1992,"
  sources:
    - titre: "The Crypto Anarchist Manifesto"
      auteur: "Timothy C. May"
      date: 1992
      url: "https://www.activism.net/cypherpunk/crypto-anarchy.html"
      type: primaire
    - titre: "A book"
      auteur: "Someone"
      date: "1979"
      reference: "Journal 91(5), 1983, p. 12"
      type: secondaire
  note: "1992 is the year May read it."
  consulte: 2026-12-03
`;

// The same entry with the English keys and values.
const ENTRY_EN = `
- chapter: "The Prehistory of Bitcoin"
  passage: "written by Timothy C. May in 1988"
  claim: "The Crypto Anarchist Manifesto was written by Timothy C. May in 1988."
  status: corrected
  before: "written by Timothy C. May in 1992,"
  sources:
    - title: "The Crypto Anarchist Manifesto"
      author: "Timothy C. May"
      date: 1992
      url: "https://www.activism.net/cypherpunk/crypto-anarchy.html"
      type: primary
    - title: "A book"
      author: "Someone"
      date: "1979"
      reference: "Journal 91(5), 1983, p. 12"
      type: secondary
  note: "1992 is the year May read it."
  checked: 2026-12-03
`;

describe('course sources: the file', () => {
  it('reads the English keys and the legacy French ones alike', () => {
    const chapters = chapterIdsByTitle([
      { chapterId: 'ch-1', title: 'The Prehistory of Bitcoin' },
    ]);
    const en = readCourseSources(yaml.load(ENTRY_EN), 'btc101', chapters);
    const fr = readCourseSources(yaml.load(ENTRY), 'btc101', chapters);
    assert.ok(en);
    assert.deepStrictEqual(fr, en);
    assert.strictEqual(en.entries[0].status, 'corrected');
    assert.strictEqual(en.entries[0].sources[0].author, 'Timothy C. May');
  });

  it('maps every status and source type, legacy values to English', () => {
    const read = (status: string, type: string) =>
      readCourseSources(
        [{ claim: 'c', status, sources: [{ title: 't', type }] }],
        'x',
      )?.entries[0];
    for (const [legacy, english] of [
      ['verifiee', 'verified'],
      ['corrigee', 'corrected'],
      ['attribuee', 'attributed'],
      ['contestee', 'disputed'],
    ]) {
      assert.strictEqual(read(legacy, 'x')?.status, english, legacy);
      assert.strictEqual(read(english, 'x')?.status, english, english);
    }
    assert.strictEqual(
      read('verified', 'primaire')?.sources[0].type,
      'primary',
    );
    assert.strictEqual(
      read('verified', 'secondary')?.sources[0].type,
      'secondary',
    );
    for (const odd of ['toString', '__proto__', 'tertiary']) {
      assert.strictEqual(read(odd, 'primary'), undefined, odd);
      assert.strictEqual(read('verified', odd)?.sources[0].type, null, odd);
    }
  });

  it('prefers an English key over its legacy alias', () => {
    const sources = readCourseSources(
      [
        {
          claim: 'English',
          affirmation: 'French',
          status: 'disputed',
          statut: 'verifiee',
        },
      ],
      'x',
    );
    assert.strictEqual(sources?.entries[0].claim, 'English');
    assert.strictEqual(sources?.entries[0].status, 'disputed');
  });

  it('reads an entry, dates and numbers as text, tied to its chapter by English title', () => {
    const chapters = chapterIdsByTitle([
      { chapterId: 'ch-1', title: 'The prehistory of Bitcoin ' },
      { chapterId: null, title: null },
    ]);
    const sources = readCourseSources(yaml.load(ENTRY), 'btc101', chapters);
    assert.ok(sources);
    assert.strictEqual(sources.courseIndex, 'btc101');
    const [entry] = sources.entries;
    assert.strictEqual(entry.chapterId, 'ch-1');
    assert.strictEqual(entry.status, 'corrected');
    assert.strictEqual(entry.checked, '2026-12-03');
    assert.strictEqual(entry.before, 'written by Timothy C. May in 1992,');
    assert.strictEqual(entry.sources.length, 2);
    assert.strictEqual(entry.sources[0].date, '1992');
    assert.strictEqual(entry.sources[0].type, 'primary');
    assert.strictEqual(entry.sources[1].url, null);
    assert.strictEqual(
      entry.sources[1].reference,
      'Journal 91(5), 1983, p. 12',
    );
  });

  it('gives null for a file of another shape, drops unreadable entries and links', () => {
    for (const bad of [
      null,
      undefined,
      'text',
      42,
      {},
      { a: 1 },
      [],
      [null],
      [{ statut: 'verifiee' }],
    ]) {
      assert.strictEqual(
        readCourseSources(bad, 'x'),
        null,
        JSON.stringify(bad),
      );
    }
    const sources = readCourseSources(
      [
        { affirmation: 'No status', sources: [] },
        { affirmation: 'Bad status', statut: 'maybe' },
        { affirmation: ['a list'], statut: 'verifiee' },
        {
          affirmation: 'Kept',
          statut: 'contestee',
          sources: [
            null,
            'a string',
            { titre: 'Script', url: 'javascript:alert(1)' },
            { url: 'https://example.org/a' },
            { titre: 'Odd type', type: 'tertiaire' },
          ],
        },
      ],
      'x',
    );
    assert.ok(sources);
    assert.strictEqual(sources.entries.length, 1);
    const [entry] = sources.entries;
    assert.strictEqual(entry.chapter, '');
    assert.strictEqual(entry.chapterId, null);
    assert.deepStrictEqual(
      entry.sources.map((s) => [s.title, s.url, s.type]),
      [
        ['Script', null, null],
        ['https://example.org/a', 'https://example.org/a', null],
        ['Odd type', null, null],
      ],
    );
  });

  it('never builds a path out of the clone', () => {
    assert.strictEqual(isCourseIndex('btc101'), true);
    assert.strictEqual(isCourseIndex('his-203'), true);
    for (const bad of [
      '../etc',
      'btc101/../../x',
      'BTC101',
      '',
      'a b',
      'a.b',
      null,
      3,
    ]) {
      assert.strictEqual(isCourseIndex(bad), false, String(bad));
      assert.strictEqual(
        courseSourcesFile('/tmp/sync/content', bad as string),
        null,
      );
    }
    assert.strictEqual(courseSourcesFile('', 'btc101'), null);
  });

  it('finds the file in the content clone', () => {
    assert.strictEqual(
      courseSourcesFile('/tmp/sync/bitcoin-educational-content', 'btc101'),
      '/tmp/sync/bitcoin-educational-content/courses/btc101/sources/sources.yml',
    );
  });
});

// The real file, when ASIMOV_CONTENT points to the content repository.
const REAL = process.env.ASIMOV_CONTENT
  ? path.join(process.env.ASIMOV_CONTENT, 'courses/btc101/sources/sources.yml')
  : null;
if (REAL && existsSync(REAL)) {
  describe('course sources: btc101', () => {
    it('reads every entry of the real file', () => {
      const data = yaml.load(readFileSync(REAL, 'utf8'));
      const sources = readCourseSources(data, 'btc101');
      assert.ok(sources);
      assert.ok(Array.isArray(data));
      assert.strictEqual(sources.entries.length, (data as unknown[]).length);
      for (const entry of sources.entries) {
        assert.ok(entry.chapter, 'chapter');
        assert.ok(
          entry.sources.length > 0 || entry.status === 'disputed',
          entry.claim,
        );
        assert.ok(
          entry.checked === null || /^\d{4}-\d{2}-\d{2}$/.test(entry.checked),
        );
      }
    });
  });
}
