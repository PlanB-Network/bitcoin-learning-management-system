/// <reference types="mocha" />

import assert from 'node:assert';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * UI is written in React: no HTML strings in a shadow
 * root, no injected markup. Only a document made for print or PDF may be
 * generated HTML, and only in the files listed here.
 */
const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, '..');

/** Printable documents, relative to `apps/academy/src`, and why they may hold HTML. */
const PRINTABLE_DOCUMENTS: Readonly<Record<string, string>> = {
  // the book's A4 sheets, cut by the paginator, in a shadow root of their own
  'features/book/book/sheets.ts': 'the book on screen',
  // the print window of the book: the same pages, one document
  'features/book/book/print.ts': 'the book printed',
  // the self-issued certificate: shown in a shadow root, printed from a frame
  'features/diploma/certificate.ts': 'the certificate',
};

const FORBIDDEN =
  /\b(attachShadow|innerHTML|outerHTML|insertAdjacentHTML|dangerouslySetInnerHTML)\b/;

const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) return sources(file);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [file] : [];
  });

describe('feature UI is React', () => {
  const files = ['features', 'brands'].flatMap((dir) =>
    sources(path.join(src, dir)),
  );

  it('injects no HTML outside the printable documents', () => {
    const stray = files
      .map((file) => path.relative(src, file).split(path.sep).join('/'))
      .filter((file) => !(file in PRINTABLE_DOCUMENTS))
      .flatMap((file) => {
        const lines = readFileSync(path.join(src, file), 'utf8').split('\n');
        return lines.flatMap((line, i) =>
          FORBIDDEN.test(line)
            ? [`${file}:${i + 1}: ${line.match(FORBIDDEN)?.[1]}`]
            : [],
        );
      });
    assert.deepStrictEqual(
      stray,
      [],
      'UI is written in React; only printable documents may be HTML (see the allow-list in this test).',
    );
  });

  it('lists only printable documents that exist', () => {
    const known = new Set(
      files.map((file) => path.relative(src, file).split(path.sep).join('/')),
    );
    assert.deepStrictEqual(
      Object.keys(PRINTABLE_DOCUMENTS).filter((file) => !known.has(file)),
      [],
    );
  });
});
