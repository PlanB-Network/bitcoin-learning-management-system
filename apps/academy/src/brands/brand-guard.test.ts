/// <reference types="mocha" />

/**
 * Guard: every visual identity slot of the LMS (logo, tab icon, loading
 * mark, progress marker, dialog corner) comes from ONE module, the `brand`
 * of `@blms/ui` (`packages/ui/src/brand/`, filled from the academy's
 * config by `brand.vite.ts`). This test fails as soon as a file of `apps/academy/src`
 * or `packages/ui/src` imports a logo, favicon, pill, spinner or loader
 * asset outside it, or draws a loading visual of its own.
 */

import assert from 'node:assert';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const academy = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);
const repo = path.resolve(academy, '../..');
/** The slot itself: the upstream module and the academies that fill it. */
const SLOT = ['packages/ui/src/brand/', 'apps/academy/src/brands/'];

/** Identity-looking assets that are content, not the LMS's identity, and why. */
const NOT_IDENTITY = [
  /plan_b_labs_logo/, // the Plan ₿ Labs page shows its own logo
];

const IDENTITY_ASSET =
  /['"(]([^'"()\s]*\/)?[^'"()/\s]*(spinner|loader|loading|pill|favicon|pba-horizontal)[^'"()/\s]*\.(svg|gif|png|webp|apng|ico|json|lottie|webm)(\?[^'"()\s]*)?['")]/gi;
// Any file of a logo folder or a brand's logo (a bare `logo.webp` is a
// project's or podcast's logo from the CDN: content).
const LOGO_ASSET =
  /['"(][^'"()\s]*(assets\/logo\/|brands?\/[^'"()\s]*logo)[^'"()\s]*\.(svg|png|webp|ico)(\?[^'"()\s]*)?['")]/gi;
const LOADING_ICON =
  /import\s*\{([^}]*)\}\s*from\s*['"]react-icons\/[\w-]+['"]/g;
const LOADING_PACKAGE =
  /from\s*['"](lottie[\w-]*|@lottiefiles\/[\w-]+|react-spinners|react-loader-spinner|react-loading[\w-]*)['"]/g;
const SPIN =
  /\banimate-spin\b|@keyframes\s+(?!Toastify__)[\w-]*spin|animation:[^;]*\b(?!Toastify__)[\w-]*spin\b/g;
// The tags of index.html the brand fills (`brandPage` in brand.vite.ts).
const BOOT_MARK = /<img\b[^>]*\bdata-loading-mark="boot"[^>]*>/;
const TAB_ICON = /<link\b[^>]*\brel="icon"[^>]*>/;
const TEXT_FALLBACK = /fallback=\{\s*<\w+[^>]*>\s*Loading/g;

/** The identity visuals a source draws outside the slot, as short reasons. */
export const strayIdentity = (source: string): string[] => {
  const found: string[] = [];
  for (const m of [
    ...source.matchAll(IDENTITY_ASSET),
    ...source.matchAll(LOGO_ASSET),
  ]) {
    if (!NOT_IDENTITY.some((re) => re.test(m[0]))) found.push(`asset ${m[0]}`);
  }
  for (const m of source.matchAll(LOADING_ICON)) {
    for (const name of m[1].split(',').map((n) => n.trim())) {
      if (/Loader|Loading|Spinner/i.test(name)) found.push(`icon ${name}`);
    }
  }
  for (const m of source.matchAll(LOADING_PACKAGE))
    found.push(`package ${m[1]}`);
  for (const m of source.matchAll(SPIN)) found.push(`spin ${m[0]}`);
  for (const m of source.matchAll(TEXT_FALLBACK))
    found.push(`text fallback ${m[0]}`);
  return found;
};

const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory())
      return name === 'node_modules' ? [] : sources(file);
    return /\.(tsx?|mjs|js|css|html)$/.test(name) && !name.endsWith('.gen.ts')
      ? [file]
      : [];
  });

describe('brand guard', () => {
  it('catches what used to slip past the brand', () => {
    for (const sample of [
      "import PlanBLogo from '#src/assets/logo/pba-horizontal-black.svg?react';",
      "import faviconDev from '#src/assets/logo/favicon-dev.svg';",
      "import OrangePill from '#src/assets/icons/orange_pill_color.svg';",
      "import CroppedPill from '#src/assets/icons/cropped_pill.svg';",
      "import logo from '../../../brand/logo-black.svg?raw';",
      "import logo from '../../../brands/x/assets/logo-black.svg?raw';",
      "import School from '#src/assets/logo/planb_school.svg';",
      "import OrangePill from '#src/assets/icons/loading_pill.svg';",
      "import spinner from '#src/assets/icons/spinner.svg';",
      "import black from '../assets/icons/spinner_black.svg?url';",
      "import { FiDownload, FiLoader } from 'react-icons/fi';",
      "import {\n  BiExpand,\n  BiLoaderAlt,\n} from 'react-icons/bi';",
      '<div className="animate-spin rounded-full h-8 w-8" />',
      '.lv-spinner { animation: lv-spin 0.8s linear infinite; }',
      '@keyframes spin { to { transform: rotate(360deg); } }',
      '<Suspense fallback={<div>Loading...</div>}>',
      "import Lottie from 'lottie-react';",
    ]) {
      assert.ok(strayIdentity(sample).length > 0, sample);
    }
  });

  it('lets the slot users and page content through', () => {
    for (const sample of [
      "import { BrandLogo, InlineLoader, Loader, ProgressMarker } from '@blms/ui';",
      "<Suspense fallback={<Loader size={'s'} />}>",
      "import PlanBLabsLogo from '#src/assets/logo/plan_b_labs_logo_horizontal.svg';",
      // biome-ignore lint/suspicious/noTemplateCurlyInString: a source sample, the placeholder is the text searched for
      'src={cdnUrl(`projects/${id}/logo.webp`)}',
      "import { TbDownload, TbFileUpload, TbReload } from 'react-icons/tb';",
      '.Toastify__spinner { animation: Toastify__spin 0.65s linear infinite; }',
    ]) {
      assert.deepStrictEqual(strayIdentity(sample), [], sample);
    }
  });

  it('finds no identity visual outside the slot', () => {
    const stray = [
      ...sources(path.join(academy, 'src')),
      ...sources(path.join(repo, 'packages/ui/src')),
      path.join(academy, 'index.html'),
    ]
      .map((file) => path.relative(repo, file))
      .filter((file) => !SLOT.some((slot) => file.startsWith(slot)))
      .flatMap((file) =>
        strayIdentity(
          // index.html's boot mark and tab icon are the slot's, set by the brand.
          readFileSync(path.join(repo, file), 'utf8')
            .replace(BOOT_MARK, '')
            .replace(TAB_ICON, ''),
        ).map((reason) => `${file}: ${reason}`),
      );
    assert.deepStrictEqual(stray, []);
  });

  it('marks the boot screen of index.html for the brand', () => {
    const html = readFileSync(path.join(academy, 'index.html'), 'utf8');
    const images = html.match(/<img\b[^>]*>/g) ?? [];
    assert.strictEqual(images.length, 1);
    assert.match(images[0], /data-loading-mark="boot"/);
  });
});
