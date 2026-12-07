import {
  Button,
  ButtonWithArrow,
  Checkbox,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  cn,
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@blms/ui';
import { type ReactNode, useId, useRef, useState } from 'react';
import { TbChevronDown, TbRefresh, TbSettings, TbX } from 'react-icons/tb';
import { CompletedExamAnswer } from '#src/routes/$lang/_course/courses/-components/quizz/completed-exam-answer.tsx';
import { formatTextCodeblock } from '#src/routes/$lang/_course/courses/-components/quizz/quizz-card-question.tsx';
import type { DiplomaQuestion } from './diploma.ts';
import { AnswerButton, Note, SectionTitle } from './exam-stages.tsx';
import { filterTags, practiceCounters, practiceView } from './flow.ts';
import type { PracticeState } from './practice.ts';
import {
  canFilter,
  draftOf,
  type FilterDraft,
  type FilterOptions,
  filterCounts,
  filterOfDraft,
  noFilter,
  type PracticeFilter,
  partTick,
  type TopicPart,
  toggled,
  withPart,
} from './practice-filter.ts';
import type { DiplomaText } from './text.ts';

/** A small rounded counter or tag in the practice header. */
const pill =
  'inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full border border-neutral-500 bg-white px-2.5 md:px-3 py-[3px] md:py-1 text-xs md:text-sm font-medium tabular-nums text-orange-1000';

/**
 * The practice test of the exam tab: one question at a time, the answer and
 * its explanation right after, the counters, and the filter. It writes the
 * practice only (through its handlers), never the exam or the diploma.
 * An answered question shows its answers as upstream's review does
 * (`CompletedExamAnswer`: the right one green, a wrong pick red).
 */
export const PracticeStage = ({
  text,
  modes,
  practice,
  byId,
  pool,
  offered,
  filter,
  activeIds,
  onAnswer,
  onNext,
  onRestart,
  onFilter,
}: {
  text: DiplomaText;
  /** The exam / practice choice drawn above. */
  modes: ReactNode;
  practice: PracticeState;
  byId: ReadonlyMap<string, DiplomaQuestion>;
  pool: readonly DiplomaQuestion[];
  offered: FilterOptions;
  filter: PracticeFilter;
  activeIds: readonly string[];
  onAnswer: (order: number) => void;
  onNext: () => void;
  onRestart: () => void;
  onFilter: (filter: PracticeFilter) => void;
}) => {
  const view = practiceView(practice, byId);
  if (!view)
    return (
      <>
        {modes}
        <Note warn>{text.noQuestions}</Note>
      </>
    );
  const counters = practiceCounters(practice, activeIds, text);
  const { question, answers, given } = view;
  const answered = given !== null;

  return (
    <>
      {modes}
      <section
        data-practice
        className="flex flex-col w-full rounded-2xl overflow-hidden border-2 border-neutral-1000 dark:border-neutral-400"
      >
        <header className="flex flex-col gap-4 bg-orange-100 border-b-2 border-neutral-1000 dark:border-neutral-400 px-4 py-3 md:px-7 md:py-5">
          <h2 className="body-medium-16px md:text-[32px] md:leading-tight font-bold uppercase tracking-[.5px] text-orange-1000">
            {text.modePractice}
          </h2>
          {/* One line on a phone: the row scrolls sideways rather than wrapping */}
          <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] md:flex-wrap md:overflow-visible">
            {canFilter(offered) && (
              <FilterPanel
                text={text}
                pool={pool}
                offered={offered}
                filter={filter}
                onApply={onFilter}
              >
                <button
                  type="button"
                  className={cn(pill, 'hover:border-orange-1000')}
                >
                  <TbSettings size={14} aria-hidden />
                  <span>{text.filterOpen}</span>
                </button>
              </FilterPanel>
            )}
            {counters.started && (
              <button
                type="button"
                className={cn(pill, 'hover:border-orange-1000')}
                onClick={onRestart}
              >
                <TbRefresh size={14} aria-hidden />
                <span>{text.practiceRestart}</span>
              </button>
            )}
            {filterTags(filter, offered, text).map((tag) => (
              <span
                key={tag}
                data-filter-sum
                className={cn(
                  pill,
                  'border-orange-500 bg-orange-50 text-orange-700',
                )}
              >
                {tag}
              </span>
            ))}
            {counters.started && (
              <>
                <span className={pill} data-stat="answered">
                  {counters.answered}
                </span>
                <span className={pill} data-stat="percent">
                  {counters.percent}
                </span>
              </>
            )}
            <span className={pill} data-stat="seen">
              {counters.seen}
            </span>
          </div>
        </header>
        <div className="flex flex-col items-center gap-6 md:gap-10 bg-neutral-50 px-2.5 py-5 md:px-10 md:pt-9 md:pb-7">
          <article
            data-question={question.id}
            className="flex flex-col gap-4 md:gap-5 w-full max-w-[584px]"
          >
            <p className="body-medium-16px md:subtitle-large-med-20px text-neutral-1000">
              {formatTextCodeblock(question.question)}
            </p>
            <div className="flex flex-col gap-2.5 md:gap-3.5">
              {answers.map((a, j) =>
                answered ? (
                  <CompletedExamAnswer
                    key={a.order}
                    answer={a.text}
                    answerIndex={j}
                    answerOrder={a.order}
                    correctAnswer={0}
                    selectedAnswer={given}
                  />
                ) : (
                  <AnswerButton
                    key={a.order}
                    index={j}
                    text={a.text}
                    picked={false}
                    onClick={() => onAnswer(a.order)}
                  />
                ),
              )}
            </div>
            {answered && (
              <>
                <output
                  data-feedback={given === 0 ? 'right' : 'wrong'}
                  className={cn(
                    'flex flex-col gap-1.5 rounded-xl border-2 border-neutral-1000 px-4 py-3.5 text-[15px] leading-normal text-black',
                    given === 0 ? 'bg-green-50' : 'bg-red-50',
                  )}
                >
                  <span className="text-lg font-bold">
                    {given === 0 ? text.practiceRight : text.practiceWrong}
                  </span>
                  {given !== 0 && (
                    <span>
                      <strong>{text.practiceRightAnswer}</strong>{' '}
                      {view.right && formatTextCodeblock(view.right)}
                    </span>
                  )}
                  {view.explanation && (
                    <span className="text-neutral-800">
                      {formatTextCodeblock(view.explanation)}
                    </span>
                  )}
                </output>
                <ButtonWithArrow variant="primary" size="m" onClick={onNext}>
                  {text.practiceNext}
                </ButtonWithArrow>
              </>
            )}
          </article>
          <p className="body-14px text-neutral-600">{text.practiceNote}</p>
        </div>
      </section>
    </>
  );
};

