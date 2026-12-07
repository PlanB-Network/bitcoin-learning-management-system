import {
  Button,
  brand,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  cn,
  Loader,
  Textarea,
} from '@blms/ui';
import { useQuery } from '@tanstack/react-query';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { TbChevronDown } from 'react-icons/tb';
import { PageLayout } from '#src/components/page-layout.tsx';
import { CourseContext } from '#src/providers/courseContext.tsx';
import { courseNavbar } from '#src/routes/$lang/_course/courses/$courseSlug/-utils/course-navbar.tsx';
import { trpc } from '#src/utils/trpc.ts';
import { scrollPageToTop } from '../scroll.ts';
import { fill } from '../text.ts';
import { useInterfaceLanguage, useTranslate } from '../use-translate.ts';
import {
  type AgentText,
  agentText,
  packContents,
  packSizeLine,
  suggestedPrompts,
} from './ai-pack.ts';
import {
  clipboardCopy,
  copySelection,
  downloadMarkdown,
  selectContents,
} from './clipboard.ts';
import { buildPack, packCourseOf, packWords } from './pack.ts';

/**
 * The AI pack tab (feature `aiPack`). Open to everyone. The pack is made
 * here, in the browser, from the course the page already holds and the
 * PUBLIC read-only query of the course's quiz questions (the same as the
 * browser exam); nothing is sent.
 */
export const AiPackPage = () => {
  const { course, courseProgress, isLoggedIn, isCoursePaid, featureData } =
    useContext(CourseContext);
  // The page speaks the interface language, the pack the course's (loaded
  // if need be).
  const uiLanguage = useInterfaceLanguage();
  const pageT = useTranslate(uiLanguage).t;
  const text = useMemo(() => agentText(pageT), [pageT]);
  const courseWords = useTranslate(course?.language);
  const words = useMemo(() => packWords(courseWords.t), [courseWords.t]);

  // Same rule as the chapter page and the book: a paid course opens with
  // its access.
  const needsAccess = Boolean(
    course?.requiresPayment && (!isLoggedIn || isCoursePaid === false),
  );

  const { data: questions, isError } = useQuery(
    trpc.content.getCourseQuizQuestions.queryOptions(
      { courseId: course?.id ?? '', language: course?.language ?? 'en' },
      { enabled: Boolean(course?.id) && !needsAccess },
    ),
  );
  const ready =
    Boolean(course) &&
    courseWords.ready &&
    (questions !== undefined || isError);

  const pack = useMemo(
    () =>
      course && ready
        ? buildPack({
            course: packCourseOf(course),
            questions: isError ? null : questions,
            siteName: brand.siteName,
            courseUrl: `${window.location.origin}/${course.language}/courses/${course.id}`,
            words,
          })
        : null,
    [course, ready, questions, isError, words],
  );
  const canShow =
    Boolean(pack) && !needsAccess && (pack?.parts.length ?? 0) > 0;

  useEffect(() => {
    scrollPageToTop();
  }, []);

  return (
    <PageLayout
      title={course ? `${course.name} · ${text.tab}` : text.tab}
      layoutSize="max"
      hideTitle
      overTitleMobile={course ? course.name : undefined}
      {...courseNavbar(course, courseProgress?.[0], featureData)}
    >
      {!course || (!ready && !needsAccess) ? (
        <Loader size="s" />
      ) : !canShow || !pack ? (
        <p className="body-16px text-neutral-600 py-10 text-center w-full">
          {needsAccess ? text.locked : text.empty}
        </p>
      ) : (
        <AiPackView
          pack={pack.markdown}
          filename={pack.filename}
          questionCount={pack.questionCount}
          prompts={suggestedPrompts(pack.parts, text)}
          text={text}
          language={uiLanguage}
          questionsFailed={isError}
        />
      )}
    </PageLayout>
  );
};

interface AiPackViewProps {
  pack: string;
  filename: string;
  /** Number of questions in the pack (0 = no bank). */
  questionCount: number;
  prompts: readonly string[];
  /** The page's words, interface language. */
  text: AgentText;
  /** The interface language, for numbers. */
  language: string;
  /** The question bank could not be loaded. */
  questionsFailed: boolean;
}

/** How long a prompt's button says it was copied. */
const PROMPT_COPIED_MS = 1800;

/**
 * The pack's size, copy and download (.md) buttons, a collapsible
 * preview, and prompts to ask the AI next.
 */
