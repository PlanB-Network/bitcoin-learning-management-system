/// <reference types="mocha" />

import assert from 'node:assert';

import { wantsDevtools } from './devtools.ts';

describe('devtools opt-in', () => {
  it('stays hidden without an opt-in, even in development', () => {
    assert.strictEqual(
      wantsDevtools({ DEV: true, MODE: 'development' }, ''),
      false,
    );
    assert.strictEqual(wantsDevtools({}, '?tab=book'), false);
    assert.strictEqual(wantsDevtools({ VITE_SHOW_DEVTOOLS: '0' }, ''), false);
  });

  it('shows with VITE_SHOW_DEVTOOLS=1 or ?devtools', () => {
    assert.strictEqual(wantsDevtools({ VITE_SHOW_DEVTOOLS: '1' }, ''), true);
    assert.strictEqual(wantsDevtools({}, '?devtools'), true);
    assert.strictEqual(wantsDevtools({}, '?a=1&devtools=1'), true);
  });
});
