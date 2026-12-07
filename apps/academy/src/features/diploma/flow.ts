/**
 * The steps of the diploma in the browser, as pure data: which stage each
 * part of the diploma may show, where it opens, and how an action moves it
 * (`diplomaReducer`, the state of `diploma-panel.tsx`). Also the small
 * computations the stages draw from (the exam's rules, the review rows,
 * the practice's question and counters, the filter's summary tags, the
 * certificate's data). Plain TypeScript, no DOM, no React: the unit tests
 * import it as is.
 */
import type { CertificateData } from './certificate.ts';
import {
  type Attempt,
  certifiedResult,
  type DiplomaQuestion,
  type DiplomaState,
  EXAM_QUESTION_COUNT,
  EXAM_QUESTION_DURATION_SECONDS,
  type ExamAnswer,
  type ExamResult,
  examAnswers,
  finishAttempt,
  PASS_RATIO,
  secondsLeft,
} from './diploma.ts';
import {
  type ExamMode,
  type PracticeState,
  practiceStats,
} from './practice.ts';
import {
  canFilter,
  type FilterOptions,
  filterScope,
  type PracticeFilter,
} from './practice-filter.ts';
import type { CertificateText, DiplomaText } from './text.ts';

export type Stage =
  | 'intro'
  | 'exam'
  | 'result'
  | 'practice'
  | 'name'
  | 'certificate'
  | 'locked';

/**
 * Which part of the diploma a host shows. `'all'`: everything in one place
 * (the diploma tab or the exam chapter, when the final steps are chapters).
 * When they are tabs (`../final-steps/`), the exam tab shows `'exam'`
 * (presentation, exam, result, and the practice test of `practice.ts`)
 * and the diploma tab `'certificate'`
 * (name, certificate, or a lock while the exam is not passed): the exam is
 * never drawn by the diploma tab, the certificate never by the exam tab.
 */
export type DiplomaPart = 'all' | 'exam' | 'certificate';

/** The stages each part may show; a move to any other is refused. */
export const PART_STAGES: Readonly<Record<DiplomaPart, readonly Stage[]>> = {
  all: ['intro', 'exam', 'result', 'certificate'],
  exam: ['intro', 'exam', 'result', 'practice'],
  certificate: ['locked', 'name', 'certificate'],
};

export const PASS_PERCENT = Math.round(PASS_RATIO * 100);

/**
 * Where a part opens, from what this browser remembers: an attempt under
 * way (still running) → the exam; results → the last result; nothing → the
 * presentation. The certificate part: passed → the certificate (the name
 * form while no name is set), otherwise the lock.
 */
export const openingStage = (
  part: DiplomaPart,
  state: Pick<DiplomaState, 'attempt' | 'results' | 'name'>,
): Stage => {
  if (part === 'certificate') {
    if (!certifiedResult(state as DiplomaState)) return 'locked';
    return state.name.trim() ? 'certificate' : 'name';
  }
  if (state.attempt) return 'exam';
  if (state.results.length > 0) return 'result';
  return 'intro';
};

/** What the diploma panel holds. */
export interface DiplomaModel {
  part: DiplomaPart;
  stage: Stage;
  /** What this browser remembers (`diploma.ts`), saved on every change. */
  state: DiplomaState;
  /** The result the result stage shows (the last one when null). */
  shown: ExamResult | null;
  /** Exam part: the final exam or the practice test. */
  mode: ExamMode;
  /** Counts the moves to a step: each one starts at the top of the page. */
  moves: number;
}

export type DiplomaAction =
  /** To a stage (refused when the part does not show it). */
  | { type: 'go'; stage: Stage }
  /** A new attempt (made by `startAttempt`). */
  | { type: 'start'; attempt: Attempt }
  /** Picks an answer, or takes it back when picked again. */
  | { type: 'answer'; questionId: string; order: number }
  /** Ends the attempt under way and shows its result. */
  | { type: 'submit'; now: number }
  /** The name for the certificate. */
  | { type: 'name'; name: string }
  /** Exam part: the final exam or the practice test. */
  | { type: 'mode'; mode: ExamMode };

/** True when the exam part may switch between the exam and the practice. */
export const canSetMode = (model: DiplomaModel): boolean =>
  model.part === 'exam' && !model.state.attempt;

/**
 * The stage actually drawn: a stage missing what it shows falls back as
 * the old view did (no attempt → presentation, no result → presentation,
 * no certificate → the name or the result, no pass → the lock).
 */
