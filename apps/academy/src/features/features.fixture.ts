/**
 * Feature sets for the unit tests, whatever academy the checkout builds:
 * Plan ₿ Academy's defaults, and every added feature on with the course row
 * ordered.
 */
import { DEFAULT_FEATURES, type Features } from '../brands/schema.ts';

export const PLANB: Features = DEFAULT_FEATURES;

export const ALL_ON: Features = {
  ...DEFAULT_FEATURES,
  courseTabs: {
    overviewHome: true,
    last: ['credits'],
  },
  quoteStyle: 'book',
  coverStyle: 'book',
  tutorialNav: 'tabs',
  book: true,
};
