/// <reference types="mocha" />

import assert from 'node:assert';

import { activeSubcategory } from './tutorial-nav.ts';

const slug = (name: string) => name.toLowerCase().replace(/\s+/g, '-');

describe('tutorial nav', () => {
  it('finds the subcategory a tutorial URL names, slugged or not', () => {
    const subs = ['mobile', 'desktop', 'hardware', 'backup'];
    assert.strictEqual(activeSubcategory(subs, 'mobile', slug), 'mobile');
    assert.strictEqual(
      activeSubcategory(['data', 'operating system'], 'operating-system', slug),
      'operating system',
    );
    assert.strictEqual(activeSubcategory(subs, 'pool', slug), undefined);
    assert.strictEqual(activeSubcategory(subs, '', slug), undefined);
  });
});
