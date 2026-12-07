/**
 * The words of the added features live in the app's locale files
 * (`public/locales/<lang>.json`), under one namespace, one sub-object per
 * feature: `features.<feature>.<key>`. Only `en` and `fr` have them; i18next
 * falls back to English (`fallbackLng: 'en'`) for every other language.
 *
 * Each feature turns its keys into a typed text object (`bookText(t)`,
 * `diplomaText(t)`…) from a `Translate`: i18next's `t` in the app (see
 * `use-translate.ts`), `localeTranslate` over the JSON files in the tests
 * and the harnesses. The modules that draw a view or write a document take
 * that object and never import i18next.
 *
 * Plain TypeScript, no React: the unit tests import it as is.
 */

/** A locale key to its text, `{{name}}` values filled in, as i18next's `t`. */
export type Translate = (
  key: string,
  values?: Readonly<Record<string, string | number>>,
) => string;

/**
 * A text the view fills in itself (`{done} / {total}`): the key's text with
 * each named value left as a single-brace placeholder.
 */
export const placeholders = (
  t: Translate,
  key: string,
  ...names: readonly string[]
): string =>
  t(key, Object.fromEntries(names.map((name) => [name, `{${name}}`])));

/** `{key}` in a text, replaced: the other half of `placeholders`. */
export const fill = (
  template: string,
  values: Readonly<Record<string, string | number>>,
): string =>
  template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );

type Bundle = Readonly<Record<string, unknown>>;

const lookup = (bundle: Bundle | null | undefined, key: string) => {
  let node: unknown = bundle;
  for (const part of key.split('.')) {
    if (node === null || typeof node !== 'object') return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' && node !== '' ? node : undefined;
};

/**
 * A `Translate` over locale files already read (the language's, then the
 * fallbacks, English last), without i18next: for the tests and the static
 * harnesses. Interpolation as i18next's (`{{name}}`); a missing key gives
 * the key back.
 */
export const localeTranslate =
  (...bundles: readonly (Bundle | null | undefined)[]): Translate =>
  (key, values = {}) => {
    const found = bundles
      .map((bundle) => lookup(bundle, key))
      .find((text) => text !== undefined);
    if (found === undefined) return key;
    return found.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name: string) =>
      name in values ? String(values[name]) : match,
    );
  };
