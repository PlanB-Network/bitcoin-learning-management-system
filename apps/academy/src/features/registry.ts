import type { CourseChapterResponse, CourseResponse } from '@blms/types';
import type { Tab } from '#src/components/ui/secondary-navbar.tsx';
import { academy } from '../brands/academy.ts';
import type { Features } from '../brands/schema.ts';
import { aiPackFeature } from './ai-pack/ai-pack.ts';
import { bookFeature } from './book/book.ts';
import { finalStepFeatures } from './final-steps/final-steps.ts';
import { furtherFeature } from './further/further.ts';
import { simulatorFeature } from './simulator/simulator.ts';
import { sourcesFeature } from './sources/sources.ts';
import type { CourseFeatureData, Feature, LinkParams } from './types.ts';

/**
 * The added features, for an academy's feature set (each one off unless
 * the academy turns it on). Adding a feature = one entry here.
 *
 * Upstream files only call the three lookups below (one hook line each):
 * `get-tabs.tsx` (tabs), `courses-markdown-body.tsx` (links, through
 * `hooks.tsx`), `$chapterSlug.tsx` (right column, through `hooks.tsx`).
 * The first feature whose link pattern matches wins, so order matters.
 */
export const featureList = (
  features: Features = academy.features,
): readonly Feature[] => [
  simulatorFeature(features.simulatorOrigins),
  bookFeature(features),
  ...finalStepFeatures(features),
  aiPackFeature(features),
  furtherFeature(features),
  sourcesFeature(features),
];

/** The features of the academy this app is. */
export const FEATURES: readonly Feature[] = featureList();

export const getFeature = (
  id: string,
  features: readonly Feature[] = FEATURES,
): Feature | undefined => features.find((feature) => feature.id === id);

/** The feature that upgrades this link, with what it read from the URL. */
export const findLinkUpgrade = (
  href: string | undefined,
  features: readonly Feature[] = FEATURES,
): { feature: Feature; params: LinkParams } | null => {
  if (!href) return null;

  for (const feature of features) {
    const params = feature.link?.match(href);
    if (params) return { feature, params };
  }
  return null;
};

/** Course tabs added by features; empty when no feature applies. */
export const getFeatureTabs = (
  course: CourseResponse,
  features: readonly Feature[] = FEATURES,
  /** What the course pages loaded for the tabs (`useCourseFeatureData`). */
  data?: CourseFeatureData,
  /**
   * A key in a given language, for the tabs named in the course language
   * (`labelIn: 'course'`); without it, their label stays the key.
   */
  translateIn?: (key: string, language: string) => string,
): Tab[] =>
  features.flatMap(({ tab }) =>
    tab?.appliesTo(course, data)
      ? [
          {
            id: tab.id,
            label:
              tab.labelIn === 'course' && translateIn
                ? translateIn(tab.label, course.language)
                : tab.label,
            href: `/courses/${course.id}/${tab.path}`,
            ...(tab.onlyForLoggedIn === undefined
              ? {}
              : { onlyForLoggedIn: tab.onlyForLoggedIn }),
          },
        ]
      : [],
  );

/** Features with a tool for this chapter's right column. */
export const getChapterTools = (
  chapter: CourseChapterResponse,
  features: readonly Feature[] = FEATURES,
): Feature[] =>
  features.filter((feature) => feature.tool?.appliesTo(chapter) ?? false);
