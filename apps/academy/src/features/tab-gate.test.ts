/// <reference types="mocha" />

import assert from 'node:assert';

import type { CourseResponse } from '@blms/types';
import { featureTabView } from './tab-gate.ts';
import type { Feature } from './types.ts';

const course = { id: 'c1', parts: [] } as unknown as CourseResponse;

// A tab that applies, or not.
const feature = (on: boolean): Feature => ({
  id: 'test',
  tab: {
    id: 'test',
    label: 'features.test.tab',
    path: 'test',
    appliesTo: () => on,
  },
});

describe('feature tab routes: gated like their tab', () => {
  it('wait for the course before deciding', () => {
    assert.equal(featureTabView(feature(true), null), 'loading');
    assert.equal(featureTabView(feature(true), undefined), 'loading');
  });

  it('open the page when the tab applies', () => {
    assert.equal(featureTabView(feature(true), course), 'page');
  });

  it('send back to the course when the tab does not apply', () => {
    assert.equal(featureTabView(feature(false), course), 'course-home');
    assert.equal(featureTabView({ id: 'no-tab' }, course), 'course-home');
  });
});
