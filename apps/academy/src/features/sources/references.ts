import { fill } from '../text.ts';
import type {
  ChapterHeading,
  Citation,
  CitationGroup,
  SourcesText,
} from './sources.ts';

/**
 * What the sources tab shows, as data: the numbered reference list, each
 * reference split into its plain and emphasised pieces, the count line.
 * `sources-page.tsx` draws it. Pure functions, no browser.
 */

/** Chapters start folded above this many references (a history course cites hundreds). */
export const FOLD_REFERENCES_ABOVE = 150;

/** `2026-12-03` as the interface writes it (3 décembre 2026 / December 3, 2026). */
export const formatDay = (day: string, language: string): string => {
  const date = new Date(`${day}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return day;
  return new Intl.DateTimeFormat(
    language.toLowerCase().startsWith('fr') ? 'fr-FR' : 'en-US',
    {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    },
  ).format(date);
};

const end = (s: string) => (/[.!?…]$/.test(s) ? s : `${s}.`);

/** A piece of a reference: plain text, or the title in italics. */
export interface CitationPart {
  text: string;
  emphasis: boolean;
}

/**
 * One reference, author–date style: "Author (date). *Title*. Reference.";
 * a bare link: "*Link text*. domain.". The link itself (`citation.url`)
 * goes on its own line, after these pieces (joined by a space).
 */
export const citationParts = (c: Citation): CitationPart[] => {
  const parts: CitationPart[] = [];
  const plain = (text: string) => parts.push({ text, emphasis: false });
  if (c.author) plain(`${c.author}${c.date ? ` (${c.date})` : ''}.`);
  if (c.title) parts.push({ text: end(c.title), emphasis: true });
  else if (c.domain) parts.push({ text: `${c.domain}.`, emphasis: true });
  if (!c.author && c.date) plain(`(${c.date}).`);
  if (c.reference) plain(end(c.reference));
  if (!c.author && c.title && c.domain) plain(`${c.domain}.`);
  return parts;
};

export interface NumberedCitation {
  /** Its number in the whole list, from 1. */
  n: number;
  citation: Citation;
}

export interface NumberedGroup {
  chapter: ChapterHeading;
  citations: NumberedCitation[];
}

export interface NumberedReferences {
  total: number;
  /** Long lists start with their chapters folded. */
  folded: boolean;
  groups: NumberedGroup[];
}

/**
 * The bibliography numbered once across chapters; a group with no chapter
 * title is shown under `otherChapter`.
 */
export const numberReferences = (
  references: readonly CitationGroup[],
  otherChapter: string,
): NumberedReferences => {
  let n = 0;
  const groups = references.map((group) => ({
    chapter: group.chapter.title
      ? group.chapter
      : { ...group.chapter, title: otherChapter },
    citations: group.citations.map((citation) => {
      n += 1;
      return { n, citation };
    }),
  }));
  return { total: n, folded: n > FOLD_REFERENCES_ABOVE, groups };
};

/** "61 references · Links consulted on December 3, 2026." */
export const referencesLine = (
  total: number,
  checked: string | null,
  text: Pick<SourcesText, 'ref' | 'refs' | 'checkedOn'>,
  language: string,
): string => {
  const count = total === 1 ? text.ref : fill(text.refs, { n: total });
  return checked
    ? `${count} · ${fill(text.checkedOn, { date: formatDay(checked, language) })}`
    : count;
};
