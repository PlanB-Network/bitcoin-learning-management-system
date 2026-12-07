/**
 * An academy's accent colour (`identity.accent`) in place of Plan ₿'s
 * orange. The UI draws its orange through Tailwind's theme variables
 * (`--color-orange-50` … `--color-orange-1000`, `packages/ui/src/styles/global.css`),
 * so one `:root` rule written into `index.html` (`brand.vite.ts`) recolours
 * every `*-orange-*` class at once, and shadcn's `--primary` the buttons.
 *
 * The 12 shades are derived from the one colour the academy gives, by the
 * proportions of Plan ₿'s own scale around #ff5c00 (500): lighter shades mix
 * in white, darker ones black. From #ff5c00 they give Plan ₿'s scale back,
 * within rounding.
 *
 * Plain TypeScript, no Vite: the vite config and the unit tests read it.
 */

/** A colour the accent accepts: `#rrggbb`. */
export const isAccent = (value: unknown): value is string =>
  typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

/** Each shade: the share of white (positive) or black (negative) mixed in. */
const SHADES: readonly (readonly [string, number])[] = [
  ['50', 0.896],
  ['100', 0.718],
  ['200', 0.54],
  ['300', 0.362],
  ['400', 0.178],
  ['500', 0],
  ['600', -0.161],
  ['700', -0.322],
  ['800', -0.478],
  ['900', -0.639],
  ['950', -0.745],
  ['1000', -0.871],
];

const channels = (hex: string): number[] =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

const toHex = (values: number[]): string =>
  `#${values
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

/** The 12 shades of an accent, by shade name (`'50'` … `'1000'`). */
export const accentScale = (accent: string): Record<string, string> => {
  if (!isAccent(accent)) throw new Error(`accent "${accent}" is not #rrggbb`);
  const base = channels(accent);
  return Object.fromEntries(
    SHADES.map(([shade, mix]) => [
      shade,
      toHex(base.map((c) => (mix >= 0 ? c + (255 - c) * mix : c * (1 + mix)))),
    ]),
  );
};

/**
 * The accent as shadcn's `--primary` writes it (`h, s%, l%`, `global.css`):
 * buttons draw `bg-primary`.
 */
export const accentHsl = (accent: string): string => {
  const [r, g, b] = channels(accentScale(accent)['500']).map((c) => c / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const h =
    d === 0
      ? 0
      : max === r
        ? ((g - b) / d + 6) % 6
        : max === g
          ? (b - r) / d + 2
          : (r - g) / d + 4;
  const round = (n: number) => Math.round(n * 10) / 10;
  return `${round(h * 60)}, ${round(s * 100)}%, ${round(l * 100)}%`;
};

/**
 * The rule that recolours the UI's orange with the accent: the theme's 12
 * orange shades and `--primary`, light and dark. Not in a CSS layer, so it
 * wins over Tailwind's layered theme wherever the page puts it.
 */
export const accentCss = (accent: string): string =>
  `:root,.dark{${[
    ...Object.entries(accentScale(accent)).map(
      ([shade, hex]) => `--color-orange-${shade}:${hex}`,
    ),
    `--primary:${accentHsl(accent)}`,
  ].join(';')}}`;
