import {
  BasicModal,
  Button,
  ButtonWithArrow,
  cn,
  DialogClose,
  Input,
} from '@blms/ui';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { MdTimer } from 'react-icons/md';
import { TbRefresh } from 'react-icons/tb';
import { formatTextCodeblock } from '#src/routes/$lang/_course/courses/-components/quizz/quizz-card-question.tsx';
import {
  type Attempt,
  certifiedResult,
  type DiplomaQuestion,
  type DiplomaState,
  type ExamResult,
  examAnswers,
  secondsLeft,
} from './diploma.ts';
import {
  answeredCount,
  type DiplomaPart,
  examRules,
  formatTime,
  historyDate,
  PASS_PERCENT,
  reviewRows,
} from './flow.ts';
import type { ExamMode } from './practice.ts';
import type { DiplomaText } from './text.ts';

/**
 * The stages of the exam tab, drawn as Plan ₿ Academy's course exam draws
 * them (`exam-session.tsx`: orange header with numbered pills and a timer,
 * lettered answers; the presentation's instructions; a score and the
 * answers review), without a server. Upstream's components are tied to
 * the account exam (tRPC mutations, server results), so these are small
 * ones in the same style; question and answer text go through upstream's
 * `formatTextCodeblock`, the submit confirmation through `BasicModal`.
 */

/** A stage's title, in the accent. */
export const StageTitle = ({ children }: { children: ReactNode }) => (
  <h2 className="text-xl md:text-2xl font-semibold leading-tight text-orange-500 mb-3">
    {children}
  </h2>
);

/** A note in the margin of a stage (privacy, a warning). */
export const Note = ({
  children,
  warn = false,
}: {
  children: ReactNode;
  warn?: boolean;
}) => (
  <p
    className={cn(
      'body-14px border-l-[3px] bg-orange-50 dark:bg-orange-950 px-3.5 py-2.5 rounded-r-lg',
      warn ? 'border-orange-700' : 'border-orange-500',
    )}
  >
    {children}
  </p>
);

/** A small title above a list (history, review). */
export const SectionTitle = ({ children }: { children: ReactNode }) => (
  <p className="body-14px font-semibold uppercase tracking-[1.5px] text-neutral-600 dark:text-neutral-400 mb-2.5">
    {children}
  </p>
);

/** The choice at the top of the exam tab: the practice test first, then the final exam. */
export const ModeChoice = ({
  mode,
  text,
  onChange,
}: {
  mode: ExamMode;
  text: DiplomaText;
  onChange: (mode: ExamMode) => void;
}) => (
  <fieldset
    className="grid grid-cols-2 gap-2 md:gap-3 mb-5 md:mb-7 w-full border-0 p-0 m-0 min-w-0"
    aria-label={text.modeLabel}
  >
    {(
      [
        ['practice', text.modePractice, text.modePracticeHint],
        ['final', text.modeFinal, text.modeFinalHint],
      ] as const
    ).map(([value, name, hint]) => (
      <button
        key={value}
        type="button"
        aria-pressed={mode === value}
        onClick={() => onChange(value)}
        className={cn(
          'flex flex-col gap-1 text-start rounded-xl md:rounded-[14px] border-2 px-3 py-2.5 md:px-4 md:py-3.5 transition-colors',
          mode === value
            ? 'border-orange-500 bg-orange-50 dark:bg-orange-950'
            : 'border-neutral-200 bg-white hover:border-neutral-500 dark:bg-neutral-900 dark:border-neutral-700',
        )}
      >
        <span
          className={cn(
            'text-base md:text-lg font-semibold',
            mode === value
              ? 'text-orange-700 dark:text-orange-300'
              : 'text-black dark:text-white',
          )}
        >
          {name}
        </span>
        <span className="text-xs md:text-sm leading-snug text-neutral-700 dark:text-neutral-300">
          {hint}
        </span>
      </button>
    ))}
  </fieldset>
);