export const settleStage = (
  part: DiplomaPart,
  stage: Stage,
  state: DiplomaState,
  shown: ExamResult | null,
): Stage => {
  const allowed = (next: Stage) =>
    PART_STAGES[part].includes(next) ? next : stage;
  if (stage === 'exam' && !state.attempt) return allowed('intro');
  if (stage === 'result' && !shown && state.results.length === 0)
    return allowed('intro');
  if (
    stage === 'certificate' &&
    !(certifiedResult(state) && state.name.trim())
  ) {
    const next = part === 'certificate' ? openingStage(part, state) : 'result';
    return next === 'certificate'
      ? stage
      : settleStage(part, allowed(next), state, shown);
  }
  if (stage === 'name' && !certifiedResult(state)) return allowed('locked');
  return stage;
};

const go = (model: DiplomaModel, stage: Stage): DiplomaModel => {
  if (!PART_STAGES[model.part].includes(stage)) return model;
  return {
    ...model,
    stage: settleStage(model.part, stage, model.state, model.shown),
    moves: model.moves + 1,
  };
};

export const diplomaReducer = (
  model: DiplomaModel,
  action: DiplomaAction,
): DiplomaModel => {
  switch (action.type) {
    case 'go':
      return go(model, action.stage);
    case 'start': {
      if (
        action.attempt.questionIds.length === 0 ||
        !PART_STAGES[model.part].includes('exam')
      )
        return model;
      return go(
        {
          ...model,
          state: { ...model.state, attempt: action.attempt },
          shown: null,
        },
        'exam',
      );
    }
    case 'answer': {
      const attempt = model.state.attempt;
      if (!attempt || !attempt.questionIds.includes(action.questionId))
        return model;
      const answers = { ...attempt.answers };
      if (answers[action.questionId] === action.order)
        delete answers[action.questionId];
      else answers[action.questionId] = action.order;
      return {
        ...model,
        state: { ...model.state, attempt: { ...attempt, answers } },
      };
    }
    case 'submit': {
      const attempt = model.state.attempt;
      if (!attempt || !PART_STAGES[model.part].includes('exam')) return model;
      const result = finishAttempt(attempt, action.now);
      return go(
        {
          ...model,
          state: {
            ...model.state,
            attempt: null,
            results: [...model.state.results, result],
          },
          shown: result,
        },
        'result',
      );
    }
    case 'name': {
      const state = { ...model.state, name: action.name.trim().slice(0, 80) };
      return go(
        { ...model, state },
        state.name
          ? 'certificate'
          : model.part === 'certificate'
            ? 'name'
            : 'result',
      );
    }
    case 'mode': {
      if (!canSetMode(model)) return model;
      return go(
        { ...model, mode: action.mode },
        action.mode === 'practice'
          ? 'practice'
          : openingStage(model.part, model.state),
      );
    }
  }
};

/**
 * The panel as it opens: an attempt whose questions left the course is
 * dropped, an attempt whose time ran out is graded at once (its result
 * shown), the exam part reopens the practice when it was left there.
 */
export const openDiploma = ({
  part,
  state,
  resumable,
  now,
  storedMode,
}: {
  part: DiplomaPart;
  state: DiplomaState;
  /** False when the stored attempt asks questions the course no longer has. */
  resumable: boolean;
  now: number;
  /** The remembered choice of the exam tab (`loadExamMode`). */
  storedMode: ExamMode;
}): DiplomaModel => {
  const mode: ExamMode =
    part === 'exam' && !state.attempt ? storedMode : 'final';
  const model: DiplomaModel = {
    part,
    stage: 'intro',
    state,
    shown: null,
    mode,
    moves: 0,
  };
  if (part !== 'certificate') {
    const opened =
      state.attempt && !resumable
        ? { ...model, state: { ...state, attempt: null } }
        : model;
    const attempt = opened.state.attempt;
    if (attempt && secondsLeft(attempt, now) === 0) {
      return { ...diplomaReducer(opened, { type: 'submit', now }), moves: 0 };
    }
    const stage =
      part === 'exam' && mode === 'practice' && !attempt
        ? 'practice'
        : openingStage(part, opened.state);
    return {
      ...opened,
      stage: settleStage(part, stage, opened.state, null),
    };
  }
  return {
    ...model,
    stage: settleStage(part, openingStage(part, state), state, null),
  };
};

// ---- what the stages draw ----

/** `m:ss`. */
export const formatTime = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** The presentation's rules: how many questions, how many minutes. */
export const examRules = (
  poolSize: number,
): { questions: number; minutes: number; pass: number } => {
  const questions =
    Math.min(EXAM_QUESTION_COUNT, poolSize) || EXAM_QUESTION_COUNT;
  return {
    questions,
    minutes: Math.ceil((questions * EXAM_QUESTION_DURATION_SECONDS) / 60),
    pass: PASS_PERCENT,
  };
};

