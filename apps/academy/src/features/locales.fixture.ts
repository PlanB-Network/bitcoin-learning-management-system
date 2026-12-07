/**
 * Test fixture: the app's real locale files, read from disk, and a
 * `Translate` over them without i18next (the language's file, then the
 * English one, as `fallbackLng: 'en'`). For the tests only.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { localeTranslate, type Translate } from './text.ts';

/** `public/locales`, found above this file (also from a bundled copy). */
export const LOCALES_DIR = ((): string => {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  while (!existsSync(path.join(dir, 'public/locales/en.json'))) {
    const parent = path.dirname(dir);
    if (parent === dir) throw new Error('public/locales not found');
    dir = parent;
  }
  return path.join(dir, 'public/locales');
})();

export type Locale = Record<string, unknown>;

/** `public/locales/<lang>.json`, or null when the app has no such file. */
export const readLocale = (lang: string): Locale | null => {
  const file = path.join(LOCALES_DIR, `${lang}.json`);
  return existsSync(file)
    ? (JSON.parse(readFileSync(file, 'utf8')) as Locale)
    : null;
};

/**
 * The app's words in a language as i18next finds them (`load: 'all'`):
 * `fr-CH`, then `fr`, then English.
 */
export const translateIn = (lang: string): Translate =>
  localeTranslate(
    readLocale(lang),
    readLocale(lang.split('-')[0]),
    readLocale('en'),
  );

/** `getFeatureTabs`'s translator, as `get-tabs.tsx` gives it. */
export const translateKeyIn = (key: string, lang: string): string =>
  translateIn(lang)(key);