/** The presentation: what the exam is, its rules, the way in. */
export const IntroStage = ({
  text,
  poolSize,
  stored,
  hasResults,
  onStart,
  onResults,
}: {
  text: DiplomaText;
  poolSize: number;
  /** False when this browser keeps nothing. */
  stored: boolean;
  hasResults: boolean;
  onStart: () => void;
  onResults: () => void;
}) => {
  const rules = examRules(poolSize);
  return (
    <section className="flex flex-col gap-[18px] max-w-[816px] text-black dark:text-white">
      <StageTitle>{text.title}</StageTitle>
      <p className="body-16px">{text.intro}</p>
      <div className="body-16px">
        <strong className="font-medium">{text.instructions}</strong>
        <ul className="mt-1 pl-6 list-disc list-outside flex flex-col gap-1">
          {text
            .rules(rules.questions, rules.minutes, rules.pass)
            .map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
        </ul>
      </div>
      <Note>{text.privacy}</Note>
      {!stored && <Note warn>{text.noStorage}</Note>}
      {poolSize === 0 && <Note warn>{text.noQuestions}</Note>}
      <div className="flex flex-wrap items-center gap-3">
        <ButtonWithArrow
          variant="primary"
          size="m"
          disabled={poolSize === 0}
          onClick={onStart}
        >
          {text.start}
        </ButtonWithArrow>
        {hasResults && (
          <Button variant="outline" size="m" onClick={onResults}>
            {text.history}
          </Button>
        )}
      </div>
    </section>
  );
};

/** One lettered answer of a question: picked or not. */
export const AnswerButton = ({
  index,
  text,
  picked,
  onClick,
}: {
  index: number;
  text: string;
  picked: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    aria-pressed={picked}
    onClick={onClick}
    className="group flex w-full items-stretch rounded-lg border border-neutral-1000 overflow-hidden text-start cursor-pointer"
  >
    <span
      className={cn(
        'label-medium-med-16px md:title-large-24px text-neutral-1000 uppercase px-3 md:px-4 flex items-center',
        picked
          ? 'bg-orange-400'
          : 'bg-neutral-100 lg:group-hover:bg-neutral-300',
      )}
    >
      {String.fromCodePoint(97 + index)}
    </span>
    <span
      className={cn(
        'flex items-center w-full min-h-12 border-l border-neutral-1000 px-2 py-1.5 md:px-4 md:py-3 label-small-12px md:body-16px text-neutral-1000',
        picked ? 'bg-orange-100' : 'bg-white lg:group-hover:bg-neutral-200',
      )}
    >
      <span>{formatTextCodeblock(text)}</span>
    </span>
  </button>
);

/**
 * The timed exam: every question on the page, the numbered pills to jump
 * to one, the time left (sent at zero), the answered count, and "Send" with
 * its confirmation.
 */
export const ExamSession = ({
  text,
  attempt,
  questions,
  onAnswer,
  onSubmit,
}: {
  text: DiplomaText;
  attempt: Attempt;
  questions: readonly DiplomaQuestion[];
  onAnswer: (questionId: string, order: number) => void;
  onSubmit: () => void;
}) => {
  const [now, setNow] = useState(() => Date.now());
  const articles = useRef<(HTMLElement | null)[]>([]);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      const at = Date.now();
      setNow(at);
      if (secondsLeft(attempt, at) === 0) onSubmit();
    }, 1000);
    return () => clearInterval(timer);
  }, [attempt, onSubmit]);

  const answered = answeredCount(attempt);
  const missing = questions.length - answered;

  return (
    <section className="flex flex-col w-full rounded-2xl overflow-hidden border-2 border-neutral-1000 dark:border-neutral-400">
      <header className="flex flex-col gap-4 bg-orange-100 border-b-2 border-neutral-1000 dark:border-neutral-400 px-4 py-3 md:px-7 md:py-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="body-medium-16px md:text-[32px] md:leading-tight font-bold uppercase tracking-[.5px] text-orange-1000">
            {text.exam}
          </h2>
          <span
            title={text.timeLeft}
            className="inline-flex items-center gap-2 rounded-[10px] bg-orange-700 px-3.5 py-2 font-semibold text-white tabular-nums"
          >
            <MdTimer size={20} className="shrink-0" aria-hidden />
            <span>{formatTime(secondsLeft(attempt, now))}</span>
          </span>
        </div>
        <div className="flex flex-wrap gap-2 max-md:hidden">
          {questions.map((q, i) => (
            <button
              key={q.id}
              type="button"
              onClick={() =>
                articles.current[i]?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'start',
                })
              }
              className={cn(
                'size-8 flex justify-center items-center rounded-lg border border-neutral-500 text-neutral-1000 label-medium-med-16px',
                attempt.answers[q.id] !== undefined
                  ? 'bg-orange-400'
                  : 'bg-white',
              )}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <p className="body-14px text-neutral-700">
          {text.answered(answered, questions.length)}
        </p>
      </header>
      <div className="flex flex-col items-center gap-6 md:gap-10 bg-neutral-50 px-2.5 py-5 md:px-10 md:pt-9 md:pb-7">
        {questions.map((q, i) => (
          <article
            key={q.id}
            ref={(el) => {
              articles.current[i] = el;
            }}
            // below the page's fixed bars
            className="flex flex-col gap-4 md:gap-5 w-full max-w-[584px] scroll-mt-36"
          >
            <p className="body-medium-16px md:subtitle-large-med-20px text-neutral-1000">
              {i + 1}. {formatTextCodeblock(q.question)}
            </p>
            <div className="flex flex-col gap-2.5 md:gap-3.5">
              {examAnswers(q).map((a, j) => (
                <AnswerButton
                  key={a.order}
                  index={j}
                  text={a.text}
                  picked={attempt.answers[q.id] === a.order}
                  onClick={() => onAnswer(q.id, a.order)}
                />
              ))}
            </div>
          </article>
        ))}
        <BasicModal
          open={confirming}
          onOpenChange={setConfirming}
          trigger={
            <ButtonWithArrow variant="primary" size="m" className="self-center">
              {text.submit}
            </ButtonWithArrow>
          }
          title={text.confirmSubmit(missing)}
        >
          <div className="flex max-md:flex-wrap gap-4 w-full">
            <DialogClose asChild>
              <Button variant="outline" size="m" className="w-full">
                {text.noGoBack}
              </Button>
            </DialogClose>
            <Button
              variant="primary"
              size="m"
              className="w-full"
              onClick={() => {
                setConfirming(false);
                onSubmit();
              }}
            >
              {text.yesSubmit}
            </Button>
          </div>
        </BasicModal>
      </div>
    </section>
  );
};

