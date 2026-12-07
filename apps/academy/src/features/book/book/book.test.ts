/// <reference types="mocha" />

import assert from 'node:assert';

import { translateIn } from '../../locales.fixture.ts';
import {
  blankSide,
  centredBand,
  counterLabel,
  fitScale,
  frameOf,
  keyTurn,
  nextPage,
  prevPage,
  readerView,
  showsTwoPages,
  swipeDirection,
  tapTurn,
  viewOf,
} from './flip.ts';
import { generateBook } from './generate.ts';
import { bookWords, t } from './i18n.ts';
import {
  cleanContent,
  contentRepoImageUrl,
  parseCourseMarkdown,
  renderMarkdown,
  wrapImages,
} from './markdown.ts';
import { escapeHtml, formatCourseCode } from './utils.ts';

describe('flip: facing pages', () => {
  it('puts the cover alone on the right, then pairs 2–3, 4–5…', () => {
    assert.deepStrictEqual(viewOf(1, 10, true), [null, 1]);
    assert.deepStrictEqual(viewOf(2, 10, true), [2, 3]);
    assert.deepStrictEqual(viewOf(3, 10, true), [2, 3]);
    assert.deepStrictEqual(viewOf(10, 10, true), [10, null]);
    assert.deepStrictEqual(viewOf(9, 9, true), [8, 9]);
  });

  it('turns one view at a time and stops at both ends', () => {
    assert.strictEqual(nextPage(1, 10, true), 2);
    assert.strictEqual(nextPage(2, 10, true), 4);
    assert.strictEqual(nextPage(10, 10, true), 10);
    assert.strictEqual(prevPage(4, 10, true), 2);
    assert.strictEqual(prevPage(2, 10, true), 1);
    assert.strictEqual(prevPage(1, 10, true), 1);
  });

  it('turns page by page when one page shows', () => {
    assert.deepStrictEqual(viewOf(4, 10, false), [4, null]);
    assert.strictEqual(nextPage(4, 10, false), 5);
    assert.strictEqual(nextPage(10, 10, false), 10);
    assert.strictEqual(prevPage(4, 10, false), 3);
    assert.strictEqual(prevPage(1, 10, false), 1);
  });

  it('counts "4–5 / 68"', () => {
    assert.strictEqual(counterLabel([4, 5], 68), '4–5 / 68');
    assert.strictEqual(counterLabel([null, 1], 68), '1 / 68');
    assert.strictEqual(counterLabel([68, null], 68), '68 / 68');
  });

  it('shows two pages only when the room is wider than tall', () => {
    assert.strictEqual(showsTwoPages(1440, 800), true);
    assert.strictEqual(showsTwoPages(390, 760), false);
    assert.strictEqual(showsTwoPages(844, 330), true);
  });

  it('reads a swipe, not a scroll', () => {
    assert.strictEqual(swipeDirection(-80, 10), 1);
    assert.strictEqual(swipeDirection(80, 10), -1);
    assert.strictEqual(swipeDirection(20, 0), 0);
    assert.strictEqual(swipeDirection(-80, 120), 0);
  });

  it('centres the book on the window, not on its column', () => {
    // column 276–1440 in a 1440 window: the band is centred on 720
    assert.deepStrictEqual(centredBand(276, 1164, 1440), {
      width: 888,
      shift: -138,
    });
    assert.deepStrictEqual(centredBand(0, 1440, 1440), {
      width: 1440,
      shift: 0,
    });
    // too little room around the middle: the column's own centre
    assert.deepStrictEqual(centredBand(600, 400, 1000), {
      width: 400,
      shift: 0,
    });
  });

  it('fits the sheets in width and height', () => {
    assert.strictEqual(fitScale(794 * 2, 1123, 2, 794, 1123), 1);
    assert.strictEqual(fitScale(397, 2000, 1, 794, 1123), 0.5);
    assert.strictEqual(fitScale(5000, 561.5, 1, 794, 1123), 0.5);
  });
});

