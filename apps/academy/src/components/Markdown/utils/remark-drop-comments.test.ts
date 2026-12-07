/// <reference types="mocha" />

import assert from 'node:assert';

import { isHtmlComment, remarkDropComments } from './remark-drop-comments.ts';

describe('remarkDropComments', () => {
  it('drops block and inline comments', () => {
    const tree = {
      type: 'root',
      children: [
        { type: 'html', value: '<!-- quiz id=3 -->' },
        {
          type: 'paragraph',
          children: [
            { type: 'text', value: 'Before ' },
            { type: 'html', value: '<!-- note -->' },
            { type: 'text', value: ' after' },
          ],
        },
      ],
    };

    remarkDropComments()(tree);

    assert.strictEqual(tree.children.length, 1);
    assert.strictEqual(tree.children[0].children?.length, 2);
  });

  it('keeps any other raw HTML', () => {
    for (const value of ['<txid>', '<br>', '<div>x</div>', '<!-- open']) {
      assert.strictEqual(isHtmlComment({ type: 'html', value }), false, value);
    }
  });

  it('keeps text that only looks like a comment', () => {
    assert.strictEqual(
      isHtmlComment({ type: 'text', value: '<!-- x -->' }),
      false,
    );
  });
});
