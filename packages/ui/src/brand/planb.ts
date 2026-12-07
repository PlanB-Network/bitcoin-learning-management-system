/** Plan ₿ Academy's visual identity: the default of every brand slot. */
import croppedPill from '../assets/icons/cropped_pill.svg';
import loadingPill from '../assets/icons/loading_pill.svg';
import orangePill from '../assets/icons/orange_pill_color.svg';
import spinnerBlack from '../assets/icons/spinner_black.svg';
import spinnerOrange from '../assets/icons/spinner_orange.svg';
import faviconDev from '../assets/logo/favicon-dev.svg';
import logoBlack from '../assets/logo/pba-horizontal-black.svg';
import logoWhite from '../assets/logo/pba-horizontal-white.svg';
import type { Brand } from './types.ts';

export const siteName: Brand['siteName'] = 'Plan ₿ Academy';

export const logo: Brand['logo'] = { black: logoBlack, white: logoWhite };

// `main` is the app's public/favicon.svg, served as is.
export const favicon: Brand['favicon'] = {
  main: '/favicon.svg',
  dev: faviconDev,
};

export const loadingMark: Brand['loadingMark'] = {
  black: spinnerBlack,
  orange: spinnerOrange,
  boot: loadingPill,
};

export const progressMarker: Brand['progressMarker'] = {
  kind: 'image',
  src: orangePill,
};

export const dialogCorner: Brand['dialogCorner'] = croppedPill;

export const bookCover: Brand['bookCover'] = {
  background: '#0b0b0f',
  halo: '#ff5c00',
  accent: '#ff5c00',
  text: '#ffffff',
  mark: orangePill,
};
