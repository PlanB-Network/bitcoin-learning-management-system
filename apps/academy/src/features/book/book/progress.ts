/**
 * The book's progress: one bar for the real stages of
 * making the book in the browser — the HTML (chapter by chapter), the
 * images (loaded / total), the layout (blocks placed / total). Each stage
 * has a weight; the bar is the sum of the finished stages plus the share
 * of the current one, and never goes back.
 */

export type Stage = 'html' | 'images' | 'pages';
export const STAGES: readonly Stage[] = ['html', 'images', 'pages'];

export type Weights = Record<Stage, number>;

/** Images usually take longest (they come over the network). */
export const DEFAULT_WEIGHTS: Weights = {
  html: 0.25,
  images: 0.5,
  pages: 0.25,
};

const fraction = (done: number, total: number) =>
  total <= 0 ? 1 : Math.min(1, Math.max(0, done / total));

/** Where the bar is for `done / total` of `stage` (0 to 1). */
export function overall(
  stage: Stage,
  done: number,
  total: number,
  weights: Weights = DEFAULT_WEIGHTS,
): number {
  const sum = STAGES.reduce((acc, s) => acc + weights[s], 0) || 1;
  let before = 0;
  for (const s of STAGES) {
    if (s === stage) break;
    before += weights[s];
  }
  return (before + weights[stage] * fraction(done, total)) / sum;
}

export interface ProgressStep {
  value: number;
  stage: Stage;
  done: number;
  total: number;
}

export interface Progress {
  report(stage: Stage, done: number, total: number): void;
  /**
   * New weights for the stages not started yet (e.g. a book without
   * images): they share what is left of the bar from where it is now.
   */
  replan(weights: Partial<Weights>): void;
  readonly value: number;
}

/** A bar that only moves forward; `onChange` gets every new position. */
export function createProgress(
  onChange: (step: ProgressStep) => void,
  weights: Weights = DEFAULT_WEIGHTS,
): Progress {
  let value = 0;
  // The rest of the bar is laid out from `origin`, over `span`.
  let origin = 0;
  let span = 1;
  let plan: Weights = { ...weights };
  let current: Stage = 'html';

  return {
    get value() {
      return value;
    },
    report(stage, done, total) {
      current = stage;
      const next = Math.min(
        1,
        origin + span * overall(stage, done, total, plan),
      );
      if (next > value) value = next;
      onChange({ value, stage, done, total });
    },
    replan(changes) {
      const index = STAGES.indexOf(current);
      plan = { ...plan, ...changes };
      // Stages already done weigh nothing now; the rest fills value..1.
      for (const s of STAGES.slice(0, index + 1)) plan[s] = 0;
      origin = value;
      span = 1 - value;
    },
  };
}

/** A stage line under the bar: "Images 34 / 85" from "Images {done} / {total}". */
export const stageLine = (
  template: string,
  values: { done?: number; total?: number; pages?: number },
): string =>
  template.replace(
    /\{(done|total|pages)\}/g,
    (_m, key: 'done' | 'total' | 'pages') => String(values[key] ?? ''),
  );

/**
 * The bar of the print window's waiting screen (`print.ts`): the thin
 * rounded line of the LMS progress bars, filled in the brand's marker
 * colour, the marker (a rounded upright stroke) at its end.
 */
export const PROGRESS_CSS = `
.lv-track { position: relative; width: min(420px, 100%); height: 6px; border-radius: 999px; background: color-mix(in srgb, var(--lv-accent, #FF5C00) 16%, #fff); }
.lv-fill { position: absolute; left: 0; top: 0; bottom: 0; width: 0; border-radius: 999px; background: var(--lv-accent, #FF5C00); transition: width 0.25s ease-out; }
.lv-fill::after { content: ''; position: absolute; right: -2px; top: -5px; width: 4px; height: 16px; border-radius: 999px; background: var(--lv-accent, #FF5C00); }
.lv-step { margin: 0; min-height: 1.4em; font-size: 12px; color: #71717a; font-variant-numeric: tabular-nums; }
@media (prefers-reduced-motion: reduce) { .lv-fill { transition: none; } }
`;
