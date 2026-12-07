import { academy } from '../../brands/academy.ts';
import type { Feature, LinkParams } from '../types.ts';

/**
 * Simulator missions.
 *
 * The missions live in the content repo under
 * `simulators/<bench>/{simulator.yml, missions/<mission>/{mission.yml,
 * <lang>.yml}}`; the engine (JS) is a separate code base. A chapter points
 * to a mission by a plain markdown link to
 * `<engine origin>/m/<bench>/<mission>`: an academy that does not list the
 * origin shows that link; one that does turns it into a card that opens the
 * simulator next to the course, in an iframe that may run scripts.
 *
 * Only origins listed in `origins` are ever embedded: the academy's
 * `features.simulatorOrigins` (empty by default, so every mission link
 * stays the plain link upstream renders).
 */
export const SIMULATOR_LINK: {
  origins: readonly string[];
  path: RegExp;
} = {
  /**
   * Origins serving the engine, e.g. `https://simulator.example`.
   * Empty = no link is embedded.
   */
  origins: academy.features.simulatorOrigins,
  /** `/m/<bench>/<mission>`, folder names in `simulators/`. */
  path: /^\/m\/([a-z0-9][a-z0-9_-]*)\/([a-z0-9][a-z0-9_-]*)\/?$/i,
};

/** A configured origin as `URL.origin` writes it, or null if it is not one. */
const normalOrigin = (origin: string): string | null => {
  try {
    const url = new URL(origin);
    return url.protocol === 'https:' || url.protocol === 'http:'
      ? url.origin
      : null;
  } catch {
    return null;
  }
};

export const matchSimulatorLink = (
  href: string,
  config: typeof SIMULATOR_LINK = SIMULATOR_LINK,
): LinkParams | null => {
  const allowed = config.origins.map(normalOrigin);
  if (allowed.length === 0) return null;

  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null; // relative links never match: they would be broken on Academy
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!allowed.includes(url.origin)) return null;

  const found = config.path.exec(url.pathname);
  if (!found) return null;
  return { bench: found[1], mission: found[2] };
};

/** The feature, for a set of origins (the configured ones by default). */
export const simulatorFeature = (
  origins: readonly string[] = SIMULATOR_LINK.origins,
): Feature => ({
  id: 'simulator',
  link: {
    match: (href) => matchSimulatorLink(href, { ...SIMULATOR_LINK, origins }),
    load: () => import('./simulator-link.tsx'),
  },
});

export const simulator = simulatorFeature();
