/// <reference types="mocha" />

import assert from 'node:assert';

import type { CourseResponse } from '@blms/types';
import { hiddenPaths } from '../../brands/sections.ts';
import { translateIn } from '../locales.fixture.ts';
import { assertTabRouteGated, tabRouteFile } from '../tab-gate.fixture.ts';
import {
  byLooseTitle,
  furtherFeature,
  furtherKind,
  furtherLinks,
  furtherNeeds,
  furtherText,
  itemWords,
  localHref,
  resolveFurther,
  slugLabel,
  trailingId,
} from './further.ts';

const ME = '2b7dc507-81e3-4b70-88e6-41ed44239966';
const OTHER = 'a51c7ceb-e079-4ac3-bf69-6700b985a082';

const md = `
Tutorials: [section tutoriels](https://planb.academy/tutorials/wallet) and
https://planb.academy/tutorials/wallet/desktop/sparrow-c674e2ac-d46f-4c82-92a7-7d1b0e262f5d
again [Sparrow](https://planb.academy/fr/tutorials/wallet/desktop/sparrow-c674e2ac-d46f-4c82-92a7-7d1b0e262f5d/).
Read [*The Book of Satoshi*](https://planb.academy/resources/books/the-book-of-satoshi-61dea136-f12b-4a19-bdb4-0272bca2ab30),
watch [Le mystère](https://planb.academy/en/resources/movies/f48841f0-b9ab-4d44-96e7-84fd5b70e91c),
see a [conference](https://planb.academy/resources/conferences/x) and [an event](https://planb.academy/events/y).
Courses: https://planb.academy/courses/${OTHER} and [chapter](https://planb.academy/courses/${OTHER}/dbb8264a-7434-57e4-9d1b-fbd1bae37fdf)
and this one https://planb.academy/courses/${ME} and [its chapter](https://planb.academy/courses/${ME}/abc).
Terms: [UTXO](https://planb.academy/resources/glossary/utxo), [clé privée](https://planb.academy/resources/glossary/private-key),
[Bitcoin](https://planb.academy/resources/glossary/bitcoin), [UTXOs](https://planb.academy/resources/glossary/utxo),
[the glossary](https://planb.academy/resources/glossary) and [elsewhere](https://example.org/x).
`;

const course = {
  id: ME,
  parts: [
    {
      partId: 'p1',
      partIndex: 1,
      title: 'P',
      chapters: [
        {
          chapterId: 'c1',
          chapterIndex: 1,
          title: 'C',
          rawContent: md,
          isCourseReview: false,
          isCourseExam: false,
          isSingleTrialExam: false,
          isCourseConclusion: false,
        },
      ],
    },
  ],
} as unknown as CourseResponse;

