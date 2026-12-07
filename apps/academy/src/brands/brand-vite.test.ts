/// <reference types="mocha" />

import assert from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  brandDir,
  brandModule,
  brandPage,
  brandPlugin,
  brandSlot,
} from '../../brand.vite.ts';
import { accentCss } from './accent.ts';
import { BRANDS, brandConfig } from './registry.ts';
import type { Identity } from './schema.ts';

const academy = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

const PAGE =
  '<title>Plan ₿ Academy</title>' +
  '<link rel="icon" type="image/x-icon" href="/favicon.svg" />' +
  '<img loading="lazy" alt="Loading" data-loading-mark="boot" ' +
  'src="../../packages/ui/src/assets/icons/loading_pill.svg" />';

const FULL: Identity = {
  siteName: 'X',
  logo: { black: 'lb.svg', white: 'lw.svg' },
  favicon: 'fav.svg',
  loadingMark: { black: 'b.svg', orange: 'o.svg', boot: 'boot.svg' },
  progressMarker: { kind: 'line', color: '#123456' },
  dialogCorner: null,
  bookCover: {
    background: '#000',
    halo: '#f00',
    accent: '#0f0',
    text: '#fff',
    mark: 'mark.svg',
  },
};

describe('brand slot', () => {
  it('is the one brand module of @blms/ui', () => {
    assert.strictEqual(
      brandSlot('/repo/apps/academy'),
      '/repo/packages/ui/src/brand/brand.ts',
    );
  });

  it('holds the brand files for every slot the brand sets', () => {
    const code = brandModule(FULL, '/app', 'x');
    for (const name of ['lb', 'lw', 'fav', 'b', 'o', 'boot', 'mark']) {
      assert.ok(code.includes(`"/app/src/brands/x/${name}.svg"`), name);
    }
    assert.ok(code.includes('siteName: "X"'));
    assert.ok(
      code.includes('progressMarker: {"kind":"line","color":"#123456"}'),
    );
    assert.ok(code.includes('dialogCorner: null'));
    assert.ok(code.includes('bookCover: { background: "#000", halo: "#f00"'));
    assert.ok(!code.includes('planb.ts'), 'no Plan ₿ default left');
  });

  it('keeps the Plan ₿ value of every slot the brand leaves out', () => {
    const code = brandModule({ siteName: 'X' }, '/repo/apps/academy', 'x');
    assert.ok(
      code.includes(
        'import { logo as planb_logo, favicon as planb_favicon, loadingMark as planb_loadingMark, progressMarker as planb_progressMarker, dialogCorner as planb_dialogCorner, bookCover as planb_bookCover } from "/repo/packages/ui/src/brand/planb.ts";',
      ),
      code,
    );
    assert.ok(code.includes('logo: planb_logo'));
    assert.ok(code.includes('siteName: "X"'));
  });

  it('imports an image progress marker as a file', () => {
    const code = brandModule(
      { progressMarker: { kind: 'image', file: 'm.svg' } },
      '/app',
      'x',
    );
    assert.ok(
      code.includes('import brandFile0 from "/app/src/brands/x/m.svg"'),
    );
    assert.ok(
      code.includes("progressMarker: { kind: 'image', src: brandFile0 }"),
    );
  });
});

describe('brandPage', () => {
  it('puts the brand title, tab icon and boot mark in index.html', () => {
    const out = brandPage(PAGE, FULL, 'x');
    assert.ok(out.includes('<title>X</title>'));
    assert.ok(out.includes('href="./src/brands/x/fav.svg"'));
    assert.ok(out.includes('src="./src/brands/x/boot.svg"'));
    assert.ok(out.includes('alt="X"'));
    assert.ok(!out.includes('loading_pill') && !out.includes('/favicon.svg'));
  });

  it('recolours the orange scale with the accent, in the head', () => {
    const out = brandPage(`${PAGE}</head>`, { accent: '#0055aa' }, 'x');
    assert.ok(
      out.includes(
        `<style id="academy-accent">${accentCss('#0055aa')}</style>\n  </head>`,
      ),
    );
  });

  it('leaves the page as upstream wrote it when the brand sets nothing', () => {
    assert.strictEqual(brandPage(PAGE, {}, 'x'), PAGE);
  });

  it('refuses a page whose tag it cannot find', () => {
    assert.throws(
      () =>
        brandPage(
          '<img src="./pill.svg" />',
          { loadingMark: FULL.loadingMark },
          'x',
        ),
      /data-loading-mark/,
    );
    assert.throws(
      () => brandPage('<title>a</title>', { favicon: 'f.svg' }, 'x'),
      /icon/,
    );
  });
});

/** The files an identity names, relative to its academy's folder. */
const identityFiles = (identity: Identity): string[] =>
  [
    identity.logo?.black,
    identity.logo?.white,
    identity.favicon,
    identity.loadingMark?.black,
    identity.loadingMark?.orange,
    identity.loadingMark?.boot,
    identity.progressMarker?.kind === 'image'
      ? identity.progressMarker.file
      : undefined,
    identity.dialogCorner ?? undefined,
    identity.bookCover?.mark,
  ].filter((file): file is string => Boolean(file));

describe('every academy', () => {
  const page = readFileSync(path.join(academy, 'index.html'), 'utf8');

  for (const id of Object.keys(BRANDS)) {
    it(`${id}: its files exist and brand the real index.html`, () => {
      const { identity } = brandConfig(id);
      for (const file of identityFiles(identity)) {
        assert.ok(existsSync(path.join(brandDir(academy, id), file)), file);
      }
      const code = brandModule(identity, academy, id);
      assert.match(code, /^export const brand = \{ siteName: /m);
      const out = brandPage(page, identity, id);
      if (identity.siteName !== undefined) {
        assert.ok(out.includes(`<title>${identity.siteName}</title>`));
      }
    });
  }

  it('planb: Plan ₿ Academy as upstream wrote it, nothing swapped', () => {
    const { identity } = brandConfig('planb');
    assert.deepStrictEqual(identity, {});
    assert.strictEqual(brandPage(page, identity, 'planb'), page);
    const code = brandModule(identity, academy, 'planb');
    assert.ok(!code.includes('brandFile'), code);
  });
});

describe('brandPlugin', () => {
  type Hooks = {
    configResolved: (config: { env: Record<string, unknown> }) => void;
    load: (id: string) => string | null;
  };
  const plugin = () => brandPlugin(academy) as unknown as Hooks;
  const slot = brandSlot(academy);

  it('builds the academy VITE_BRAND names', () => {
    const p = plugin();
    p.configResolved({ env: { VITE_BRAND: 'planb' } });
    assert.ok(!(p.load(slot) ?? '').includes('brandFile'));
    assert.strictEqual(p.load('/other.ts'), null);
  });

  it('stops on an unknown academy, naming the known ones', () => {
    assert.throws(
      () => plugin().configResolved({ env: { VITE_BRAND: 'nope' } }),
      /Unknown academy "nope".*Known: .*planb/,
    );
  });
});