const AiPackView = ({
  pack,
  filename,
  questionCount,
  prompts,
  text,
  language,
  questionsFailed,
}: AiPackViewProps) => {
  const [status, setStatus] = useState<{
    message: string;
    ok: boolean;
  } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState<number | null>(null);
  const preview = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  /** Fallback: the preview opened, the whole pack selected, the old copy command tried. */
  const selectForCopy = (): boolean => {
    flushSync(() => setPreviewOpen(true));
    const area = preview.current;
    if (!area) return false;
    area.focus();
    area.select();
    area.setSelectionRange(0, area.value.length);
    return copySelection();
  };

  const copyPack = async () => {
    try {
      await clipboardCopy(pack);
      setStatus({ message: text.copied, ok: true });
    } catch {
      setStatus(
        selectForCopy()
          ? { message: text.copied, ok: true }
          : { message: text.copyFailed, ok: false },
      );
    }
  };

  const copyPrompt = async (index: number, quote: Element | null) => {
    try {
      await clipboardCopy(prompts[index] ?? '');
    } catch {
      // no clipboard: the prompt selected, for Ctrl+C
      if (quote) selectContents(quote);
      return;
    }
    setCopiedPrompt(index);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopiedPrompt(null), PROMPT_COPIED_MS);
  };

  return (
    <div className="flex flex-col w-full max-w-[816px] min-w-0 gap-[18px] sm:gap-[22px] text-black dark:text-white">
      <h2 className="text-[21px] sm:text-2xl font-semibold leading-tight text-orange-500">
        {text.title}
      </h2>
      <div className="flex flex-col gap-2.5">
        <p className="text-base leading-[1.55]">{text.intro}</p>
        <p className="body-small text-neutral-600 dark:text-neutral-400">
          {packContents(questionCount, text, language)}
        </p>
      </div>
      {questionsFailed && (
        <p className="body-small border-l-[3px] border-orange-500 bg-orange-50 dark:bg-orange-950 px-3.5 py-2.5 rounded-r-lg">
          {text.questionsFailed}
        </p>
      )}
      <div className="flex flex-col gap-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-700 px-3.5 py-4 sm:px-5 sm:py-[18px]">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <strong className="text-lg font-semibold tabular-nums">
            {packSizeLine(pack, text, language)}
          </strong>
          <span className="font-mono text-[13px] text-neutral-700 dark:text-neutral-300 [overflow-wrap:anywhere]">
            {filename}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            size="m"
            className="max-sm:w-full"
            onClick={copyPack}
          >
            {text.copy}
          </Button>
          <Button
            variant="outline"
            size="m"
            className="max-sm:w-full"
            onClick={() => downloadMarkdown(filename, pack)}
          >
            {text.download}
          </Button>
        </div>
        <output
          aria-live="polite"
          className={cn(
            'block body-small empty:hidden',
            status?.ok ? 'text-green-600' : 'text-orange-700',
          )}
        >
          {status?.message}
        </output>
        <p className="body-small text-neutral-600 dark:text-neutral-400">
          {text.sizeHint} {fill(text.privacy, { site: brand.siteName })}
        </p>
      </div>
      <Collapsible
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        className="rounded-xl border border-neutral-200 dark:border-neutral-700 overflow-hidden"
      >
        <CollapsibleTrigger className="group flex w-full items-center gap-2 px-4 py-3 text-left font-medium bg-neutral-50 dark:bg-neutral-800">
          <TbChevronDown
            size={18}
            className="shrink-0 transition-transform -rotate-90 group-data-[state=open]:rotate-0"
          />
          {text.preview}
        </CollapsibleTrigger>
        <CollapsibleContent>
          <Textarea
            ref={preview}
            readOnly
            spellCheck={false}
            aria-label={text.preview}
            value={pack}
            className="h-[280px] sm:h-[360px] max-h-[60vh] rounded-none border-0 border-t border-neutral-200 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 font-mono text-[12.5px] leading-normal resize-y"
          />
        </CollapsibleContent>
      </Collapsible>
      <section className="flex flex-col gap-3">
        <h3 className="body-small-bold uppercase tracking-[1.5px] text-neutral-600 dark:text-neutral-400">
          {text.promptsTitle}
        </h3>
        <ul className="flex flex-col gap-2">
          {prompts.map((prompt, index) => (
            <li
              key={prompt}
              className="flex items-center gap-3 rounded-xl border border-neutral-200 dark:border-neutral-700 py-2 pr-2 pl-3.5"
            >
              <q className="flex-1 min-w-0 text-[15px] leading-[1.4] [quotes:none] [overflow-wrap:anywhere]">
                {prompt}
              </q>
              <Button
                variant="outline"
                size="s"
                className={cn(
                  'shrink-0 min-h-10',
                  copiedPrompt === index && 'border-green-600 text-green-600',
                )}
                onClick={(event) =>
                  copyPrompt(
                    index,
                    event.currentTarget.closest('li')?.querySelector('q') ??
                      null,
                  )
                }
              >
                {copiedPrompt === index ? text.promptCopied : text.copyPrompt}
              </Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
