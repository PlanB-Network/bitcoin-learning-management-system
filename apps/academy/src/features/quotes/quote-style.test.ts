/// <reference types="mocha" />

import assert from 'node:assert';

import { BRANDS, brandConfig } from '../../brands/registry.ts';
import { bookQuoteStyle, quoteAccent } from './quote-style.ts';

describe('quote style', () => {
  it('takes Plan ₿’s orange for an academy without a book cover', () => {
    assert.strictEqual(quoteAccent({}), '#ff5c00');
  });

  it('takes the academy colour when there is no book cover', () => {
    assert.strictEqual(quoteAccent({ accent: '#1f6feb' }), '#1f6feb');
  });

  for (const id of Object.keys(BRANDS)) {
    it(`takes the book cover accent of academy ${id}`, () => {
      const { identity } = brandConfig(id);
      assert.strictEqual(
        quoteAccent(identity),
        identity.bookCover?.accent ?? identity.accent ?? '#ff5c00',
      );
    });
  }

  it('draws the book quote: bar, padding, tint, #444 italic, left', () => {
    const light = bookQuoteStyle('light', '#ff5c00');
    assert.strictEqual(light.borderLeft, '4px solid #ff5c00');
    assert.strictEqual(light.padding, '10px 16px');
    assert.strictEqual(
      light.background,
      'color-mix(in srgb, #ff5c00 5%, #ffffff)',
    );
    assert.strictEqual(light.color, '#444444');
    assert.strictEqual(light.fontStyle, 'italic');
    assert.strictEqual(light.textAlign, 'left');
  });

  it('stays readable on a dark page: deeper tint, light text, same bar', () => {
    const dark = bookQuoteStyle('dark', '#123456');
    assert.strictEqual(dark.borderLeft, '4px solid #123456');
    assert.strictEqual(
      dark.background,
      'color-mix(in srgb, #123456 16%, #1a1a1a)',
    );
    assert.strictEqual(dark.color, '#e5e5e5');
  });
});
