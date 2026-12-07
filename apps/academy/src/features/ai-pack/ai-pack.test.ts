/// <reference types="mocha" />

import assert from 'node:assert';

import type { CourseResponse } from '@blms/types';
import { bookParts } from '../book/book.ts';
import { brandTabOrder } from '../course-tabs.ts';
import type { DiplomaQuestion } from '../diploma/diploma.ts';
import { ALL_ON, PLANB } from '../features.fixture.ts';
import { translateIn } from '../locales.fixture.ts';
import { getFeatureTabs } from '../registry.ts';
import { assertTabRouteGated, tabRouteFile } from '../tab-gate.fixture.ts';
import {
  agentText,
  aiPackFeature,
  packContents,
  packSizeLine,
  suggestedPrompts,
} from './ai-pack.ts';
import {
  buildPack,
  cleanChapterMarkdown,
  packFilename,
  packParts,
  packSize,
  packWords,
  questionBank,
} from './pack.ts';

/** The pack's words in a course language, from the real locale files. */
const words = (lang: string) => packWords(translateIn(lang));

const chapter = (
  chapterId: string,
  chapterIndex: number,
  rawContent: string,
  flags: Record<string, unknown> = {},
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

// parts and chapters out of order on purpose, a final section, an empty chapter
const parts = [
  {
    partId: 'p2',
    partIndex: 2,
    title: 'Money',
    chapters: [
      chapter('c22', 2, 'Second of money.'),
      chapter('c21', 1, 'First of money.\n\n### A section', {
        sections: ['A section'],
      }),
      chapter('c23', 3, '   '),
      chapter('c24', 4, 'Third of money.'),
    ],
  },
  {
    partId: 'p1',
    partIndex: 1,
    title: 'Intro',
    chapters: [chapter('c11', 1, 'Welcome.')],
  },
  {
    partId: 'p9',
    partIndex: 9,
    title: 'Final section',
    chapters: [
      chapter('review', 1, '', { isCourseReview: true }),
      chapter('exam', 2, '', { isCourseExam: true }),
      chapter('end', 3, 'Well done, goodbye.', { isCourseConclusion: true }),
    ],
  },
];

const course = {
  id: 'uuid-1',
  index: 'btc101',
  name: 'The Bitcoin journey',
  language: 'fr',
  parts,
} as unknown as CourseResponse;

const question = (
  id: string,
  chapterId: string,
  difficulty: string,
  extra: Partial<DiplomaQuestion> = {},
): DiplomaQuestion => ({
  id,
  chapterId,
  difficulty,
  question: `Question ${id}?`,
  answer: `Right ${id}`,
  wrongAnswers: [`Alpha ${id}`, `Wrong ${id}`, `Zulu ${id}`],
  explanation: `Because ${id}.`,
  ...extra,
});

describe('ai-pack: markdown cleaning', () => {
  it('turns an image into its alt, with the title when it adds something', () => {
    const md =
      'Before.\n\n![A bitcoin at the centre of its domains.](assets/fr/001.webp)\n\n' +
      '![Cover of Wired, 1993.](assets/fr/003.webp "Wired Magazine. (1993).")\n\n' +
      '![](assets/fr/009.webp)\n\nAfter.';
    const fr = cleanChapterMarkdown(md, words('fr'));
    assert.match(fr, /^\[Image : A bitcoin at the centre of its domains\.\]$/m);
    assert.match(
      fr,
      /^\[Image : Cover of Wired, 1993\. — Wired Magazine\. \(1993\)\.\]$/m,
    );
    assert.doesNotMatch(fr, /!\[|\.webp|\[Image : \]/);
    assert.match(cleanChapterMarkdown(md, words('en')), /^\[Image: A bitcoin/m);
  });

  it('removes internal tags and video players, keeps links (a video embed as its link)', () => {
    const md = [
      '<chapterId>27e3fb60-4b50-556b-9e70-c4f5475c121d</chapterId>',
      '<partId>3cd2ac82</partId>',
      '<isCourseReview>true</isCourseReview><isCourseExam>false</isCourseExam>',
      '<professorId>abc</professorId>',
      ':::video id=758d7d3b-84e6-4f52-bf43-967a2ce7e7ec:::',
      '![video](https://youtu.be/xyz)',
      'Read [the whitepaper](https://bitcoin.org/bitcoin.pdf).',
      'https://planb.academy/courses/a51c7ceb',
      'A formula with <n> and <e1> stays.',
    ].join('\n\n');
    const out = cleanChapterMarkdown(md, words('fr'));
    assert.doesNotMatch(out, /chapterId|partId|isCourse|professorId|:::|!\[/);
    assert.match(out, /^\[Vidéo : https:\/\/youtu\.be\/xyz\]$/m);
    assert.match(
      out,
      /\[the whitepaper\]\(https:\/\/bitcoin\.org\/bitcoin\.pdf\)/,
    );
    assert.match(out, /^https:\/\/planb\.academy\/courses\/a51c7ceb$/m);
    assert.match(out, /<n> and <e1>/);
    assert.doesNotMatch(out, /\n{3,}/);
  });

  it('puts the chapter’s own headings under the pack’s chapter heading', () => {
    const out = cleanChapterMarkdown(
      '### Section\n\n#### Sub\n\n###### Deep\n\nText #not',
      words('en'),
    );
    assert.match(out, /^##### Section$/m);
    assert.match(out, /^###### Sub$/m);
    assert.match(out, /^###### Deep$/m);
    assert.match(out, /Text #not/);
  });
});

describe('ai-pack: plan and numbering', () => {
  it('numbers parts and chapters exactly as the book, final chapters and empty ones out', () => {
    const plan = packParts(course, words('fr'));
    assert.deepStrictEqual(
      plan.map((p) => [
        p.number,
        p.title,
        p.chapters.map((c) => `${c.number} ${c.chapterId}`),
      ]),
      [
        [1, 'Intro', ['1.1 c11']],
        [2, 'Money', ['2.1 c21', '2.2 c22', '2.3 c24']],
      ],
    );
    // same chapters, same order as the book
    assert.deepStrictEqual(
      plan.flatMap((p) => p.chapters.map((c) => c.chapterId)),
      bookParts(course).flatMap((p) => p.chapters.map((c) => c.chapterId)),
    );
    assert.deepStrictEqual(plan[1].chapters[0].sections, ['A section']);
  });

  it('never puts the review, exam or conclusion in the text', () => {
    const { markdown } = buildPack({
      course: { ...course, code: 'btc101', teachers: [] } as never,
      questions: [],
      siteName: 'Example Academy',
      courseUrl: 'https://academy.example/fr/courses/uuid-1',
      words: words('fr'),
    });
    assert.doesNotMatch(markdown, /goodbye|Final section/);
    assert.match(markdown, /^#### Chapitre 2\.3 — Title c24$/m);
    assert.match(markdown, /^### Partie 2 — Money$/m);
  });
});

describe('ai-pack: question bank', () => {
  const plan = packParts(course, words('fr'));

  it('groups by chapter in plan order, easy to hard, numbered, correct answer marked', () => {
    const { markdown, count } = questionBank(
      plan,
      [
        question('q3', 'c21', 'hard'),
        question('q1', 'c11', 'easy'),
        question('q2', 'c21', 'easy', { explanation: null }),
        question('q5', 'c21', 'intermediate', {
          explanation: 'Folded,  \n  by YAML.',
        }),
        question('q4', 'exam', 'easy'),
        question('bad', 'c11', 'easy', { wrongAnswers: [] }),
      ],
      words('fr'),
    );
    assert.strictEqual(count, 5);
    assert.match(markdown, /\*Explication\* : Folded, by YAML\./);
    const headings = [...markdown.matchAll(/^### (.+)$/gm)].map((m) => m[1]);
    assert.deepStrictEqual(headings, [
      'Chapitre 1.1 — Title c11',
      'Chapitre 2.1 — Title c21',
      'Autres questions du cours',
    ]);
    assert.ok(
      markdown.indexOf('Question q2?') < markdown.indexOf('Question q3?'),
    );
    assert.match(markdown, /^\*\*Q1\*\* · facile\nQuestion q1\?$/m);
    assert.match(markdown, /^\*\*Q4\*\* · difficile$/m);
    // answers in alphabetical order, lettered, the right one marked once
    assert.match(
      markdown,
      /- A\. Alpha q1\n- B\. Right q1 ✅ \(bonne réponse\)\n- C\. Wrong q1\n- D\. Zulu q1\n\n\*Explication\* : Because q1\./,
    );
    assert.strictEqual(markdown.match(/✅ \(bonne réponse\)/g)?.length, 5);
    assert.doesNotMatch(markdown, /Because q2|Question bad/);
  });

  it('says so when there is no bank, in the pack language', () => {
    assert.match(
      questionBank(plan, null, words('fr')).markdown,
      /n’a pas pu être chargée/,
    );
    const en = questionBank(
      plan,
      [question('q1', 'c11', 'intermediate')],
      words('en'),
    );
    assert.match(en.markdown, /✅ \(correct answer\)/);
    assert.match(en.markdown, /\*Explanation\*: Because q1\./);
    assert.match(en.markdown, /^### Chapter 1\.1 — Title c11$/m);
  });
});

describe('ai-pack: the pack', () => {
  const input = (language: string) => ({
    course: {
      id: 'uuid-1',
      code: 'btc101',
      name: 'The Bitcoin journey',
      language,
      level: 'beginner',
      hours: 7,
      goal: 'Discover Bitcoin.',
      objectives: ['Understand wallets'],
      teachers: ['Ada Teacher'],
      parts: course.parts,
    },
    questions: [question('q1', 'c11', 'easy')],
    siteName: 'Example Academy',
    courseUrl: `https://academy.example/${language}/courses/uuid-1`,
    today: '2026-12-03',
    // the page builds them from the course language's t
    words: words(language),
  });

  it('follows the course language: French for French, English otherwise', () => {
    const fr = buildPack(input('fr'));
    const frCa = buildPack(input('fr-CA'));
    const es = buildPack(input('es'));
    assert.match(fr.markdown, /^## 1\. Instructions pour l’IA$/m);
    assert.match(fr.markdown, /- \*\*Niveau\*\* : débutant/);
    assert.match(frCa.markdown, /^## 1\. Instructions pour l’IA$/m);
    assert.match(es.markdown, /^## 1\. Instructions for the AI$/m);
    assert.match(es.markdown, /- \*\*Language\*\*: Español/);
  });

  it('holds the six sections in order, with the identity card and the credits', () => {
    const { markdown, questionCount } = buildPack(input('en'));
    const h2 = [...markdown.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
    assert.deepStrictEqual(h2, [
      '1. Instructions for the AI',
      '2. The course',
      '3. Course plan',
      '4. Full course text',
      '5. Question bank',
      '6. Credits',
    ]);
    assert.strictEqual(questionCount, 1);
    for (const line of [
      '- **Code**: BTC 101',
      '- **Teacher**: Ada Teacher',
      '- **Estimated time**: 7 h',
      '- **Goal**: Discover Bitcoin.',
      '- **Objectives**:\n  - Understand wallets',
      '- **Course address**: https://academy.example/en/courses/uuid-1',
    ]) {
      assert.ok(markdown.includes(line), line);
    }
    assert.match(markdown, /CC BY-SA 4\.0/);
    assert.match(markdown, /Pack prepared by Example Academy on 2026-12-03/);
    assert.match(markdown, /one at a time/);
    assert.match(markdown, /Never reveal the correct answer/);
    assert.match(markdown, /no financial advice/i);
    assert.match(markdown, /- 2\.1 Title c21\n {2}- Sections: A section/);
  });

  it('is named <code>-<lang>-agent-ia.md', () => {
    assert.strictEqual(
      buildPack(input('fr')).filename,
      'btc101-fr-agent-ia.md',
    );
    assert.strictEqual(
      packFilename('BTC101', 'zh-Hans'),
      'btc101-zh-Hans-agent-ia.md',
    );
    assert.strictEqual(packFilename('a/b c', 'en'), 'a-b-c-en-agent-ia.md');
    assert.strictEqual(packFilename('', ''), 'course-xx-agent-ia.md');
  });

  it('counts characters and rough tokens (chars / 4)', () => {
    assert.deepStrictEqual(packSize('12345678'), { chars: 8, tokens: 2 });
    assert.deepStrictEqual(packSize('123456789'), { chars: 9, tokens: 3 });
  });
});

describe('ai-pack: the tab', () => {
  it('its route opens only when the tab shows', () => {
    assertTabRouteGated(aiPackFeature, course);
    assert.ok(tabRouteFile('ai-pack').includes('featureTabRoute(aiPack,'));
  });

  it('is a feature, off by default', () => {
    assert.strictEqual(PLANB.aiPack, false);
    assert.strictEqual(aiPackFeature(PLANB).tab?.appliesTo(course), false);
    assert.strictEqual(aiPackFeature(ALL_ON).tab?.appliesTo(course), true);
    // nothing to read, no tab
    assert.strictEqual(
      aiPackFeature(ALL_ON).tab?.appliesTo({ parts: [] } as never),
      false,
    );
  });

  it('is open to everyone, named in the interface language, before the credits', () => {
    const tab = getFeatureTabs(course, [aiPackFeature(ALL_ON)])[0];
    assert.strictEqual(translateIn('en')(tab.label), 'AI agent');
    assert.strictEqual(tab.onlyForLoggedIn, false);
    assert.strictEqual(tab.href, '/courses/uuid-1/ai-pack');
    assert.strictEqual(translateIn('fr')(tab.label), 'Agent IA');
    const row = brandTabOrder(
      ['credits', 'aiAgent', 'book', 'exam', 'overview', 'courseChapter'].map(
        (id) => ({
          id,
          href: `/x/${id}`,
        }),
      ),
      '/p',
      ALL_ON,
    ).map((t) => t.id);
    assert.deepStrictEqual(row, [
      'overview',
      'book',
      'courseChapter',
      'exam',
      'aiAgent',
      'credits',
    ]);
  });

  it('suggests prompts with real chapter and part numbers, in the interface language', () => {
    const plan = packParts(course, words('fr'));
    const fr = suggestedPrompts(plan, agentText(translateIn('fr')));
    assert.strictEqual(fr.length, 5);
    assert.strictEqual(fr[0], 'Explique-moi le chapitre 2.3 simplement.');
    assert.strictEqual(
      fr[1],
      'Interroge-moi sur la partie 2, une question à la fois.',
    );
    const en = suggestedPrompts(plan.slice(0, 1), agentText(translateIn('de')));
    assert.strictEqual(en[0], 'Explain chapter 1.1 to me simply.');
    assert.ok(en.every((p) => !p.includes('{')));
  });

  it('says what the pack holds and its size, numbers as the interface writes them', () => {
    const fr = agentText(translateIn('fr'));
    assert.match(packContents(236, fr, 'fr'), /236 questions/);
    assert.strictEqual(packContents(0, fr, 'fr'), fr.contentsNoBank);
    assert.strictEqual(
      packSizeLine('x'.repeat(298_589), fr, 'fr'),
      '298\u202f589 caractères, environ 74\u202f648 tokens',
    );
    const en = agentText(translateIn('en'));
    assert.match(packContents(1234, en, 'en'), /1,234 practice questions/);
    assert.strictEqual(
      packSizeLine('abcde', en, 'en'),
      '5 characters, about 2 tokens',
    );
  });
});
