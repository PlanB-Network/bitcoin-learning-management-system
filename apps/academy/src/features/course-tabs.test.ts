/// <reference types="mocha" />

import assert from 'node:assert';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { DEFAULT_FEATURES } from '../brands/schema.ts';
import { brandTabOrder } from './course-tabs.ts';

/** Overview first on the presentation page, credits closing the row. */
const HOME = { courseTabs: { overviewHome: true, last: ['credits'] } };
const CREDITS_LAST = { courseTabs: { overviewHome: false, last: ['credits'] } };

describe('brandTabOrder', () => {
  const tabs = [
    { href: '/courses/id/ch', id: 'courseChapter' },
    { href: '/courses/id/overview', id: 'overview' },
    { href: '/courses/id/credits', id: 'credits' },
  ];

  it('puts the overview first, on the presentation page', () => {
    const out = brandTabOrder(tabs, '/courses/name-id', HOME);
    assert.deepStrictEqual(
      out.map((tab) => tab.id),
      ['overview', 'courseChapter', 'credits'],
    );
    assert.strictEqual(out[0].href, '/courses/name-id');
  });

  it('leaves the tabs alone by default (Plan ₿) or without overview', () => {
    assert.deepStrictEqual(brandTabOrder(tabs, '/x', DEFAULT_FEATURES), tabs);
    assert.deepStrictEqual(brandTabOrder([tabs[0]], '/x', HOME), [tabs[0]]);
  });

  it('puts the credits last, after the feature tabs', () => {
    const withFeatures = [
      ...tabs,
      { href: '/courses/id/book', id: 'book' },
      { href: '/courses/id/pdf', id: 'pdf' },
    ];
    assert.deepStrictEqual(
      brandTabOrder(withFeatures, '/x', HOME).map((tab) => tab.id),
      ['overview', 'courseChapter', 'book', 'pdf', 'credits'],
    );
    // with the overview setting off, the credits still close the row
    assert.deepStrictEqual(
      brandTabOrder(withFeatures, '/x', CREDITS_LAST).map((tab) => tab.id),
      ['courseChapter', 'overview', 'book', 'pdf', 'credits'],
    );
    // a course without credits keeps its tabs
    assert.deepStrictEqual(
      brandTabOrder(
        withFeatures.filter((t) => t.id !== 'credits'),
        '/x',
        HOME,
      ).map((tab) => tab.id),
      ['overview', 'courseChapter', 'book', 'pdf'],
    );
  });
});

describe('course tab row', () => {
  it('goes through brandTabOrder after every tab is pushed', () => {
    const src = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      '..',
    );
    const code = readFileSync(
      path.join(
        src,
        'routes/$lang/_course/courses/$courseSlug/-utils/get-tabs.tsx',
      ),
      'utf8',
    );
    const order = code.search(/return brandTabOrder\(/);
    assert.ok(order > 0, 'get-tabs returns brandTabOrder(…)');
    assert.ok(code.lastIndexOf('tabs.push(') < order, 'no tab pushed after it');
  });
});

describe('course top bar', () => {
  const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const HELPER =
    'routes/$lang/_course/courses/$courseSlug/-utils/course-navbar.tsx';
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const file = path.join(dir, name);
      if (statSync(file).isDirectory()) return files(file);
      return name.endsWith('.tsx') ? [file] : [];
    });

  it('comes from courseNavbar on every page that shows the course tabs', () => {
    const pages = files(src).filter((file) =>
      readFileSync(file, 'utf8').includes('courseNavbar('),
    );
    // the presentation page (= overview tab), the chapter page, the tabs
    assert.ok(pages.length >= 8, String(pages.length));

    const stray = files(src)
      .map((file) => path.relative(src, file))
      .filter((file) => file !== HELPER)
      .filter((file) => {
        const code = readFileSync(path.join(src, file), 'utf8');
        return /<CourseTitle\b/.test(code) || /\bgetTabs\(course,/.test(code);
      });
    assert.deepStrictEqual(stray, []);
  });

  it('gets the same feature data on every page, not from render order', () => {
    // every call passes featureData, so the row is the same on every page
    const calls = files(src)
      .filter((file) => !file.endsWith(HELPER))
      .flatMap(
        (file) =>
          readFileSync(file, 'utf8').match(/\bcourseNavbar\([^)]*\)/g) ?? [],
      );
    assert.ok(calls.length >= 8, String(calls.length));
    assert.deepStrictEqual(
      calls.filter((call) => !/, featureData\)$/.test(call)),
      [],
    );
  });
});
