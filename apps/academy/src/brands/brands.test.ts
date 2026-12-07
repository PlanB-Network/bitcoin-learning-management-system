/// <reference types="mocha" />

import assert from 'node:assert';
import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { academy } from './academy.ts';
import { BRANDS, brandConfig, selectBrandId } from './registry.ts';
import { DEFAULT_FEATURES, defineBrand, resolveBrand } from './schema.ts';
import { SELECTED_BRAND } from './selected.ts';

const here = path.dirname(fileURLToPath(import.meta.url));

describe('academy config: defaults', () => {
  it('are Plan ₿ Academy: every section on, every added feature off', () => {
    for (const on of Object.values(DEFAULT_FEATURES.sections)) {
      assert.strictEqual(on, true);
    }
    assert.deepStrictEqual(DEFAULT_FEATURES.courseTabs, {
      overviewHome: false,
      last: [],
    });
    assert.strictEqual(DEFAULT_FEATURES.diploma, 'account');
    assert.strictEqual(DEFAULT_FEATURES.finalSteps, 'chapters');
    assert.strictEqual(DEFAULT_FEATURES.quoteStyle, 'planb');
    assert.strictEqual(DEFAULT_FEATURES.coverStyle, 'square');
    assert.strictEqual(DEFAULT_FEATURES.tutorialNav, 'back');
    const tabs = ['book', 'aiPack', 'sources', 'furtherReading'] as const;
    for (const tab of tabs) {
      assert.strictEqual(DEFAULT_FEATURES[tab], false, tab);
    }
    assert.deepStrictEqual(DEFAULT_FEATURES.simulatorOrigins, []);
    assert.strictEqual(DEFAULT_FEATURES.mentor, true);
  });

  it('fill in whatever a config leaves out, section by section', () => {
    const config = resolveBrand(
      't',
      defineBrand({
        identity: { siteName: 'T' },
        features: { aiPack: true, sections: { labs: false } },
      }),
    );
    assert.strictEqual(config.id, 't');
    assert.deepStrictEqual(config.identity, { siteName: 'T' });
    assert.deepStrictEqual(config.features, {
      ...DEFAULT_FEATURES,
      aiPack: true,
      sections: { ...DEFAULT_FEATURES.sections, labs: false },
    });
  });

  it('refuse a config they cannot read, naming the academy', () => {
    for (const [input, message] of [
      [{ features: { finalSteps: 'tabs' } }, /needs diploma "browser"/],
      [{ features: { simulatorOrigins: ['ftp://x'] } }, /not an origin/],
      [{ features: { simulatorOrigins: ['https://x/a'] } }, /not an origin/],
      [{ features: { aiAgent: true } }, /unknown feature "aiAgent"/],
      [{ features: { sections: { lab: false } } }, /unknown section "lab"/],
      [{ identity: { logos: {} } }, /unknown identity key "logos"/],
      [{ identity: { accent: 'blue' } }, /accent "blue" is not a #rrggbb/],
      [{ colors: {} }, /unknown key "colors"/],
    ] as const) {
      assert.throws(
        () => resolveBrand('t', input as never),
        (error: Error) =>
          error.message.startsWith('Academy "t" (src/brands/t/config.ts)') &&
          message.test(error.message),
        JSON.stringify(input),
      );
    }
  });
});

describe('academy registry', () => {
  it('lists every folder of src/brands that has a config, and only those', () => {
    const folders = readdirSync(here).filter(
      (name) =>
        statSync(path.join(here, name)).isDirectory() &&
        readdirSync(path.join(here, name)).includes('config.ts'),
    );
    assert.deepStrictEqual(Object.keys(BRANDS).sort(), folders.sort());
  });

  it('validates every academy', () => {
    for (const id of Object.keys(BRANDS)) {
      assert.strictEqual(brandConfig(id).id, id);
    }
  });

  it('has planb as upstream: no identity swapped, every default', () => {
    assert.deepStrictEqual(brandConfig('planb'), {
      id: 'planb',
      identity: {},
      features: DEFAULT_FEATURES,
    });
  });

  it('builds VITE_BRAND when set, else the selected academy', () => {
    assert.strictEqual(selectBrandId('planb'), 'planb');
    assert.strictEqual(selectBrandId(' planb '), 'planb');
    for (const unset of [undefined, '', '  ']) {
      assert.strictEqual(selectBrandId(unset), SELECTED_BRAND);
    }
    assert.ok(Object.hasOwn(BRANDS, SELECTED_BRAND), SELECTED_BRAND);
  });

  it('names the known academies for an unknown one', () => {
    for (const id of ['nope', 'toString', '__proto__']) {
      assert.throws(
        () => brandConfig(id),
        /Unknown academy .* Known: .*planb.*src\/brands\//,
      );
    }
  });

  it('is read by the app through `academy`, the selected academy resolved', () => {
    // outside Vite there is no VITE_BRAND: the checkout's selected academy
    assert.deepStrictEqual(academy, brandConfig(SELECTED_BRAND));
  });
});