/** A chip of the difficulty choice: ticked or not, with its count. */
const Chip = ({
  on,
  label,
  count,
  onClick,
  chipRef,
}: {
  on: boolean;
  label: string;
  count: number;
  onClick: () => void;
  chipRef?: (el: HTMLButtonElement | null) => void;
}) => (
  <button
    ref={chipRef}
    type="button"
    aria-pressed={on}
    onClick={onClick}
    className={cn(
      'inline-flex items-center gap-2 min-h-11 rounded-full border-2 px-3 md:px-3.5 py-2 text-sm md:text-[15px] font-medium',
      on
        ? 'border-orange-500 bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300'
        : 'border-neutral-200 bg-white text-black hover:border-neutral-500 dark:bg-neutral-900 dark:text-white dark:border-neutral-700',
    )}
  >
    {on && (
      <span aria-hidden className="font-bold">
        ✓
      </span>
    )}
    {label}
    <Count on={on}>{count}</Count>
  </button>
);

const Count = ({
  children,
  on = false,
}: {
  children: number;
  on?: boolean;
}) => (
  <span
    className={cn(
      'rounded-full px-2 py-0.5 text-xs font-medium tabular-nums',
      on
        ? 'bg-orange-100 text-orange-1000'
        : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
    )}
  >
    {children}
  </span>
);

