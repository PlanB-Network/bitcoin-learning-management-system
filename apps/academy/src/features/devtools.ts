/**
 * The TanStack devtools, in development, only on an explicit opt-in:
 * `VITE_SHOW_DEVTOOLS=1` in the environment, or `?devtools` in the URL. A
 * preview served by the Vite dev server otherwise shows their badge to
 * every visitor.
 */
export const wantsDevtools = (
  env: Readonly<Record<string, unknown>>,
  search: string,
): boolean =>
  env.VITE_SHOW_DEVTOOLS === '1' ||
  env.VITE_SHOW_DEVTOOLS === 'true' ||
  new URLSearchParams(search).has('devtools');

/** The opt-in, read from Vite's env and this page's address. */
export const showDevtools = (): boolean =>
  wantsDevtools(
    import.meta.env ?? {},
    typeof window === 'undefined' ? '' : window.location.search,
  );