describe('reader: what the toolbar and the sheets show', () => {
  it('counts the view and greys the buttons at both ends', () => {
    assert.deepStrictEqual(readerView('book', 1, 10, true), {
      view: [null, 1],
      counter: '1 / 10',
      canPrevious: false,
      canNext: true,
    });
    assert.deepStrictEqual(readerView('book', 5, 10, true), {
      view: [4, 5],
      counter: '4–5 / 10',
      canPrevious: true,
      canNext: true,
    });
    assert.deepStrictEqual(readerView('book', 10, 10, false), {
      view: [10, null],
      counter: '10 / 10',
      canPrevious: true,
      canNext: false,
    });
  });

  it('shows the page in view and no turn buttons when scrolling', () => {
    assert.deepStrictEqual(readerView('scroll', 12, 92, true), {
      view: [12, null],
      counter: '12 / 92',
      canPrevious: false,
      canNext: false,
    });
  });

  it('leaves an empty half before the cover and after a last left page', () => {
    assert.strictEqual(blankSide([null, 1], true), 'before');
    assert.strictEqual(blankSide([10, null], true), 'after');
    assert.strictEqual(blankSide([4, 5], true), null);
    assert.strictEqual(blankSide([4, null], false), null);
  });

  it('turns with the arrows and page keys, not with a modifier', () => {
    assert.strictEqual(keyTurn({ key: 'ArrowRight' }), 1);
    assert.strictEqual(keyTurn({ key: 'PageDown' }), 1);
    assert.strictEqual(keyTurn({ key: 'ArrowLeft' }), -1);
    assert.strictEqual(keyTurn({ key: 'PageUp' }), -1);
    assert.strictEqual(keyTurn({ key: 'ArrowRight', altKey: true }), 0);
    assert.strictEqual(keyTurn({ key: 'ArrowLeft', metaKey: true }), 0);
    assert.strictEqual(keyTurn({ key: 'ArrowDown' }), 0);
  });

  it('turns back on the left page, or the left third of a single page', () => {
    assert.strictEqual(tapTurn('left', 900, 100, 400), -1);
    assert.strictEqual(tapTurn('right', 0, 100, 400), 1);
    assert.strictEqual(tapTurn('single', 200, 100, 400), -1);
    assert.strictEqual(tapTurn('single', 240, 100, 400), 1);
  });

  it('fits facing pages under the toolbar on a wide screen', () => {
    const room = {
      columnLeft: 276,
      columnWidth: 1164,
      windowWidth: 1440,
      availableHeight: 760,
      headHeight: 100,
      pageW: 794,
      pageH: 1123,
      two: false,
    };
    const book = frameOf({ ...room, mode: 'book' });
    assert.strictEqual(book.two, true);
    assert.strictEqual(book.shift, -138);
    // two pages across the 888 px band centred on the window
    assert.strictEqual(book.scale, (888 - 8) / (794 * 2));
    // a lower window: the height under the toolbar decides
    const low = frameOf({ ...room, mode: 'book', availableHeight: 560 });
    assert.strictEqual(low.scale, (560 - 100 - 12) / 1123);
    // scrolling: one page as wide as the band allows, `two` kept
    const scroll = frameOf({ ...room, mode: 'scroll', two: true });
    assert.deepStrictEqual(scroll, { shift: -138, scale: 1, two: true });
  });

  it('shows one page across a phone held upright', () => {
    const frame = frameOf({
      mode: 'book',
      columnLeft: 16,
      columnWidth: 358,
      windowWidth: 390,
      availableHeight: 700,
      headHeight: 100,
      pageW: 794,
      pageH: 1123,
      two: false,
    });
    assert.strictEqual(frame.two, false);
    assert.strictEqual(frame.scale, (358 - 8) / 794);
    // never less than 240 px of height for the book
    const tiny = frameOf({
      mode: 'book',
      columnLeft: 0,
      columnWidth: 1000,
      windowWidth: 1000,
      availableHeight: 200,
      headHeight: 100,
      pageW: 794,
      pageH: 1123,
      two: false,
    });
    assert.strictEqual(tiny.scale, 240 / 1123);
  });
});

