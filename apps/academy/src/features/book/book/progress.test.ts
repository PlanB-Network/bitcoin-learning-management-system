/// <reference types="mocha" />

import assert from 'node:assert';

import {
  createProgress,
  DEFAULT_WEIGHTS,
  overall,
  type ProgressStep,
  stageLine,
} from './progress.ts';

const close = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

describe('progress weighting', () => {
  it('lays the stages end to end by their weights', () => {
    close(overall('html', 0, 10), 0);
    close(overall('html', 10, 10), DEFAULT_WEIGHTS.html);
    close(overall('images', 0, 80), DEFAULT_WEIGHTS.html);
    close(
      overall('images', 40, 80),
      DEFAULT_WEIGHTS.html + DEFAULT_WEIGHTS.images / 2,
    );
    close(overall('pages', 5, 5), 1);
  });

  it('counts a stage with nothing to do as done', () => {
    close(
      overall('images', 0, 0),
      DEFAULT_WEIGHTS.html + DEFAULT_WEIGHTS.images,
    );
  });

  it('normalises weights that do not add up to one', () => {
    close(overall('images', 1, 1, { html: 1, images: 2, pages: 1 }), 0.75);
  });

  it('never goes back, even when a stage reports less', () => {
    const seen: number[] = [];
    const bar = createProgress((step: ProgressStep) => seen.push(step.value));
    bar.report('html', 4, 4);
    bar.report('images', 10, 20);
    bar.report('images', 5, 20); // an image counted twice, a late event
    bar.report('html', 1, 4); // a stage reported out of order
    bar.report('pages', 3, 10);
    for (let i = 1; i < seen.length; i++) assert.ok(seen[i] >= seen[i - 1]);
    close(bar.value, overall('pages', 3, 10));
  });

  it('gives a book without images the rest of the bar for its layout', () => {
    const bar = createProgress(() => {});
    bar.report('html', 10, 10);
    const after = bar.value;
    bar.replan({ images: 0 });
    bar.report('images', 0, 0);
    close(bar.value, after);
    bar.report('pages', 1, 2);
    close(bar.value, after + (1 - after) / 2);
    bar.report('pages', 2, 2);
    close(bar.value, 1);
  });

  it('ends at exactly 1', () => {
    const bar = createProgress(() => {});
    bar.report('pages', 7, 7);
    close(bar.value, 1);
  });

  it('fills the stage line', () => {
    assert.strictEqual(
      stageLine('Images {done} / {total}', { done: 34, total: 85 }),
      'Images 34 / 85',
    );
    assert.strictEqual(
      stageLine('Layout: {pages} pages', { pages: 40 }),
      'Layout: 40 pages',
    );
  });
});
