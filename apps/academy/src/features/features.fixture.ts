/**
 * Feature sets for the unit tests, whatever academy the checkout builds:
 * Plan ₿ Academy's defaults, and every added feature on with final steps as
 * tabs and the course row ordered.
 */
import { DEFAULT_FEATURES, type Features } from '../brands/schema.ts';

export const PLANB: Features = DEFAULT_FEATURES;

export const ALL_ON: Features = {
  ...DEFAULT_FEATURES,
  courseTabs: {
    overviewHome: true,
    last: [
      'exam',
      'diploma',
      'review',
      'aiAgent',
      'goFurther',
      'sources',
      'credits',
    ],
  },
  diploma: 'browser',
  finalSteps: 'tabs',
  quoteStyle: 'book',
  coverStyle: 'book',
  tutorialNav: 'tabs',
  book: true,
  aiPack: true,
  sources: true,
  furtherReading: true,
};
