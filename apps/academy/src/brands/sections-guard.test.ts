/// <reference types="mocha" />

/**
 * Guard: a link to a section a brand can turn off (events, conferences,
 * Labs) is only rendered by code that asks whether the section is on
 * (`isSectionOn('<section>')` or `isSectionHidden(...)`, `sections.ts`).
 * The section's own pages are exempt: their URLs are already sent home by
 * `routes/__root.tsx` when the section is off. This test fails as soon as a
 * file links to one of these sections, or imports one of its components,
 * without asking.
 */

import assert from 'node:assert';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const GUARDED = {
  events: { paths: ['/events'], folder: 'routes/$lang/events/' },
  conferences: {
    paths: ['/resources/conferences', '/conferences'],
    folder: 'routes/$lang/resources/conferences/',
  },
  labs: { paths: ['/plan-b-labs'], folder: 'routes/$lang/_misc/plan-b-labs/' },
} as const;
type Guarded = keyof typeof GUARDED;

/** Files that use a section's code without linking to it, and why. */
const ALLOWED: Record<string, string> = {
  'routes/$lang/resources/-components/lecture-buy.tsx':
    "buys a lecture replay with the events' payment modal; no link to /events",
};

const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Source without comments (a commented-out link is not a link). */
const code = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/** The guarded sections a source links to or imports from without asking. */
export const ungatedSections = (file: string, source: string): Guarded[] => {
  const body = code(source);
  return (Object.keys(GUARDED) as Guarded[]).filter((section) => {
    const { paths, folder } = GUARDED[section];
    if (file.startsWith(folder)) return false;

    const links = paths.some((p) =>
      new RegExp(`(?:['"\`]|\\})${escapeRegExp(p)}(?=[/'"\`?#$])`).test(body),
    );
    // `#src/routes/$lang/events/...` or a relative `../conferences/...`
    const segment = folder.split('/').at(-2) as string;
    const imports = new RegExp(`from '[^']*/${escapeRegExp(segment)}/`).test(
      body,
    );
    if (!links && !imports) return false;

    const asks =
      body.includes(`isSectionOn('${section}')`) ||
      body.includes('isSectionHidden(');
    return !asks;
  });
};

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) return files(file);
    return /\.tsx?$/.test(name) &&
      !name.endsWith('.gen.ts') &&
      !name.endsWith('.test.ts')
      ? [file]
      : [];
  });

describe('sections guard', () => {
  it('catches a link or an import that does not ask', () => {
    for (const [file, sample, section] of [
      ['components/footer.tsx', "{ to: '/plan-b-labs' }", 'labs'],
      ['a.tsx', "navigate({ to: '/events/$eventId' })", 'events'],
      // biome-ignore lint/suspicious/noTemplateCurlyInString: a source sample, the placeholder is the text searched for
      ['a.tsx', 'to={`/events/${id}`}', 'events'],
      ['a.tsx', "<Link to='/resources/conferences'>", 'conferences'],
      // biome-ignore lint/suspicious/noTemplateCurlyInString: a source sample, the placeholder is the text searched for
      ['a.tsx', 'href={`/${lang}/conferences`}', 'conferences'],
      [
        'a.tsx',
        "import { ConferenceCard } from '../conferences/index.tsx';",
        'conferences',
      ],
      [
        'a.tsx',
        "import { EventCard } from '#src/routes/$lang/events/-components/event-card.tsx';",
        'events',
      ],
    ] as const) {
      assert.deepStrictEqual(ungatedSections(file, sample), [section], sample);
    }
  });

  it('lets through gated code, own pages, comments and look-alikes', () => {
    for (const [file, sample] of [
      ['a.tsx', "if (isSectionOn('events')) navigate({ to: '/events' });"],
      [
        'a.tsx',
        "[{ to: '/plan-b-labs' }].filter((l) => !isSectionHidden(l.to))",
      ],
      ['routes/$lang/events/index.tsx', "href: '/events/my-tickets'"],
      ['a.tsx', '// <Link to="/plan-b-labs">'],
      ['a.tsx', "to: '/resources/events-archive', name: 'conferences'"],
      ['a.tsx', "platformNotifyEvents: data.includes('events')"],
    ] as const) {
      assert.deepStrictEqual(ungatedSections(file, sample), [], sample);
    }
  });

  it('finds every link to events, conferences and Labs behind its switch', () => {
    const stray = files(src)
      .map((file) => path.relative(src, file))
      .filter((file) => !file.startsWith('brands/') && !(file in ALLOWED))
      .flatMap((file) =>
        ungatedSections(file, readFileSync(path.join(src, file), 'utf8')).map(
          (section) => `${file}: ${section}`,
        ),
      );
    assert.deepStrictEqual(stray, []);
  });
});