describe('book markdown (ported from Content-to-PDF)', () => {
  const md = [
    '---',
    'name: Course',
    'goal: Learn',
    '---',
    'Intro',
    '+++',
    '# Part one',
    '<partId>p-1</partId>',
    '',
    '## Chapter one',
    '<chapterId>c-1</chapterId>',
    '',
    'Hello ![a](assets/fr/1.webp "Title")',
    '',
    '## Final exam',
    '<chapterId>c-2</chapterId>',
    '<isCourseExam>true</isCourseExam>',
    '',
    '# Final section',
    '<partId>p-2</partId>',
    '',
    '## Review',
    '<chapterId>c-3</chapterId>',
    '<isCourseReview>true</isCourseReview>',
  ].join('\n');
  const yaml = (text: string) =>
    Object.fromEntries(
      text.split('\n').map((line) => line.split(': ') as [string, string]),
    );

  it('reads parts, chapters and the review chapter like the tool', () => {
    const parsed = parseCourseMarkdown(md, yaml);
    assert.strictEqual(parsed.frontmatter.name, 'Course');
    assert.strictEqual(parsed.reviewChapterId, 'c-3');
    assert.deepStrictEqual(parsed.parts, [
      {
        title: 'Part one',
        partId: 'p-1',
        chapters: [
          {
            title: 'Chapter one',
            chapterId: 'c-1',
            content: 'Hello ![a](assets/fr/1.webp "Title")',
          },
        ],
      },
    ]);
  });

  it('cleans markers, directives and lone links', () => {
    assert.strictEqual(
      cleanContent(
        '<chapterId>x</chapterId>\nA\n:::video id=1:::\nhttps://a.b/c\n\n\n\nB',
      ),
      'A\n\nB',
    );
  });

  it('points images at their home, wraps lone images, ticks task lists', () => {
    const html = renderMarkdown(
      '![a](assets/fr/1.webp "T") ![b](https://x/y.png)',
      (m) => `<p>${m}</p>`,
      (src) => `https://cdn/${src}`,
    );
    assert.strictEqual(
      html,
      '<p>![a](https://cdn/assets/fr/1.webp "T") ![b](https://x/y.png)</p>',
    );
    assert.strictEqual(
      renderMarkdown(
        'x',
        () => '<p><img src="a"></p><ul><li>[x] done</li></ul>',
        (s) => s,
      ),
      '<div class="img-wrap"><img src="a"></div><ul><li class="task-list-item"><input type="checkbox" disabled checked> done</li></ul>',
    );
    const repo = contentRepoImageUrl('/bec', 'btc101', 'fr');
    assert.strictEqual(
      repo('001.webp'),
      '/bec/courses/btc101/assets/fr/001.webp',
    );
    assert.strictEqual(
      repo('./assets/x.png'),
      '/bec/courses/btc101/assets/x.png',
    );
  });
});

