/**
 * The course tab row as the academy orders it (`features.courseTabs` of its
 * config), applied by `get-tabs.tsx` after every tab is pushed.
 */
import { academy } from '../brands/academy.ts';
import type { Features } from '../brands/schema.ts';

/**
 * The course tabs in the academy's order. With `overviewHome`, the overview
 * comes first, pointing to the presentation page; the `last` tabs close the
 * row in their order. The defaults leave the row as it is.
 */
export const brandTabOrder = <T extends { id: string; href: string }>(
  tabs: T[],
  presentationHref: string,
  features: Pick<Features, 'courseTabs'> = academy.features,
): T[] => {
  const { overviewHome, last } = features.courseTabs;
  const overview = overviewHome
    ? tabs
        .filter((tab) => tab.id === 'overview')
        .map((tab) => ({ ...tab, href: presentationHref }))
    : [];
  const placed = (tab: T) =>
    (overviewHome && tab.id === 'overview') || last.includes(tab.id);
  const closing = last.flatMap((id) => tabs.filter((tab) => tab.id === id));
  return [...overview, ...tabs.filter((tab) => !placed(tab)), ...closing];
};