/** A score, passed or not, with the count of right answers. */
export const ScoreCard = ({
  text,
  result,
  children,
}: {
  text: DiplomaText;
  result: ExamResult;
  children?: ReactNode;
}) => (
  <div
    data-result={result.passed ? 'pass' : 'fail'}
    className={cn(
      'flex flex-wrap items-center gap-[18px] md:gap-7 rounded-2xl border-2 border-neutral-1000 px-[18px] py-[18px] md:px-7 md:py-6 text-black',
      result.passed ? 'bg-green-50' : 'bg-neutral-50',
    )}
  >
    <span
      className={cn(
        'text-5xl md:text-[64px] font-extrabold leading-none tabular-nums',
        result.passed ? 'text-green-600' : 'text-red-400',
      )}
    >
      {text.percent(result.score)}
    </span>
    <div>
      <p className="text-2xl font-bold mb-1.5">
        {result.passed ? text.passed : text.failed}
      </p>
      <p className="body-16px">{text.correct(result.correct, result.total)}</p>
      {children}
    </div>
  </div>
);

/** The name the certificate shows, and the button that makes it. */
export const NameForm = ({
  text,
  name,
  onName,
}: {
  text: DiplomaText;
  name: string;
  onName: (name: string) => void;
}) => {
  const id = useId();
  return (
    <form
      className="flex flex-col gap-2.5 max-w-[560px]"
      onSubmit={(event) => {
        event.preventDefault();
        const input = event.currentTarget.elements.namedItem('name');
        onName(input instanceof HTMLInputElement ? input.value : '');
      }}
    >
      <label htmlFor={id} className="font-medium">
        {text.nameLabel}
      </label>
      <Input
        id={id}
        name="name"
        autoComplete="name"
        maxLength={80}
        required
        placeholder={text.namePlaceholder}
        defaultValue={name}
        className="text-lg"
      />
      <ButtonWithArrow type="submit" variant="primary" size="m">
        {text.getCertificate}
      </ButtonWithArrow>
    </form>
  );
};