describe('generateBook', () => {
  const book = generateBook({
    code: 'btc101',
    lang: 'fr',
    name: 'Le parcours',
    goal: 'Comprendre',
    objectives: ['Un', 'Deux'],
    parts: [
      {
        title: 'Intro',
        partId: 'p',
        chapters: [{ title: 'Aperçu', chapterId: 'c', content: 'Texte' }],
      },
    ],
    reviewUrl: 'https://lms.example/fr/courses/x/r',
    credits: { teachers: ['Ada Teacher'], contributors: [], proofreaders: [] },
    brand: {
      name: 'Example Academy',
      logo: 'logo.svg',
      url: 'https://lms.example',
      cover: {
        background: '#000',
        halo: '#f50',
        accent: '#f50',
        text: '#fff',
        mark: 'mark.svg',
      },
    },
    qr: (url) => `<i data-qr="${url}"></i>`,
    locales: {
      locale: { words: { chapter: 'Chapitre' } },
      enLocale: null,
      words: bookWords(translateIn('fr')),
    },
    toHtml: (m) => `<p>${m}</p>`,
    imageUrl: (s) => s,
    today: '2026-12-01',
  });

  it('lays out cover, contents, chapters, credits and footer in order', () => {
    const order = [
      'class="book-cover"',
      'class="cover-page"',
      'class="toc-heading"',
      'class="part-header"',
      'class="chapter-header" id="chapter-0-0"',
      '<p>Texte</p>',
      'class="final-page"',
      'class="pdf-footer"',
    ].map((needle) => book.bodyHtml.indexOf(needle));
    assert.ok(
      order.every((at) => at >= 0),
      String(order),
    );
    assert.deepStrictEqual(
      [...order].sort((a, b) => a - b),
      order,
    );
  });

  it('opens on the designed cover, in the brand colours', () => {
    const cover = book.bodyHtml.slice(
      0,
      book.bodyHtml.indexOf('class="cover-page"'),
    );
    assert.match(cover, /--cover-bg:#000;--cover-halo:#f50/);
    assert.match(cover, /src="mark\.svg"/);
    assert.match(cover, /<h1 class="book-cover-title">Le parcours<\/h1>/);
    assert.match(cover, /BTC 101/);
    assert.match(cover, /Ada Teacher/);
    assert.match(cover, /book-cover-brand">Example Academy/);
    assert.match(cover, /Français · 2026/);
  });

  it('fills the cover, the chapter label and the credits', () => {
    assert.strictEqual(book.title, 'Le parcours');
    assert.match(book.bodyHtml, /BTC 101/);
    assert.match(book.bodyHtml, /Français \| 2026-12-01/);
    assert.match(book.bodyHtml, /Chapitre 1\.1/);
    assert.match(book.bodyHtml, /<a href="#chapter-0-0">1\.1 - Aperçu<\/a>/);
    assert.match(book.bodyHtml, /Formateur: Example Academy/);
    assert.match(book.bodyHtml, /Partie 1/);
    assert.match(book.bodyHtml, /Ada Teacher/);
    assert.match(
      book.bodyHtml,
      /data-qr="https:\/\/lms\.example\/fr\/courses\/x\/r"/,
    );
  });

  it('writes the credits page in the language of the book, without PlanB links', () => {
    for (const words of [
      '<p class="final-kicker">Fin du cours</p>',
      '<h2>Le parcours</h2>',
      'Crédits',
      'Enseignant',
      'Licence',
      'Voir →',
      'Découvrez d’autres cours sur <a href="https://lms.example"><strong>Example Academy</strong></a>',
    ]) {
      assert.ok(book.bodyHtml.includes(words), words);
    }
    // No host printed anywhere (it once printed the dev server's address)
    assert.ok(
      !/>[^<]*lms\.example[^<]*</.test(book.bodyHtml),
      'a host as text',
    );
    for (const gone of [
      'github.com',
      'discord',
      'Source',
      'See more',
      'Fin de Le',
    ]) {
      assert.ok(!book.bodyHtml.includes(gone), gone);
    }
  });

  it('ends on the credits then the back cover, in the brand colours', () => {
    const html = book.bodyHtml;
    const final = html.indexOf('class="final-page"');
    const back = html.indexOf('class="book-back-cover"');
    assert.ok(final > 0 && back > final, 'credits then back cover');
    assert.ok(
      html.indexOf('class="pdf-footer"') > back,
      'nothing but the footer after',
    );
    assert.match(html.slice(back), /--cover-bg:#000/);
    assert.match(html.slice(back), /BTC 101 · Le parcours/);
    assert.match(html.slice(back), /book-back-brand">Example Academy/);
  });
});

describe('book closing', () => {
  it('says "End of the course" in English and for a language it lacks', () => {
    const end = (lang: string) =>
      t(null, null, 'book.endOfCourse', lang, bookWords(translateIn(lang)));
    assert.strictEqual(end('en'), 'End of the course');
    assert.strictEqual(end('ja'), 'End of the course');
    assert.strictEqual(end('de'), 'Ende des Kurses');
    assert.strictEqual(end('fr'), 'Fin du cours');
  });
});

describe('image blocks', () => {
  it('gives each image of an images-only paragraph its own block', () => {
    const html = wrapImages(
      '<p><img src="a" alt="A">\n<img src="b" alt="B" title="Bee"></p>',
    );
    assert.strictEqual(
      html,
      '<div class="img-wrap"><img src="a" alt="A"></div>\n<div class="img-wrap"><img src="b" alt="B" title="Bee"><p class="img-caption">Bee</p></div>',
    );
  });

  it('keeps the line written under an image as its caption', () => {
    assert.strictEqual(
      wrapImages('<p><img src="a" alt="A" title="T">\nPortrait de Spinoza</p>'),
      '<div class="img-wrap"><img src="a" alt="A" title="T"><p class="img-caption">Portrait de Spinoza</p></div>',
    );
  });

  it('leaves an image inside running text alone', () => {
    const p = '<p>See <img src="a"> here and <a href="x">there</a>.</p>';
    assert.strictEqual(wrapImages(p), p);
  });
});

describe('book utils and words', () => {
  it('formats a course code and escapes HTML', () => {
    assert.strictEqual(formatCourseCode('btc101'), 'BTC 101');
    assert.strictEqual(escapeHtml('<a "b">'), '&lt;a &quot;b&quot;&gt;');
  });

  it('falls back from the language to English to the defaults', () => {
    const fr = { words: { goal: 'But' } };
    const en = { words: { goal: 'Goal!', chapter: 'Chapter!' } };
    assert.strictEqual(t(fr, en, 'words.goal'), 'But');
    assert.strictEqual(t(fr, en, 'words.chapter'), 'Chapter!');
    assert.strictEqual(t(null, null, 'courses.final.credits'), 'Credits');
    assert.strictEqual(t(null, null, 'no.such.key'), 'no.such.key');
  });
});
