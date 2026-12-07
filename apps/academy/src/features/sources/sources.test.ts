/// <reference types="mocha" />

import assert from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import type { CourseResponse } from '@blms/types';
import { brandTabOrder } from '../course-tabs.ts';
import { ALL_ON, PLANB } from '../features.fixture.ts';
import { furtherFeature, furtherLinks } from '../further/further.ts';
import { translateIn } from '../locales.fixture.ts';
import { FEATURES, getFeatureTabs } from '../registry.ts';
import { assertTabRouteGated, tabRouteFile } from '../tab-gate.fixture.ts';
import { featureTabView } from '../tab-gate.ts';
import {
  courseChapters,
  isPlanbUrl,
  linkDomain,
  markdownLinks,
  planbPath,
} from './links.ts';
import {
  citationParts,
  FOLD_REFERENCES_ABOVE,
  formatDay,
  numberReferences,
  referencesLine,
} from './references.ts';
import {
  bibliography,
  type Citation,
  type CourseSourcesData,
  citedLinks,
  factsByChapter,
  hasSourceFacts,
  lastChecked,
  publicationDate,
  sourcesFeature,
  sourcesPageView,
  sourcesText,
} from './sources.ts';

const chapter = (
  chapterId: string,
  chapterIndex: number,
  rawContent: string,
  flags = {},
) => ({
  chapterId,
  chapterIndex,
  title: `Title ${chapterId}`,
  rawContent,
  sections: [] as string[],
  isCourseReview: false,
  isCourseExam: false,
  isSingleTrialExam: false,
  isCourseConclusion: false,
  ...flags,
});

const course = (id: string, parts: unknown[]) =>
  ({
    id,
    index: 'x101',
    name: 'X',
    language: 'fr',
    parts,
  }) as unknown as CourseResponse;

const small = course('11111111-1111-4111-8111-111111111111', [
  {
    partId: 'p2',
    partIndex: 2,
    title: 'Two',
    chapters: [
      chapter(
        'c21',
        1,
        'See [Wikipedia](https://en.wikipedia.org/wiki/Foo_(bar)) and [again](https://en.wikipedia.org/wiki/Foo_(bar)).',
      ),
    ],
  },
  {
    partId: 'p1',
    partIndex: 1,
    title: 'One',
    chapters: [
      chapter('c12', 2, 'Nothing here.'),
      chapter(
        'c11',
        1,
        'Bare https://bitnodes.io/nodes/all/. And [ours](https://planb.academy/fr/tutorials/wallet).',
      ),
    ],
  },
  {
    partId: 'p9',
    partIndex: 9,
    title: 'End',
    chapters: [
      chapter('end', 1, 'Next: https://example.org/next', {
        isCourseConclusion: true,
      }),
    ],
  },
]);

describe('sources: links of a markdown text', () => {
  it('reads [text](url), <url> and bare URLs, in order, not images, code or tags', () => {
    const md = [
      'A [link *with* emphasis](https://a.example/x "title") then <https://b.example/y>.',
      '![image](https://img.example/i.png) and [![badge](https://img.example/b.png)](https://c.example/z)',
      '`https://code.example/no` and',
      '```',
      'https://fenced.example/no',
      '```',
      '<iframe src="https://player.example/no"></iframe>',
      'Bare https://d.example/path_(x)/end, done; also (https://e.example/in).',
      '[Paren](https://en.wikipedia.org/wiki/Hungarian_peng%C5%91_(x))',
    ].join('\n');
    assert.deepStrictEqual(markdownLinks(md), [
      { href: 'https://a.example/x', text: 'link with emphasis' },
      { href: 'https://b.example/y', text: null },
      { href: 'https://c.example/z', text: null },
      { href: 'https://d.example/path_(x)/end', text: null },
      { href: 'https://e.example/in', text: null },
      {
        href: 'https://en.wikipedia.org/wiki/Hungarian_peng%C5%91_(x)',
        text: 'Paren',
      },
    ]);
  });

  it('knows Plan ₿ Academy links and strips host, language, query, trailing slash', () => {
    assert.strictEqual(isPlanbUrl('https://planb.academy/fr/courses/x'), true);
    assert.strictEqual(isPlanbUrl('https://www.planb.network/tutorials'), true);
    assert.strictEqual(
      isPlanbUrl('https://planb.academy.evil.example/x'),
      false,
    );
    assert.strictEqual(
      planbPath('https://planb.academy/fr/tutorials/wallet/?a=1#b'),
      '/tutorials/wallet',
    );
    assert.strictEqual(
      planbPath('https://planb.academy/zh-Hans/resources/books/28'),
      '/resources/books/28',
    );
    assert.strictEqual(
      planbPath('https://planb.academy/resources/glossary/utxo'),
      '/resources/glossary/utxo',
    );
    assert.strictEqual(planbPath('https://planb.academy'), '/');
    assert.strictEqual(planbPath('https://example.org/fr/x'), null);
    assert.strictEqual(linkDomain('https://www.bitnodes.io/x'), 'bitnodes.io');
  });

  it('lists every chapter in reading order, book numbers on book chapters only', () => {
    assert.deepStrictEqual(
      courseChapters(small).map((c) => [c.chapterId, c.number]),
      [
        ['c11', '1.1'],
        ['c12', '1.2'],
        ['c21', '2.1'],
        ['end', null],
      ],
    );
  });
});

