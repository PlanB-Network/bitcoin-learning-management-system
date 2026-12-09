/// <reference types="mocha" />

import assert from 'node:assert';

import { isCourseContentFile } from './course-files.js';

describe('isCourseContentFile', () => {
  it('keeps the files the sync reads today', () => {
    for (const path of [
      'courses/btc101/course.yml',
      'courses/btc101/fr.md',
      'courses/btc101/zh-Hans.md',
      'courses/btc101/sr-Latn.md',
      'courses/eco208/presentation.md',
    ]) {
      assert.strictEqual(isCourseContentFile(path), true, path);
    }
  });

  it('skips a data file a course tool added next to the language files', () => {
    for (const path of [
      'courses/btc101/podcast.yml',
      'courses/btc101/book.json',
      'courses/btc101/notes.txt',
    ]) {
      assert.strictEqual(isCourseContentFile(path), false, path);
    }
  });

  it('skips files in a subfolder the sync does not know', () => {
    for (const path of [
      'courses/btc101/podcast/ep1.md',
      'courses/btc101/games/quiz/index.yml',
    ]) {
      assert.strictEqual(isCourseContentFile(path), false, path);
    }
  });

  it('rejects paths outside a course folder', () => {
    assert.strictEqual(isCourseContentFile('courses/readme.md'), false);
    assert.strictEqual(isCourseContentFile('tutorials/wallet/fr.md'), false);
  });
});