describe('go further: the blocks', () => {
  it('sorts academy links into four blocks, each page once, never this course', () => {
    const groups = furtherLinks(
      course,
      hiddenPaths({ conferences: false, events: false }),
    );
    assert.deepStrictEqual(
      groups.tutorials.map((i) => [i.path, i.text]),
      [
        ['/tutorials/wallet', 'section tutoriels'],
        [
          '/tutorials/wallet/desktop/sparrow-c674e2ac-d46f-4c82-92a7-7d1b0e262f5d',
          'Sparrow',
        ],
      ],
    );
    assert.deepStrictEqual(
      groups.reading.map((i) => i.text),
      ['The Book of Satoshi', 'Le mystère'],
      'conferences off: not linked',
    );
    assert.deepStrictEqual(
      groups.courses.map((i) => i.path),
      [
        `/courses/${OTHER}`,
        `/courses/${OTHER}/dbb8264a-7434-57e4-9d1b-fbd1bae37fdf`,
      ],
    );
    assert.deepStrictEqual(
      groups.glossary.map((i) => i.text),
      ['Bitcoin', 'clé privée', 'UTXO'],
      'sorted, first text kept',
    );
  });

  it('links a section that is on', () => {
    const groups = furtherLinks(course, hiddenPaths({}));
    assert.ok(
      groups.reading.some((i) => i.path === '/resources/conferences/x'),
    );
  });

  it('classifies paths', () => {
    assert.strictEqual(furtherKind('/tutorials', ME), 'tutorials');
    assert.strictEqual(furtherKind('/resources', ME), 'reading');
    assert.strictEqual(furtherKind('/resources/glossary', ME), null);
    assert.strictEqual(furtherKind('/resources/glossary/x', ME), 'glossary');
    assert.strictEqual(
      furtherKind(`/courses/btc101-${ME.toUpperCase()}`, ME),
      null,
    );
    assert.strictEqual(furtherKind('/courses', ME), null);
    assert.strictEqual(furtherKind('/professors/x', ME), null);
    assert.strictEqual(trailingId(`sparrow-${OTHER}`), OTHER);
    assert.strictEqual(trailingId('sparrow'), null);
  });

  it('names pages from the app, the link text or the slug', () => {
    assert.strictEqual(
      slugLabel(
        '/tutorials/wallet/mobile/bull-bitcoin-2c72127c-a228-4f50-b833-c6183d56aaf6',
      ),
      'Bull bitcoin',
    );
    assert.strictEqual(slugLabel(`/courses/${OTHER}`), null);
    assert.strictEqual(slugLabel('/resources/books/28'), null);
    const fr = furtherText(translateIn('fr'));
    const tuto = {
      path: '/tutorials/wallet/mobile/phoenix-0f681345-abff-4bdc-819c-4ae800129cdf',
      text: null,
      kind: 'tutorials' as const,
    };
    assert.deepStrictEqual(itemWords(tuto, fr), {
      label: 'Phoenix',
      meta: 'wallet · mobile',
    });
    assert.deepStrictEqual(
      itemWords(tuto, fr, () => 'Phoenix Wallet'),
      { label: 'Phoenix Wallet', meta: 'wallet · mobile' },
    );
    assert.deepStrictEqual(
      itemWords(
        {
          path: '/tutorials/wallet',
          text: 'section tutoriels',
          kind: 'tutorials',
        },
        fr,
        () => 'Portefeuille',
      ),
      { label: 'Portefeuille', meta: 'Tous les tutoriels' },
    );
    assert.deepStrictEqual(
      itemWords({ path: `/courses/${OTHER}`, text: null, kind: 'courses' }, fr),
      { label: 'Cours', meta: '' },
    );
    assert.deepStrictEqual(
      itemWords(
        {
          path: '/resources/movies/f48841f0-b9ab-4d44-96e7-84fd5b70e91c',
          text: 'Le mystère',
          kind: 'reading',
        },
        furtherText(translateIn('en')),
      ),
      { label: 'Le mystère', meta: 'Film' },
    );
  });

  it('links locally in the interface language, never to planb.academy', () => {
    assert.strictEqual(
      localHref('/tutorials/wallet', 'fr'),
      '/fr/tutorials/wallet',
    );
    assert.strictEqual(localHref('/', 'en'), '/en');
  });

  it('loads only the lists the course needs', () => {
    assert.deepStrictEqual(furtherNeeds(furtherLinks(course, [])), {
      books: true,
      movies: true,
      words: true,
    });
    assert.deepStrictEqual(
      furtherNeeds({
        tutorials: [],
        reading: [
          { path: '/resources/podcasts/x', text: null, kind: 'reading' },
        ],
        courses: [],
        glossary: [],
      }),
      { books: false, movies: false, words: false },
    );
  });
});

