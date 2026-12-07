/**
 * The academy this app is: the ONE module the app reads its config from,
 * `academy.features.*` for what it does. Visuals (logo, loaders, progress
 * marker, book cover…) are drawn through `@blms/ui` (its `brand`), which
 * `brand.vite.ts` fills from `academy.identity` of the same academy.
 */
import { brandConfig, selectBrandId } from './registry.ts';

export const academy = brandConfig(selectBrandId(import.meta.env?.VITE_BRAND));