describe('sources: the links cited', () => {
  it('groups outside links by chapter, once each, Plan ₿ links out, the conclusion in', () => {
    const groups = citedLinks(small);
    assert.deepStrictEqual(
      groups.map((g) => [
        g.chapter.number,
        g.links.map((l) => [l.href, l.text, l.domain]),
      ]),
      [
        ['1.1', [['https://bitnodes.io/nodes/all/', null, 'bitnodes.io']]],
        [
          '2.1',
          [
            [
              'https://en.wikipedia.org/wiki/Foo_(bar)',
              'Wikipedia',
              'en.wikipedia.org',
            ],
          ],
        ],
        [null, [['https://example.org/next', null, 'example.org']]],
      ],
    );
    assert.strictEqual(citedLinks(small), groups, 'computed once per course');
  });
});

const data = (
  entries: Partial<CourseSourcesData['entries'][number]>[],
): CourseSourcesData => ({
  courseIndex: 'x101',
  entries: entries.map((e) => ({
    chapter: 'Title',
    chapterId: null,
    passage: null,
    claim: 'A claim.',
    status: 'verified',
    before: null,
    sources: [],
    note: null,
    checked: null,
    ...e,
  })),
});

describe('sources: the verified facts', () => {
  it('groups facts by chapter in course order, unmatched ones last under their English title', () => {
    const groups = factsByChapter(
      small,
      data([
        { chapterId: 'c21', claim: 'b' },
        { chapterId: 'gone', chapter: 'Old chapter', claim: 'c' },
        { chapterId: 'c11', claim: 'a' },
        { chapterId: null, chapter: 'Old chapter', claim: 'd' },
      ]),
    );
    assert.deepStrictEqual(
      groups.map((g) => [
        g.chapter.number,
        g.chapter.title,
        g.entries.map((e) => e.claim),
      ]),
      [
        ['1.1', 'Title c11', ['a']],
        ['2.1', 'Title c21', ['b']],
        [null, 'Old chapter', ['c', 'd']],
      ],
    );
    assert.deepStrictEqual(factsByChapter(small, null), []);
    assert.deepStrictEqual(factsByChapter(small, data([])), []);
  });

  it('gives the latest consultation date', () => {
    assert.strictEqual(
      lastChecked(
        data([
          { checked: '2026-11-30' },
          { checked: '2026-12-03' },
          { checked: 'soon' },
        ]),
      ),
      '2026-12-03',
    );
    assert.strictEqual(lastChecked(null), null);
  });

  it('is one academic bibliography: works then cited links, numbered, no status, no claim', () => {
    const d = data([
      {
        chapterId: 'c11',
        claim: 'CLAIM-<b>',
        status: 'disputed',
        note: 'NOTE',
        sources: [
          {
            title: 'T',
            author: 'A',
            date: '1988',
            url: 'https://a.example/"x',
            reference: null,
            type: 'primary',
          },
          {
            title: 'Book',
            author: null,
            date: 'consulted 2026-12-03',
            url: null,
            reference: 'Ed. 2, p. 3',
            type: 'secondary',
          },
        ],
      },
    ]);
    const refs = bibliography(small, d);
    assert.ok(refs.length >= 1);
    assert.strictEqual(refs[0].citations[0].author, 'A');
    assert.strictEqual(refs[0].citations[1].date, null);
    const fr = sourcesText(translateIn('fr'));
    const numbered = numberReferences(refs, fr.otherChapter);
    assert.ok(numbered.total >= 2);
    assert.deepStrictEqual(
      numbered.groups.flatMap((g) => g.citations.map((c) => c.n)),
      Array.from({ length: numbered.total }, (_, i) => i + 1),
    );
    assert.strictEqual(numbered.folded, false);
    const shown = (i: number) =>
      citationParts(refs[0].citations[i])
        .map((p) => (p.emphasis ? `*${p.text}*` : p.text))
        .join(' ');
    assert.strictEqual(shown(0), 'A (1988). *T.*');
    assert.strictEqual(shown(1), '*Book.* Ed. 2, p. 3.');
    // the link is kept as written (React escapes it), shown on its own line
    assert.strictEqual(refs[0].citations[0].url, 'https://a.example/"x');
    assert.strictEqual(fr.title, 'Sources et références');
    assert.match(
      referencesLine(numbered.total, '2026-12-03', fr, 'fr'),
      /^\d+ références · .*3 décembre 2026/,
    );
    const everything = JSON.stringify(numbered);
    assert.ok(
      !everything.includes('CLAIM') &&
        !everything.includes('NOTE') &&
        !everything.includes('disputed') &&
        !everything.includes('primary'),
    );
    const en = sourcesText(translateIn('de'));
    assert.strictEqual(en.title, 'Sources and references');
    assert.strictEqual(referencesLine(1, null, en, 'de'), en.ref);
  });

  it('writes a reference author–date style, a bare link by its text and domain', () => {
    const cite = (c: Partial<Citation>) =>
      citationParts({
        author: null,
        date: null,
        title: null,
        reference: null,
        url: null,
        domain: null,
        ...c,
      })
        .map((p) => (p.emphasis ? `*${p.text}*` : p.text))
        .join(' ');
    assert.strictEqual(
      cite({ title: 'Rentenmark', domain: 'en.wikipedia.org' }),
      '*Rentenmark.* en.wikipedia.org.',
    );
    assert.strictEqual(cite({ domain: 'btcmap.org' }), '*btcmap.org.*');
    assert.strictEqual(
      cite({ title: 'Why?', date: '2009', reference: 'p. 3' }),
      '*Why?* (2009). p. 3.',
    );
    assert.strictEqual(
      cite({ author: 'B', title: 'X', reference: 'Journal 1(2)' }),
      'B. *X.* Journal 1(2).',
    );
    assert.strictEqual(formatDay('2026-12-03', 'en'), 'December 3, 2026');
    assert.strictEqual(formatDay('soon', 'fr'), 'soon');
  });

  it('numbers across chapters, names an untitled one, folds a long list', () => {
    const c = (title: string): Citation => ({
      author: null,
      date: null,
      title,
      reference: null,
      url: null,
      domain: null,
    });
    const groups = [
      { chapter: { number: '1.1', title: 'One' }, citations: [c('a'), c('b')] },
      { chapter: { number: null, title: '' }, citations: [c('c')] },
    ];
    const n = numberReferences(groups, 'Other');
    assert.deepStrictEqual(
      n.groups.map((g) => [g.chapter.title, g.citations.map((x) => x.n)]),
      [
        ['One', [1, 2]],
        ['Other', [3]],
      ],
    );
    assert.strictEqual(n.folded, false);
    const many = numberReferences(
      [
        {
          chapter: { number: '1.1', title: 'One' },
          citations: Array.from({ length: FOLD_REFERENCES_ABOVE + 1 }, (_, i) =>
            c(`t${i}`),
          ),
        },
      ],
      'Other',
    );
    assert.strictEqual(many.folded, true);
    assert.strictEqual(many.total, FOLD_REFERENCES_ABOVE + 1);
  });

  it('keeps a work once per chapter when the text links it too, and reads publication dates', () => {
    assert.strictEqual(publicationDate('consulted 2026-12-03'), null);
    assert.strictEqual(publicationDate(' 1992 '), '1992');
    assert.strictEqual(publicationDate(null), null);
    const d = data([
      {
        chapterId: 'c11',
        sources: [
          {
            title: 'Nodes',
            author: 'Z',
            date: null,
            url: 'https://bitnodes.io/nodes/all',
            reference: null,
            type: null,
          },
        ],
      },
    ]);
    const first = bibliography(small, d)[0];
    assert.strictEqual(first.chapter.number, '1.1');
    assert.deepStrictEqual(
      first.citations.map((c) => [c.author, c.title]),
      [['Z', 'Nodes']],
    );
  });
});