/** The questions of an attempt, or null when one left the course. */
export const attemptQuestions = (
  attempt: Attempt,
  byId: ReadonlyMap<string, DiplomaQuestion>,
): DiplomaQuestion[] | null => {
  const questions = attempt.questionIds.map((id) => byId.get(id));
  return questions.every(Boolean) ? (questions as DiplomaQuestion[]) : null;
};

export const answeredCount = (attempt: Attempt): number =>
  attempt.questionIds.filter((id) => attempt.answers[id] !== undefined).length;

/** The best score so far, passed or not (the lock's "best score"). */
export const bestResult = (results: readonly ExamResult[]): ExamResult | null =>
  results.reduce<ExamResult | null>(
    (top, r) => (!top || r.score > top.score ? r : top),
    null,
  );

/** One question of the answers review. */
export interface ReviewRow {
  id: string;
  /** 1-based. */
  number: number;
  question: string;
  ok: boolean;
  /** The answer given, null when none. */
  chosen: string | null;
  right: string | null;
  explanation: string | null;
}

/** The answers review of a result, in the order the questions were asked. */
export const reviewRows = (
  result: ExamResult,
  byId: ReadonlyMap<string, DiplomaQuestion>,
): ReviewRow[] =>
  result.questionIds.flatMap((id, i) => {
    const q = byId.get(id);
    if (!q) return [];
    const answers = examAnswers(q);
    return [
      {
        id,
        number: i + 1,
        question: q.question,
        ok: result.answers[id] === 0,
        chosen:
          answers.find((a) => a.order === result.answers[id])?.text ?? null,
        right: answers.find((a) => a.order === 0)?.text ?? null,
        explanation: q.explanation?.trim() || null,
      },
    ];
  });

/** The practice's current question, its answers and the answer given. */
export interface PracticeView {
  question: DiplomaQuestion;
  answers: ExamAnswer[];
  /** The order picked, null before an answer. */
  given: number | null;
  right: string | null;
  explanation: string | null;
}

export const practiceView = (
  practice: PracticeState,
  byId: ReadonlyMap<string, DiplomaQuestion>,
): PracticeView | null => {
  const id = practice.queue[0];
  const question = id === undefined ? undefined : byId.get(id);
  if (!question) return null;
  const answers = examAnswers(question);
  return {
    question,
    answers,
    given: practice.last?.id === question.id ? practice.last.order : null,
    right: answers.find((a) => a.order === 0)?.text ?? null,
    explanation: question.explanation?.trim() || null,
  };
};

/** The practice's three counters, as written in its header. */
export const practiceCounters = (
  practice: PracticeState,
  activeIds: readonly string[],
  text: Pick<
    DiplomaText,
    'practiceAnswered' | 'practiceCorrect' | 'practiceSeen' | 'percent'
  >,
): { started: boolean; answered: string; percent: string; seen: string } => {
  const stats = practiceStats(practice, activeIds.length, activeIds);
  return {
    // Before the first answer, only the questions count says something
    started: stats.answered > 0,
    answered: text.practiceAnswered(stats.answered),
    percent: text.practiceCorrect(text.percent(stats.percent)),
    seen: text.practiceSeen(stats.seen, stats.total),
  };
};

/**
 * The filter in force as short tags for the practice header: the
 * difficulties, the whole parts by number, the chapters, "other questions".
 */
export const filterTags = (
  filter: PracticeFilter,
  offered: FilterOptions,
  text: Pick<
    DiplomaText,
    'difficultyName' | 'filterParts' | 'filterChapters' | 'filterOther'
  >,
): string[] => {
  if (!canFilter(offered)) return [];
  const scope = filterScope(filter, offered);
  if (!scope) return [];
  const tags: string[] = [];
  if (scope.difficulties)
    tags.push(scope.difficulties.map(text.difficultyName).join(', '));
  const numbered = scope.parts
    .filter((n): n is number => n !== null)
    .map(String);
  if (numbered.length > 0) tags.push(text.filterParts(numbered));
  if (scope.chapters.length > 0) tags.push(text.filterChapters(scope.chapters));
  if (scope.parts.includes(null)) tags.push(text.filterOther);
  return tags;
};

/** The certificate of the best passed result, null before a pass and a name. */
export const certificateDataOf = (
  state: DiplomaState,
  course: { title: string; code: string; lang: string },
  text: CertificateText,
  brand: CertificateData['brand'],
): CertificateData | null => {
  const result = certifiedResult(state);
  if (!result || !state.name.trim()) return null;
  return {
    name: state.name.trim(),
    courseTitle: course.title,
    courseCode: course.code,
    lang: course.lang,
    text,
    date: result.finishedAt,
    score: result.score,
    brand,
  };
};

/** A history date, in the reader's locale. */
export const historyDate = (ms: number): string =>
  new Date(ms).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
  });
