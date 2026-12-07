/**
 * Every academy this code can build, and the ONE place that picks the one
 * being built: `VITE_BRAND` from Vite's env if set, else `selected.ts`.
 * `brand.vite.ts` (identity into `@blms/ui`, `index.html`) and `brand.ts`
 * (the app) both go through `selectBrandId` and `brandConfig`.
 */
import planb from './planb/config.ts';
import { type BrandConfig, type BrandInput, resolveBrand } from './schema.ts';
import { SELECTED_BRAND } from './selected.ts';

/** The academies, by folder name (`brands/<id>/config.ts`). */
export const BRANDS: Readonly<Record<string, BrandInput>> = { planb };

/** The academy to build: `VITE_BRAND` when set, else `selected.ts`. */
export const selectBrandId = (env: unknown): string =>
  (typeof env === 'string' && env.trim()) || SELECTED_BRAND;

/** An academy's config, defaults filled in; a clear error for an unknown id. */
export const brandConfig = (id: string): BrandConfig => {
  const input = Object.hasOwn(BRANDS, id) ? BRANDS[id] : undefined;
  if (!input) {
    throw new Error(
      `Unknown academy "${id}" (VITE_BRAND or src/brands/selected.ts). ` +
        `Known: ${Object.keys(BRANDS).join(', ')}. A new academy is a ` +
        `folder src/brands/${id}/ with a config.ts, listed in registry.ts.`,
    );
  }
  return resolveBrand(id, input);
};
