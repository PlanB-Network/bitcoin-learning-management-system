/**
 * Sections of the LMS an academy can turn off (`features.sections` of its
 * config, `schema.ts`).
 *
 * Every section is on unless the academy sets it to false. A section that is
 * off keeps its code: its links, menu entries and blocks are not rendered
 * (they ask `isSectionOn` or `isSectionHidden`), and its URLs send back to
 * the home page (`routes/__root.tsx`).
 */
import { academy } from './academy.ts';
import type { Sections } from './schema.ts';

/** The URL prefixes of each section (with or without the language). */
export const SECTION_PATHS: Record<keyof Sections, readonly string[]> = {
  events: ['/events', '/dashboard/administration/bookings'],
  calendar: ['/calendar'],
  liveClasses: ['/live-classes'],
  educatorContent: [
    '/educator-content',
    '/educator-content-guide',
    '/dashboard/administration/educator-content',
  ],
  careerPortal: ['/career-portal', '/dashboard/administration/careers'],
  certifications: ['/certifications'],
  conferences: ['/resources/conferences'],
  labs: ['/plan-b-labs'],
  about: ['/about'],
};

/** True unless the academy turned the section off. */
export const isSectionOn = (
  section: keyof Sections,
  sections: Partial<Sections> = academy.features.sections,
): boolean => sections[section] !== false;

/** The URL prefixes of every section that is off. */
export const hiddenPaths = (
  sections: Partial<Sections> = academy.features.sections,
): string[] =>
  (Object.keys(SECTION_PATHS) as (keyof Sections)[])
    .filter((section) => !isSectionOn(section, sections))
    .flatMap((section) => SECTION_PATHS[section]);

const startsWithSection = (path: string, section: string): boolean =>
  path === section || path.startsWith(`${section}/`);

/**
 * True when a path (with or without its leading language, with or without a
 * query) belongs to a section that is off.
 */
export const isSectionHidden = (
  path: string | undefined,
  hidden: readonly string[] = hiddenPaths(),
): boolean => {
  if (!path) return false;

  const clean = path.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  const withoutLanguage = clean.replace(/^\/[^/]+/, '') || '/';

  return hidden.some(
    (section) =>
      startsWithSection(clean, section) ||
      startsWithSection(withoutLanguage, section),
  );
};