describe('sources and go further: the tabs', () => {
  const facts = { hasSourceFacts: true };

  it('are features, off by default', () => {
    assert.strictEqual(PLANB.sources, false);
    assert.strictEqual(PLANB.furtherReading, false);
    assert.strictEqual(
      sourcesFeature(PLANB).tab?.appliesTo(small, facts),
      false,
    );
    assert.strictEqual(furtherFeature(PLANB).tab?.appliesTo(small), false);
    assert.ok(FEATURES.some((f) => f.id === 'sources'));
    assert.ok(FEATURES.some((f) => f.id === 'goFurther'));
  });

  it('show sources when the course has facts or cites outside links', () => {
    const on = ALL_ON;
    assert.strictEqual(sourcesFeature(on).tab?.appliesTo(small), true);
    const bare = course('22222222-2222-4222-8222-222222222222', [
      {
        partId: 'p',
        partIndex: 1,
        title: 'P',
        chapters: [
          chapter(
            'c',
            1,
            'Only [ours](https://planb.academy/fr/resources/glossary/utxo).',
          ),
        ],
      },
    ]);
    assert.strictEqual(sourcesFeature(on).tab?.appliesTo(bare), false);
    assert.strictEqual(sourcesFeature(on).tab?.appliesTo(bare, {}), false);
    assert.strictEqual(sourcesFeature(on).tab?.appliesTo(bare, facts), true);
    // the facts query's answer, as useCourseFeatureData reads it
    assert.strictEqual(hasSourceFacts(undefined), false);
    assert.strictEqual(hasSourceFacts(null), false);
    assert.strictEqual(hasSourceFacts(data([])), false);
    assert.strictEqual(hasSourceFacts(data([{}])), true);
    // the data reaches the tab through getFeatureTabs, nothing else
    const sourcesOn = [sourcesFeature(on)];
    assert.deepStrictEqual(getFeatureTabs(bare, sourcesOn), []);
    assert.deepStrictEqual(
      getFeatureTabs(bare, sourcesOn, facts).map((t) => t.id),
      ['sources'],
    );
    assert.deepStrictEqual(getFeatureTabs(bare, sourcesOn), []);
    // further reading for that course (a glossary term), not for an empty one
    assert.strictEqual(furtherFeature(ALL_ON).tab?.appliesTo(bare), true);
    assert.strictEqual(
      furtherFeature(ALL_ON).tab?.appliesTo(course('3', [])),
      false,
    );
  });

  it('are open to everyone, named in the interface language, between AI pack and the credits', () => {
    const tabs = getFeatureTabs(small, [
      furtherFeature(ALL_ON),
      sourcesFeature(ALL_ON),
    ]);
    const fr = translateIn('fr');
    assert.deepStrictEqual(
      tabs.map((t) => [t.id, fr(t.label), t.href, t.onlyForLoggedIn]),
      [
        ['goFurther', 'Aller plus loin', `/courses/${small.id}/further`, false],
        ['sources', 'Sources', `/courses/${small.id}/sources`, false],
      ],
    );
    assert.strictEqual(
      translateIn('en')(
        getFeatureTabs(small, [furtherFeature(ALL_ON)])[0].label,
      ),
      'Go further',
    );
    const row = brandTabOrder(
      [
        'credits',
        'sources',
        'goFurther',
        'aiAgent',
        'review',
        'diploma',
        'exam',
        'book',
        'courseChapter',
        'overview',
      ].map((id) => ({ id, href: `/x/${id}` })),
      '/p',
      ALL_ON,
    ).map((t) => t.id);
    assert.deepStrictEqual(row, [
      'overview',
      'book',
      'courseChapter',
      'exam',
      'diploma',
      'review',
      'aiAgent',
      'goFurther',
      'sources',
      'credits',
    ]);
  });
});

