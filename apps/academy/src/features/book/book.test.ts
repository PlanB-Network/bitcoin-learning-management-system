/// <reference types="mocha" />

import assert from 'node:assert';

import type { CourseResponse } from '@blms/types';
import { translateIn, translateKeyIn } from '../locales.fixture.ts';
import { getFeatureTabs } from '../registry.ts';
import { assertTabRouteGated, tabRouteFile } from '../tab-gate.fixture.ts';
import {
  bookFeature,
  bookParts,
  bookText,
  courseImageUrl,
  hasBook,
  reviewChapterId,
} from './book.ts';

const chapter = (
  chapterId: string,
  chapterIndex: number,
  rawContent: string,
  flags: Record<string, boolean> = {},
) => ({
  chapterId,
  chapterIndex,
  title: `Title ${chapterId}`,
  rawContent,
  isCourseReview: false,
  isCourseExam: false,
  isSingleTrialExam: false,
  isCourseConclusion: false,
  ...flags,
});

const course = {
  id: 'uuid-1',
  parts: [
    {
      partId: 'p2',
      partIndex: 2,
      title: 'End',
      chapters: [
        chapter('review', 1, '', { isCourseReview: true }),
        chapter('exam', 2, 'x', { isCourseExam: true }),
        chapter('conclusion', 3, '', { isCourseConclusion: true }),
      ],
    },
    {
      partId: 'p1',
      partIndex: 1,
      title: 'Start',
      chapters: [
        chapter('b', 2, 'Second\n\n:::video id=abc:::\n\nmore'),
        chapter('a', 1, 'First'),
        chapter('blank', 3, '  \nhttps://example.com/only-a-link\n'),
      ],
    },
  ],
} as unknown as CourseResponse;

describe('bookParts', () => {
  it('gives the tool its parts and chapters, in course order and cleaned', () => {
    assert.deepStrictEqual(bookParts(course), [
      {
        title: 'Start',
        partId: 'p1',
        chapters: [
          { title: 'Title a', chapterId: 'a', content: 'First' },
          { title: 'Title b', chapterId: 'b', content: 'Second\n\nmore' },
        ],
      },
    ]);
  });

  it('copes with a course not loaded or without parts', () => {
    assert.deepStrictEqual(bookParts(null), []);
    assert.deepStrictEqual(bookParts({} as CourseResponse), []);
  });

  it('finds the review chapter for the last page', () => {
    assert.strictEqual(reviewChapterId(course), 'review');
    assert.strictEqual(reviewChapterId(null), null);
  });
});

describe('book tab', () => {
  // the tab as an academy that turns the book on has it, whatever the
  // academy this checkout builds
  const bookOn = bookFeature({ book: true });

  it('its route opens only when the tab shows', () => {
    assertTabRouteGated(bookFeature, course);
    assert.ok(tabRouteFile('book').includes('featureTabRoute(book,'));
  });

  it('shows only for a course with something to read', () => {
    assert.strictEqual(hasBook(course), true);
    const empty = { parts: [] } as unknown as CourseResponse;
    assert.strictEqual(hasBook(empty), false);
    assert.deepStrictEqual(getFeatureTabs(course, [bookOn]), [
      { id: 'book', label: 'features.book.tab', href: '/courses/uuid-1/book' },
    ]);
  });

  it('is named in the interface language, not the course language', () => {
    // the key is left to the navbar, which translates it in the interface
    const key = getFeatureTabs(course, [bookOn], undefined, translateKeyIn)[0]
      .label;
    const label = (ui: string) => translateIn(ui)(key);
    assert.strictEqual(label('fr'), 'Livre');
    assert.strictEqual(label('en'), 'Book');
    assert.strictEqual(label('de'), 'Book');
    assert.strictEqual(label('fr-CH'), 'Livre');
  });
});

describe('courseImageUrl', () => {
  it('finds a chapter image where the chapter page does', () => {
    const url = courseImageUrl('https://cdn.example/courses/btc101');
    assert.strictEqual(
      url('assets/fr/001.webp'),
      'https://cdn.example/courses/btc101/assets/fr/001.webp',
    );
    assert.strictEqual(
      url('https://x.example/a.png'),
      'https://x.example/a.png',
    );
  });
});

describe('bookText', () => {
  it('speaks French to French readers, English otherwise', () => {
    assert.strictEqual(
      bookText(translateIn('fr')).download,
      'Télécharger le PDF',
    );
    assert.strictEqual(bookText(translateIn('en')).download, 'Save as PDF');
    assert.strictEqual(bookText(translateIn('xx')).download, 'Save as PDF');
  });
});