/** A part of the course in the panel: its box, its count, its chapters. */
const Topic = ({
  part,
  label,
  draft,
  counts,
  text,
  onChange,
}: {
  part: TopicPart;
  label: string;
  draft: FilterDraft;
  counts: Map<string, number>;
  text: DiplomaText;
  onChange: (chapters: string[]) => void;
}) => {
  const id = useId();
  const single = part.chapters.length === 1;
  const count = part.chapters.reduce(
    (sum, c) => sum + (counts.get(c.id) ?? 0),
    0,
  );
  const row = (
    <div className="flex items-center gap-2 min-h-[52px] py-1 pr-1 pl-3">
      <Checkbox
        id={id}
        checked={partTick(part, draft.chapters)}
        onCheckedChange={(on) =>
          onChange(withPart(draft.chapters, part, on === true))
        }
        className="size-5"
      />
      <label
        htmlFor={id}
        className="flex-1 min-w-0 min-h-11 flex items-center font-medium text-[15px] leading-snug cursor-pointer [overflow-wrap:anywhere]"
      >
        {label}
      </label>
      <Count>{count}</Count>
      {single ? (
        <span className="size-11 shrink-0" />
      ) : (
        <CollapsibleTrigger
          aria-label={text.filterShowChapters(label)}
          className="group size-11 shrink-0 inline-flex items-center justify-center rounded-[10px] hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          <TbChevronDown
            size={20}
            className="transition-transform group-data-[state=open]:rotate-180"
          />
        </CollapsibleTrigger>
      )}
    </div>
  );
  if (single) return <li>{row}</li>;
  return (
    <li>
      <Collapsible>
        {row}
        <CollapsibleContent>
          <ul className="bg-neutral-50 dark:bg-neutral-800 border-t border-neutral-100 dark:border-neutral-700 py-1">
            {part.chapters.map((c) => (
              <Chapter
                key={c.id}
                label={`${c.number} ${c.title}`}
                on={draft.chapters.includes(c.id)}
                count={counts.get(c.id) ?? 0}
                onChange={() => onChange(toggled(draft.chapters, c.id))}
              />
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
};

const Chapter = ({
  label,
  on,
  count,
  onChange,
}: {
  label: string;
  on: boolean;
  count: number;
  onChange: () => void;
}) => {
  const id = useId();
  return (
    <li className="flex items-center gap-2 pl-8 pr-2 md:pl-11 md:pr-14">
      <Checkbox
        id={id}
        checked={on}
        onCheckedChange={onChange}
        className="size-5"
      />
      <label
        htmlFor={id}
        className="flex-1 min-w-0 min-h-11 flex items-center text-sm text-neutral-800 dark:text-neutral-200 cursor-pointer [overflow-wrap:anywhere]"
      >
        {label}
      </label>
      <Count>{count}</Count>
    </li>
  );
};

/**
 * The filter panel: difficulties and parts / chapters, the questions they
 * keep counted live; nothing changes before "Apply". A dialog over the
 * page, a sheet from the bottom on a phone.
 */
const FilterPanel = ({
  text,
  pool,
  offered,
  filter,
  onApply,
  children,
}: {
  text: DiplomaText;
  pool: readonly DiplomaQuestion[];
  offered: FilterOptions;
  filter: PracticeFilter;
  onApply: (filter: PracticeFilter) => void;
  /** The button that opens it. */
  children: ReactNode;
}) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<FilterDraft>(() =>
    draftOf(filter, offered),
  );
  const first = useRef<HTMLElement | null>(null);
  const counts = filterCounts(pool, filterOfDraft(draft, offered), offered);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(draftOf(filter, offered));
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          first.current?.focus();
        }}
        className={cn(
          'w-[min(600px,calc(100vw-32px))] max-w-none my-0 p-0 overflow-hidden max-h-[min(760px,calc(100dvh-64px))] text-black dark:bg-neutral-900 dark:text-white',
          'max-md:top-auto max-md:bottom-0 max-md:left-0 max-md:translate-x-0 max-md:translate-y-0 max-md:w-full max-md:max-h-[88dvh] max-md:rounded-b-none max-md:pb-[env(safe-area-inset-bottom)]',
        )}
      >
        <header className="flex items-center justify-between gap-3 bg-orange-100 border-b-2 border-neutral-1000 py-2.5 pr-2 pl-4 md:py-3.5 md:pr-3.5 md:pl-6">
          <DialogTitle className="text-start text-lg md:text-xl font-bold text-orange-1000">
            {text.filterTitle}
          </DialogTitle>
          <DialogClose
            aria-label={text.filterClose}
            className="size-11 shrink-0 inline-flex items-center justify-center rounded-[10px] border border-transparent text-orange-1000 hover:border-orange-1000 hover:bg-white/55"
          >
            <TbX size={22} aria-hidden />
          </DialogClose>
        </header>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-5 md:gap-6 p-4 md:px-6 md:pt-5 md:pb-6">
          {offered.difficulties.length > 0 && (
            <fieldset className="border-0 m-0 p-0 min-w-0">
              <legend className="p-0">
                <SectionTitle>{text.filterDifficulty}</SectionTitle>
              </legend>
              <div className="flex flex-wrap gap-2">
                {offered.difficulties.map((d, i) => (
                  <Chip
                    key={d.value}
                    chipRef={
                      i === 0
                        ? (el) => {
                            first.current = el;
                          }
                        : undefined
                    }
                    on={draft.difficulties.includes(d.value)}
                    label={text.difficultyName(d.value)}
                    count={counts.difficulties.get(d.value) ?? 0}
                    onClick={() =>
                      setDraft({
                        ...draft,
                        difficulties: toggled(draft.difficulties, d.value),
                      })
                    }
                  />
                ))}
              </div>
            </fieldset>
          )}
          {offered.parts.length > 0 && (
            <fieldset className="border-0 m-0 p-0 min-w-0">
              <legend className="p-0">
                <SectionTitle>{text.filterTopics}</SectionTitle>
              </legend>
              <div className="flex flex-wrap gap-x-4 gap-y-1 -mt-1 mb-2 text-sm">
                {(
                  [
                    [text.filterAll, offered.chapterIds],
                    [text.filterNone, []],
                  ] as const
                ).map(([label, chapters]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setDraft({ ...draft, chapters })}
                    className="px-0.5 py-1 font-medium text-orange-700 underline underline-offset-[3px] hover:text-orange-500 dark:text-orange-300"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <ul className="rounded-xl border border-neutral-200 dark:border-neutral-700 overflow-hidden divide-y divide-neutral-100 dark:divide-neutral-700">
                {offered.parts.map((p) => (
                  <Topic
                    key={p.chapters[0]?.id ?? p.title}
                    part={p}
                    label={
                      p.number === null
                        ? text.filterOther
                        : text.filterPart(p.number, p.title)
                    }
                    draft={draft}
                    counts={counts.chapters}
                    text={text}
                    onChange={(chapters) => setDraft({ ...draft, chapters })}
                  />
                ))}
              </ul>
            </fieldset>
          )}
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-neutral-200 dark:border-neutral-700 px-4 py-3 md:px-6 md:py-3.5">
          <p
            aria-live="polite"
            className={cn(
              'max-md:w-full text-sm md:text-[15px] font-semibold tabular-nums',
              counts.total === 0 && 'text-red-400',
            )}
          >
            {text.filterMatch(counts.total)}
          </p>
          <div className="flex gap-2 max-md:w-full md:ml-auto">
            <Button
              variant="outline"
              size="m"
              className="max-md:flex-1"
              onClick={() => setDraft(draftOf(noFilter(), offered))}
            >
              {text.filterReset}
            </Button>
            <Button
              variant="primary"
              size="m"
              className="max-md:flex-1"
              disabled={counts.total === 0}
              onClick={() => {
                setOpen(false);
                onApply(filterOfDraft(draft, offered));
              }}
            >
              {text.filterApply}
            </Button>
          </div>
        </footer>
      </DialogContent>
    </Dialog>
  );
};
