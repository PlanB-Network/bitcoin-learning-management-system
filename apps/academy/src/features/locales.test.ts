/// <reference types="mocha" />

import assert from 'node:assert';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOCALES_DIR, readLocale } from './locales.fixture.ts';
import { localeTranslate, placeholders } from './text.ts';

const FEATURES_DIR = path.dirname(fileURLToPath(import.meta.url));

/** Every leaf of a locale object, as `a.b.c` → text. */
const leaves = (node: unknown, prefix = ''): Map<string, unknown> => {
  const out = new Map<string, unknown>();
  if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      const at = prefix ? `${prefix}.${key}` : key;
      if (value && typeof value === 'object') {
        for (const [k, v] of leaves(value, at)) out.set(k, v);
      } else {
        out.set(at, value);
      }
    }
  }
  return out;
};

const namespace = (lang: string) =>
  leaves(
    (readLocale(lang) as { features?: unknown } | null)?.features,
    'features',
  );

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) return sourceFiles(file);
    return /\.tsx?$/.test(name) && !/\.(test|fixture)\.ts$/.test(name)
      ? [file]
      : [];
  });

const interpolations = (text: unknown) =>
  [...String(text).matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort();

describe('feature locale keys', () => {
  const en = namespace('en');
  const fr = namespace('fr');

  it('en and fr hold the same keys under `features`, every one a text', () => {
    assert.ok(en.size > 0);
    assert.deepStrictEqual([...fr.keys()].sort(), [...en.keys()].sort());
    for (const [key, text] of [...en, ...fr]) {
      assert.ok(typeof text === 'string' && text !== '', key);
    }
  });

  it('en and fr fill in the same values', () => {
    for (const [key, text] of en) {
      assert.deepStrictEqual(
        interpolations(fr.get(key)),
        interpolations(text),
        key,
      );
    }
  });

  it('every key the features use exists in en and fr', () => {
    const used = new Set<string>();
    for (const file of sourceFiles(FEATURES_DIR)) {
      for (const m of readFileSync(file, 'utf8').matchAll(
        // `features.<feature>.<key>`
        /['"`](features\.[A-Za-z0-9]+\.[A-Za-z0-9.]+)['"`]/g,
      )) {
        used.add(m[1]);
      }
    }
    assert.ok(used.size > 0);
    const missing = [...used].filter((key) => !en.has(key) || !fr.has(key));
    assert.deepStrictEqual(missing, []);
  });

  it('no other language has the namespace: they fall back to English', () => {
    const others = readdirSync(LOCALES_DIR)
      .filter((name) => name.endsWith('.json'))
      .map((name) => name.slice(0, -5))
      .filter((lang) => lang !== 'en' && lang !== 'fr');
    assert.ok(others.length > 0);
    for (const lang of others) {
      assert.strictEqual(namespace(lang).size, 0, lang);
    }
  });
});

describe('localeTranslate', () => {
  const fr = { a: { b: 'Bonjour {{name}}', only: 'fr' } };
  const en = { a: { b: 'Hello {{name}}', c: 'English' } };
  const t = localeTranslate(fr, en);

  it('reads the language, then the fallback, then gives the key back', () => {
    assert.strictEqual(t('a.only'), 'fr');
    assert.strictEqual(t('a.c'), 'English');
    assert.strictEqual(t('a.missing'), 'a.missing');
  });

  it('fills values in as i18next does, or leaves placeholders', () => {
    assert.strictEqual(t('a.b', { name: 'Ada' }), 'Bonjour Ada');
    assert.strictEqual(placeholders(t, 'a.b', 'name'), 'Bonjour {name}');
  });
});