// ---- the real course, when ASIMOV_CONTENT points to the content repository

const CONTENT_ROOT = process.env.ASIMOV_CONTENT;
const CONTENT = path.join(CONTENT_ROOT ?? '', 'courses/btc101');

/** Parts and chapters of a course markdown, as the sync stores them. */
export const courseFromMarkdown = (id: string, md: string): CourseResponse => {
  const body = md.replace(/^---\n[\s\S]*?\n---\n?/, '');
  const main = body.includes('\n+++\n')
    ? body.slice(body.indexOf('\n+++\n') + 5)
    : body;
  const parts: {
    partId: string;
    partIndex: number;
    title: string;
    chapters: ReturnType<typeof chapter>[];
  }[] = [];
  for (const line of main.split('\n')) {
    const part = line.match(/^# (.+)$/);
    const ch = line.match(/^## (.+)$/);
    if (part)
      parts.push({
        partId: `p${parts.length + 1}`,
        partIndex: parts.length + 1,
        title: part[1].trim(),
        chapters: [],
      });
    else if (ch && parts.length) {
      const p = parts[parts.length - 1];
      p.chapters.push({
        ...chapter('', p.chapters.length + 1, ''),
        title: ch[1].trim(),
      });
    } else if (parts.length) {
      const c = parts[parts.length - 1].chapters.at(-1);
      if (!c) continue;
      const cid = line.match(/<chapterId>([^<]+)<\/chapterId>/);
      if (cid) c.chapterId = cid[1].trim();
      for (const tag of [
        'isCourseReview',
        'isCourseExam',
        'isSingleTrialExam',
        'isCourseConclusion',
      ] as const) {
        if (line.includes(`<${tag}>true</${tag}>`)) c[tag] = true;
      }
      c.rawContent += `${line}\n`;
    }
  }
  return course(id, parts);
};

if (CONTENT_ROOT && existsSync(path.join(CONTENT, 'fr.md'))) {
  describe('sources and go further: btc101 (real content)', () => {
    const id =
      readFileSync(path.join(CONTENT, 'course.yml'), 'utf8').match(
        /^id:\s*(\S+)/m,
      )?.[1] ?? '';
    const fr = courseFromMarkdown(
      id,
      readFileSync(path.join(CONTENT, 'fr.md'), 'utf8'),
    );

    it('finds its outside links and its academy links', () => {
      const cited = citedLinks(fr);
      const count = cited.reduce((n, g) => n + g.links.length, 0);
      assert.ok(count >= 14, `outside links: ${count}`);
      assert.ok(cited.every((g) => g.links.every((l) => !isPlanbUrl(l.href))));
      const further = furtherLinks(fr);
      assert.ok(
        further.tutorials.length >= 13,
        `tutorials: ${further.tutorials.length}`,
      );
      assert.ok(
        further.glossary.length >= 40,
        `glossary: ${further.glossary.length}`,
      );
      assert.ok(
        further.reading.length >= 3,
        `reading: ${further.reading.length}`,
      );
      assert.ok(
        further.courses.length >= 5,
        `courses: ${further.courses.length}`,
      );
      // never this course nor its chapters
      assert.ok(
        further.courses.every((c) => !c.path.toLowerCase().includes(id)),
      );
      const paths = Object.values(further)
        .flat()
        .map((i) => i.path);
      assert.strictEqual(new Set(paths).size, paths.length, 'each page once');
    });
  });
}

describe('sources: the tab route and the page', () => {
  it('the route opens when the course cites a link, or has verified facts alone', () => {
    assertTabRouteGated(sourcesFeature, small);
    const noLinks = course('22222222-2222-4222-8222-222222222222', []);
    const tab = sourcesFeature(ALL_ON);
    assert.equal(featureTabView(tab, noLinks), 'course-home');
    assert.equal(
      featureTabView(tab, noLinks, { hasSourceFacts: true }),
      'page',
    );
    // the page decides itself (its data arrives after the tab row)
    assert.ok(tabRouteFile('sources').includes('academy.features.sources'));
  });

  it('the page: locked before loading, then the list or back to the course', () => {
    const at = (ready: boolean, needsAccess: boolean, references: number) =>
      sourcesPageView({ ready, needsAccess, references });
    assert.equal(at(false, true, 0), 'locked');
    assert.equal(at(true, true, 3), 'locked');
    assert.equal(at(false, false, 3), 'loading');
    assert.equal(at(true, false, 0), 'course-home');
    assert.equal(at(true, false, 3), 'list');
  });
});