describe('go further: the app cards', () => {
  const SPARROW = 'c674e2ac-d46f-4c82-92a7-7d1b0e262f5d';
  const BOOK = '61dea136-f12b-4a19-bdb4-0272bca2ab30';
  const MOVIE = 'f48841f0-b9ab-4d44-96e7-84fd5b70e91c';
  const groups = furtherLinks(course, []);

  it('matches each cited page to what the app knows, one card per page', () => {
    const blocks = resolveFurther(groups, {
      courses: [{ id: OTHER.toUpperCase(), name: 'Autre cours' }],
      tutorials: [{ id: SPARROW, title: 'Sparrow Wallet' }],
      books: [
        { id: BOOK, language: 'en', title: 'The Book of Satoshi' },
        { id: BOOK, language: 'fr', title: 'Le livre de Satoshi' },
        { id: BOOK, language: 'de', title: 'Das Buch' },
      ],
      movies: [{ id: MOVIE, language: 'en', title: 'Le mystère' }],
      words: [
        { fileName: 'utxo', term: 'UTXO' },
        { fileName: 'Bitcoin', term: 'Bitcoin' },
      ],
      categories: ['wallet', 'node'],
      language: 'fr-FR',
    });
    assert.deepStrictEqual(
      blocks.tutorials.map((e) => e.type),
      ['category', 'tutorial'],
    );
    assert.deepStrictEqual(
      blocks.courses.map((e) => e.key),
      [`course:${OTHER}`],
      'the course and its chapter: one card',
    );
    assert.deepStrictEqual(
      blocks.reading.map((e) =>
        e.type === 'book'
          ? e.book.title
          : e.type === 'movie'
            ? e.movie.title
            : e.type,
      ),
      ['Le livre de Satoshi', 'Le mystère', 'link'],
      'the book in the interface language; the conference has no card',
    );
    assert.deepStrictEqual(
      blocks.glossary.map((e) =>
        e.type === 'word' ? e.word.term : e.type === 'link' ? e.item.path : '',
      ),
      ['Bitcoin', '/resources/glossary/private-key', 'UTXO'],
    );
  });

  it('falls back to plain links when the lists are missing', () => {
    const blocks = resolveFurther(groups, { language: 'en', categories: [] });
    for (const entries of Object.values(blocks)) {
      assert.ok(entries.every((e) => e.type === 'link'));
    }
    assert.deepStrictEqual(
      blocks.courses.map((e) => (e.type === 'link' ? e.item.path : '')),
      [
        `/courses/${OTHER}`,
        `/courses/${OTHER}/dbb8264a-7434-57e4-9d1b-fbd1bae37fdf`,
      ],
    );
    assert.ok(
      Object.values(blocks)
        .flat()
        .every(
          (e) => e.type !== 'link' || !e.item.path.includes('planb.academy'),
        ),
    );
  });

  it('a book in neither language: its first row; English before another language', () => {
    const blocks = resolveFurther(groups, {
      books: [
        { id: BOOK, language: 'de', title: 'Das Buch' },
        { id: BOOK, language: 'en', title: 'The Book' },
      ],
      language: 'it',
    });
    assert.strictEqual(
      blocks.reading[0].type === 'book' && blocks.reading[0].book.title,
      'The Book',
    );
  });
});

describe('go further: old links and the resources home', () => {
  const item = (path: string, text: string | null) => ({
    path,
    text,
    kind: 'reading' as const,
  });
  const groups = {
    tutorials: [],
    courses: [],
    glossary: [],
    reading: [
      item('/resources/books/28', 'Cryptoasset Inheritance Plan'),
      item('/resources', 'bibliothèque de ressources'),
      item('/resources/books', 'livres'),
    ],
  };
  const BOOK = '6d822fdb-7447-4764-9fb0-bbd2ce534169';

  it('finds a book whose old id the app no longer knows by its title', () => {
    const blocks = resolveFurther(groups, {
      books: [
        { id: BOOK, language: 'en', title: 'Cryptoasset Inheritance Planning' },
      ],
      language: 'fr',
      categories: [],
    });
    assert.deepStrictEqual(
      blocks.reading.map((e) => e.key),
      [`book:${BOOK}`],
    );
  });

  it('drops the resources home and whole lists, keeps an unknown book as a link', () => {
    const blocks = resolveFurther(groups, { language: 'fr', categories: [] });
    assert.deepStrictEqual(
      blocks.reading.map((e) => (e.type === 'link' ? e.item.path : e.type)),
      ['/resources/books/28'],
    );
  });

  it('matches titles loosely, never on a short or ambiguous label', () => {
    const rows = [
      { id: 'a', title: 'Cryptoasset Inheritance Planning' },
      { id: 'b', title: 'The Bitcoin Standard' },
      { id: 'c', title: 'The Bitcoin Standard (2nd edition)' },
    ];
    assert.strictEqual(
      byLooseTitle(rows, 'cryptoasset inheritance plan')?.id,
      'a',
    );
    assert.strictEqual(byLooseTitle(rows, 'Bitcoin'), undefined);
    assert.strictEqual(byLooseTitle(rows, 'The Bitcoin Standard'), undefined);
    assert.strictEqual(byLooseTitle(rows, null), undefined);
  });
});

describe('go further: the tab route', () => {
  it('opens only when the tab shows', () => {
    assertTabRouteGated(furtherFeature, course);
    assert.ok(tabRouteFile('further').includes('featureTabRoute(further,'));
  });
});
