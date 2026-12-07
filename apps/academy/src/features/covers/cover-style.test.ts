/// <reference types="mocha" />

import assert from 'node:assert';

import { DEFAULT_FEATURES } from '../../brands/schema.ts';
import { isCoverImage, usesBookCover } from './cover-style.ts';

describe('cover style', () => {
  it('keeps Plan ₿ Academy square cards by default', () => {
    assert.strictEqual(
      usesBookCover(
        '/cdn/resources/books/x/assets/cover.webp',
        DEFAULT_FEATURES,
      ),
      false,
    );
  });

  it('draws book-shaped covers when asked, for books and films only', () => {
    const book = { coverStyle: 'book' } as const;
    assert.ok(
      usesBookCover(
        '/cdn/resources/books/the-book/assets/cover.webp?c=1',
        book,
      ),
    );
    assert.ok(
      usesBookCover('resources/movies/satoshi/assets/thumbnail.webp', book),
    );
    assert.ok(!isCoverImage('/cdn/resources/podcasts/x/assets/thumbnail.webp'));
    assert.ok(!isCoverImage('/cdn/resources/channels/x/assets/thumbnail.webp'));
    assert.ok(!isCoverImage(null));
    assert.ok(!isCoverImage(''));
  });
});
