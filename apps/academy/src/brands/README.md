# Academies

One code base, several academies. Each academy is a folder here: `<id>/config.ts` (and its files, under
`<id>/assets/`). A config states only what differs from Plan ₿ Academy: `planb/config.ts` is empty.

| File | Role |
|---|---|
| `schema.ts` | The config's types, `DEFAULT_FEATURES` (Plan ₿ Academy's), `defineBrand`, `resolveBrand` (defaults filled in, mistakes refused) |
| `registry.ts` | The academies by id; `selectBrandId` (which one is built) and `brandConfig` (its resolved config) |
| `selected.ts` | **The one line a deployment changes**: the academy built when `VITE_BRAND` is not set |
| `academy.ts` | The app's one accessor: `academy.features.*` (named apart from `@blms/ui`'s `brand`, the identity slot) |
| `sections.ts` | The URLs of each Plan ₿ section an academy may switch off |

## A config

- `identity`: site name, accent colour (`#rrggbb`, in place of Plan ₿'s orange: `accent.ts`), logo (light and dark), favicon, loading marks, progress marker, dialog corner, book
  cover colours and mark. Files are named relative to the academy's folder. A slot left out keeps Plan ₿
  Academy's value (`packages/ui/src/brand/planb.ts`).
- `features`: Plan ₿ sections on/off (`sections`), the course tab row (`courseTabs`), `diploma`, `finalSteps`,
  `quoteStyle`, `coverStyle`, `tutorialNav`, the `book`, `aiPack`, `sources` and `furtherReading` tabs,
  `simulatorOrigins`, and the chapter `mentor` (an AI chat; upstream shows it on test environments only). Every one is documented in `schema.ts`; every default is Plan ₿ Academy's behaviour.

## Which academy is built

`VITE_BRAND` (environment or a Vite `.env` file) names it; without it, `selected.ts` does. Upstream ships
`SELECTED_BRAND = 'planb'`; a fork that builds another academy changes that line and nothing else outside its
folder. The vite plugin (`apps/academy/brand.vite.ts`) and the app (`academy.ts`) both resolve the id with
`selectBrandId` from the same Vite env, so they always agree. An unknown id stops the build with the list of
known academies.

## How the config reaches the screen

- **Identity**: `brand.vite.ts` builds the `brand` module of `@blms/ui` from `identity` (the academy's files
  where it sets a slot, `planb.ts` elsewhere) and writes the title, tab icon, boot mark and accent colour into `index.html`.
  Pages draw it only through `@blms/ui`: `BrandLogo`, `ProgressMarker`, `Loader` / `InlineLoader` /
  `BootLoader`, the dialogs, and `brand.*` (from `@blms/ui`) for plain HTML and the site name.
- **Features**: code reads `academy.features.*` from `#src/brands/academy.ts`. Helpers that hold a rule take the
  feature set as a parameter, defaulting to `academy.features` (`isSectionOn`, `brandTabOrder`,
  `usesBookCover`, the feature tabs of `src/features/`), so tests pass a set of their own.

## Add an academy in 5 steps

1. Create `src/brands/<id>/config.ts` with `export default defineBrand({ identity: {…}, features: {…} })`,
   stating only what differs from Plan ₿ Academy.
2. Put its files (logo, favicon, spinners, book cover mark) in `src/brands/<id>/assets/` and name them in
   `identity` as `assets/<file>`.
3. List it in `BRANDS` of `registry.ts` (the registry test fails until every folder is listed).
4. Build it with `VITE_BRAND=<id>`, or make it the checkout's default in `selected.ts`.
5. Run the tests: `brands.test.ts` validates every config and checks its files exist; `brand-vite.test.ts`
   brands the real `index.html` with it. Academy-specific expectations go in `<id>/config.test.ts`.

## Guards

`brand-guard.test.ts` fails if a file outside this folder and `packages/ui/src/brand/` imports a logo,
favicon, pill, spinner or loader asset, or draws a loading visual of its own. `sections-guard.test.ts` fails
on a link to events, conferences or Labs that does not ask `isSectionOn` / `isSectionHidden`.