/** Every attempt of this browser: date, score, verdict. */
const History = ({
  text,
  results,
}: {
  text: DiplomaText;
  results: readonly ExamResult[];
}) => (
  <div>
    <SectionTitle>{text.history}</SectionTitle>
    <table className="w-full max-w-[560px] border-collapse text-[15px]">
      <thead>
        <tr className="text-[13px] text-neutral-600 dark:text-neutral-400">
          <th className="text-start font-medium px-1.5 py-2 border-b border-neutral-100 dark:border-neutral-700">
            #
          </th>
          <th className="text-start font-medium px-1.5 py-2 border-b border-neutral-100 dark:border-neutral-700">
            {text.score}
          </th>
          <th className="border-b border-neutral-100 dark:border-neutral-700" />
        </tr>
      </thead>
      <tbody>
        {results.map((r, i) => (
          <tr
            key={`${r.startedAt}-${r.finishedAt}`}
            className="border-b border-neutral-100 dark:border-neutral-700"
          >
            <td className="px-1.5 py-2">
              {i + 1} · {historyDate(r.finishedAt)}
            </td>
            <td className="px-1.5 py-2">{text.percent(r.score)}</td>
            <td
              className={cn(
                'px-1.5 py-2 font-semibold',
                r.passed ? 'text-green-500' : 'text-red-400',
              )}
            >
              {r.passed ? text.passed : text.failed}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

/** The answers review: each question, opened on demand. */
const Review = ({
  text,
  result,
  byId,
}: {
  text: DiplomaText;
  result: ExamResult;
  byId: ReadonlyMap<string, DiplomaQuestion>;
}) => (
  <div>
    <SectionTitle>{text.review}</SectionTitle>
    {reviewRows(result, byId).map((row) => (
      <details
        key={row.id}
        className="border-b border-neutral-100 dark:border-neutral-700 py-2.5"
      >
        <summary className="flex items-baseline gap-2.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <span
            className={cn(
              'w-[22px] shrink-0 font-bold',
              row.ok ? 'text-green-500' : 'text-red-400',
            )}
          >
            {row.ok ? '✓' : '✗'}
          </span>
          <span>
            {row.number}. {formatTextCodeblock(row.question)}
          </span>
        </summary>
        <div className="flex flex-col gap-1.5 pt-2.5 pb-1 pl-8 text-[15px]">
          <p>
            <strong>{text.yourAnswer}</strong>{' '}
            <span
              className={cn(
                'font-semibold',
                row.ok ? 'text-green-500' : 'text-red-400',
              )}
            >
              {row.chosen === null
                ? text.noAnswer
                : formatTextCodeblock(row.chosen)}
            </span>
          </p>
          {!row.ok && (
            <p>
              <strong>{text.rightAnswer}</strong>{' '}
              {row.right && formatTextCodeblock(row.right)}
            </p>
          )}
          {row.explanation && (
            <p className="text-neutral-700 dark:text-neutral-300">
              {formatTextCodeblock(row.explanation)}
            </p>
          )}
        </div>
      </details>
    ))}
  </div>
);

/**
 * The result: the score, the way to the certificate when passed (a button
 * to the diploma tab in the exam part, the name form when everything is in
 * one place), retake, the history, the answers review.
 */
export const ResultStage = ({
  text,
  part,
  result,
  state,
  byId,
  onCertificate,
  onName,
  onRetake,
}: {
  text: DiplomaText;
  part: DiplomaPart;
  result: ExamResult;
  state: DiplomaState;
  byId: ReadonlyMap<string, DiplomaQuestion>;
  onCertificate?: () => void;
  onName: (name: string) => void;
  onRetake: () => void;
}) => {
  const certified = certifiedResult(state);
  return (
    <section className="flex flex-col gap-7 text-black dark:text-white">
      <StageTitle>{text.title}</StageTitle>
      <ScoreCard text={text} result={result}>
        {!result.passed && (
          <p className="body-14px text-neutral-600">
            {text.passHint(PASS_PERCENT)} {text.tryAgain}
          </p>
        )}
      </ScoreCard>
      {certified && part === 'exam' ? (
        <ButtonWithArrow variant="primary" size="m" onClick={onCertificate}>
          {text.getCertificate}
        </ButtonWithArrow>
      ) : certified ? (
        <NameForm text={text} name={state.name} onName={onName} />
      ) : null}
      <Button
        variant={certified ? 'outline' : 'primary'}
        size="m"
        className="gap-2.5"
        onClick={onRetake}
      >
        {text.retake}
        <TbRefresh size={18} aria-hidden />
      </Button>
      {state.results.length > 1 && (
        <History text={text} results={state.results} />
      )}
      <Review text={text} result={result} byId={byId} />
    </section>
  );
};
