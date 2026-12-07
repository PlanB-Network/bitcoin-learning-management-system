/// <reference types="mocha" />

import assert from 'node:assert';
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { MAX_SOURCES_BYTES } from './course-sources.js';
import { createSourcesFileCache } from './sources-file-cache.js';

describe('course sources: the file cache', () => {
  let dir: string;
  let reads: string[];
  const readText = (file: string) => {
    reads.push(path.basename(file));
    return readFile(file, 'utf8');
  };
  const write = (name: string, text: string, mtime: number) => {
    const file = path.join(dir, name);
    writeFileSync(file, text);
    utimesSync(file, mtime, mtime);
    return file;
  };

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'sources-cache-'));
    reads = [];
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('parses a file once per version (mtime and size)', async () => {
    const read = createSourcesFileCache({ readText });
    const file = write('a.yml', '- claim: one\n', 1_000);
    assert.deepStrictEqual(await read(file), [{ claim: 'one' }]);
    assert.deepStrictEqual(await read(file), [{ claim: 'one' }]);
    assert.deepStrictEqual(reads, ['a.yml']);

    // the sync rewrites it: read again
    write('a.yml', '- claim: two\n', 2_000);
    assert.deepStrictEqual(await read(file), [{ claim: 'two' }]);
    assert.deepStrictEqual(reads, ['a.yml', 'a.yml']);
  });

  it('gives null without a file, and for a file it cannot use', async () => {
    const read = createSourcesFileCache({ readText });
    assert.strictEqual(await read(path.join(dir, 'none.yml')), null);
    assert.strictEqual(await read(path.join(dir, 'none', 'x.yml')), null);
    assert.strictEqual(await read(dir), null);
    assert.strictEqual(await read(write('empty.yml', '', 1_000)), null);

    const broken = write('broken.yml', '- a: [\n', 1_000);
    const error = console.error;
    console.error = () => {};
    try {
      assert.strictEqual(await read(broken), null);
      assert.strictEqual(await read(broken), null);
    } finally {
      console.error = error;
    }
    // a broken version is parsed (and logged) once
    assert.deepStrictEqual(reads, ['empty.yml', 'broken.yml']);

    const big = write('big.yml', 'x'.repeat(MAX_SOURCES_BYTES + 1), 1_000);
    const warn = console.warn;
    console.warn = () => {};
    try {
      assert.strictEqual(await read(big), null);
    } finally {
      console.warn = warn;
    }
    assert.ok(!reads.includes('big.yml'), 'too big: never read');
  });

  it('keeps at most maxEntries files, dropping the least recently read', async () => {
    const read = createSourcesFileCache({ maxEntries: 2, readText });
    const a = write('a.yml', '- a\n', 1_000);
    const b = write('b.yml', '- b\n', 1_000);
    const c = write('c.yml', '- c\n', 1_000);
    await read(a);
    await read(b);
    await read(a); // a is now the most recent
    await read(c); // drops b
    await read(a);
    await read(b);
    assert.deepStrictEqual(reads, ['a.yml', 'b.yml', 'c.yml', 'b.yml']);
  });
});
