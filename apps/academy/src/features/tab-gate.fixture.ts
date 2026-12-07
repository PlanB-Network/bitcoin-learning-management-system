/**
 * For each feature's tests: its tab route is gated like its tab
 * (`featureTabView`), and its route file goes through `featureTabRoute`.
 */
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import type { CourseResponse } from '@blms/types';
import type { Features } from '../brands/schema.ts';
import { ALL_ON, PLANB } from './features.fixture.ts';
import { featureTabView } from './tab-gate.ts';
import type { Feature } from './types.ts';

const ROUTES = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../routes/$lang/_course/courses/$courseSlug/_$courseSlug',
);

/** The source of a course tab route (`_$courseSlug/<name>.tsx`). */
export const tabRouteFile = (name: string): string =>
  readFileSync(path.join(ROUTES, `${name}.tsx`), 'utf8');

const EMPTY = { id: 'c-empty', parts: [] } as unknown as CourseResponse;

/**
 * `course` has what the tab needs. With the option on: the page; off
 * (Plan ₿ defaults) or on a course without the data: back to the course;
 * before the course loads: wait.
 */
export const assertTabRouteGated = (
  feature: (features: Features) => Feature,
  course: CourseResponse,
) => {
  assert.equal(featureTabView(feature(ALL_ON), course), 'page');
  assert.equal(featureTabView(feature(PLANB), course), 'course-home');
  assert.equal(featureTabView(feature(ALL_ON), EMPTY), 'course-home');
  assert.equal(featureTabView(feature(ALL_ON), null), 'loading');
  assert.equal(featureTabView(feature(PLANB), undefined), 'loading');
};
