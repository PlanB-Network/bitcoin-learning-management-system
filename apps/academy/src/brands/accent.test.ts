/// <reference types="mocha" />

import assert from 'node:assert';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { accentCss, accentHsl, accentScale, isAccent } from './accent.ts';

const here = path.dirname(fileURLToPath(import.meta.url));

/** Plan ₿'s orange scale, as the UI's theme declares it. */
const planbScale = (): Record<string, string> => {
  const css = readFileSync(
    path.join(here, '../../../../packages/ui/src/styles/global.css'),
    'utf8',
  );
  return Object.fromEntries(
    [...css.matchAll(/--color-orange-(\d+):\s*(#[0-9a-f]{6});/gi)].map(
      ([, shade, hex]) => [shade, hex.toLowerCase()],
    ),
  );
};

const distance = (a: string, b: string): number =>
  Math.max(
    ...[1, 3, 5].map((i) =>
      Math.abs(
        Number.parseInt(a.slice(i, i + 2), 16) -
          Number.parseInt(b.slice(i, i + 2), 16),
      ),
    ),
  );

describe('accent colour', () => {
  it('accepts #rrggbb only', () => {
    assert.ok(isAccent('#0055AA'));
    for (const bad of ['blue', '#05a', '0055aa', '#0055aa80', 12]) {
      assert.ok(!isAccent(bad), String(bad));
    }
    assert.throws(() => accentScale('blue'), /not #rrggbb/);
  });

  it("gives Plan ₿'s orange scale back from #ff5c00, every shade", () => {
    const planb = planbScale();
    const ours = accentScale('#ff5c00');
    assert.deepStrictEqual(Object.keys(ours).sort(), Object.keys(planb).sort());
    for (const [shade, hex] of Object.entries(planb)) {
      assert.ok(
        distance(ours[shade], hex) <= 2,
        `${shade}: ${ours[shade]} vs ${hex}`,
      );
    }
  });

  it('keeps the accent itself as shade 500, lighter above, darker below', () => {
    const scale = accentScale('#0055aa');
    assert.strictEqual(scale['500'], '#0055aa');
    assert.strictEqual(scale['50'].length, 7);
    const sum = (hex: string) =>
      [1, 3, 5].reduce(
        (s, i) => s + Number.parseInt(hex.slice(i, i + 2), 16),
        0,
      );
    const shades = Object.keys(scale);
    for (let i = 1; i < shades.length; i += 1) {
      assert.ok(
        sum(scale[shades[i]]) < sum(scale[shades[i - 1]]),
        `${shades[i]} is not darker than ${shades[i - 1]}`,
      );
    }
  });

  it("writes shadcn's --primary as Plan ₿ does for #ff5c00", () => {
    assert.strictEqual(accentHsl('#ff5c00'), '21.6, 100%, 50%');
    assert.strictEqual(accentHsl('#0055aa'), '210, 100%, 33.3%');
  });

  it('writes one rule over the theme variables, light and dark', () => {
    const css = accentCss('#0055aa');
    assert.match(css, /^:root,\.dark\{--color-orange-50:#[0-9a-f]{6};/);
    assert.ok(css.endsWith(`--primary:${accentHsl('#0055aa')}}`));
    assert.ok(css.includes('--color-orange-500:#0055aa'));
    assert.strictEqual(css.match(/--color-orange-/g)?.length, 12);
  });
});

/**
 * Guard: the UI draws Plan ₿'s orange through the theme
 * (`var(--color-orange-500)`, `*-orange-*` classes), so an academy's accent
 * reaches it. The files below write it out, and why.
 */
const ORANGE_WRITTEN_OUT = [
  'packages/ui/src/brand/', // Plan ₿'s identity, the default of every slot
  'packages/ui/src/stories/', // the design system's own catalogue
  'apps/academy/src/brands/', // the academies' configs and the accent itself
  'apps/academy/src/features/book/book/', // the book is the PDF tool's book, cover aside
  'apps/academy/src/features/quotes/quote-style.ts', // its documented fallback
  'apps/academy/src/routes/$lang/events/-components/events-map.tsx', // a map marker image
  'apps/academy/src/routes/$lang/dashboard/administration/careers.tsx', // a printed document
];

const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) {
      return name === 'node_modules' ? [] : sources(file);
    }
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [file] : [];
  });

describe('accent guard', () => {
  it("no screen writes Plan ₿'s orange out in full", () => {
    const repo = path.resolve(here, '../../../..');
    const stray = ['apps/academy/src', 'packages/ui/src']
      .flatMap((dir) => sources(path.join(repo, dir)))
      .map((file) => path.relative(repo, file).split(path.sep).join('/'))
      .filter((file) => !ORANGE_WRITTEN_OUT.some((ok) => file.startsWith(ok)))
      .filter((file) =>
        /#ff5c00/i.test(readFileSync(path.join(repo, file), 'utf8')),
      );
    assert.deepStrictEqual(stray, []);
  });
});
