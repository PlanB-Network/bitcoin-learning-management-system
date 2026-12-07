import type { CourseResponse } from '@blms/types';
import { academy } from '../../brands/academy.ts';
import type { Features } from '../../brands/schema.ts';
import { hasBook } from '../book/book.ts';
import { fill, placeholders, type Translate } from '../text.ts';
import type { Feature } from '../types.ts';
import { type PackPart, packSize } from './pack.ts';

/**
 * AI pack (feature `aiPack`): a course tab that
 * hands the learner a ready-made pack (`pack.ts`) for THEIR OWN AI, to copy
 * or download, a preview, and prompts to ask it next. The LMS runs no AI.
 * The page speaks the interface language; the pack the course language.
 */

/** The page's words. Texts with `{name}` are filled in by the view. */
export interface AgentText {
  tab: string;
  title: string;
  intro: string;
  /** `{questions}`. */
  contents: string;
  contentsNoBank: string;
  /** `{site}`. */
  privacy: string;
  /** `{chars}`, `{tokens}`. */
  size: string;
  sizeHint: string;
  copy: string;
  copied: string;
  copyFailed: string;
  download: string;
  preview: string;
  promptsTitle: string;
  copyPrompt: string;
  promptCopied: string;
  /** `{chapter}`, `{part}` (`suggestedPrompts`). */
  prompts: string[];
  loading: string;
  questionsFailed: string;
  locked: string;
  empty: string;
}

const PROMPTS = [
  'explainChapter',
  'quizPart',
  'revisionPlan',
  'keyPoints',
  'whatNext',
] as const;

/** The page's words (`features.aiPack.*`), from the interface language's `t`. */
export const agentText = (t: Translate): AgentText => ({
  tab: t('features.aiPack.tab'),
  title: t('features.aiPack.title'),
  intro: t('features.aiPack.intro'),
  contents: placeholders(t, 'features.aiPack.contents', 'questions'),
  contentsNoBank: t('features.aiPack.contentsNoBank'),
  privacy: placeholders(t, 'features.aiPack.privacy', 'site'),
  size: placeholders(t, 'features.aiPack.size', 'chars', 'tokens'),
  sizeHint: t('features.aiPack.sizeHint'),
  copy: t('features.aiPack.copy'),
  copied: t('features.aiPack.copied'),
  copyFailed: t('features.aiPack.copyFailed'),
  download: t('features.aiPack.download'),
  preview: t('features.aiPack.preview'),
  promptsTitle: t('features.aiPack.promptsTitle'),
  copyPrompt: t('features.aiPack.copyPrompt'),
  promptCopied: t('features.aiPack.promptCopied'),
  prompts: PROMPTS.map((key) =>
    placeholders(t, `features.aiPack.prompts.${key}`, 'chapter', 'part'),
  ),
  loading: t('features.aiPack.loading'),
  questionsFailed: t('features.aiPack.questionsFailed'),
  locked: t('features.aiPack.locked'),
  empty: t('features.aiPack.empty'),
});

/**
 * The suggested prompts, with real numbers of the course: a chapter of the
 * second part when there is one (2.3, else the closest), the third part
 * when there is one.
 */
export const suggestedPrompts = (
  parts: readonly Pick<PackPart, 'number' | 'chapters'>[],
  text: AgentText,
): string[] => {
  const part = parts[Math.min(2, parts.length - 1)];
  const second = parts[Math.min(1, parts.length - 1)];
  const chapter =
    second?.chapters[Math.min(2, second.chapters.length - 1)]?.number ?? '1.1';
  return text.prompts.map((p) => fill(p, { chapter, part: part?.number ?? 1 }));
};

/** Numbers as the interface writes them (12 345 / 12,345). */
export const formatCount = (n: number, language: string | undefined): string =>
  new Intl.NumberFormat(
    language?.toLowerCase().startsWith('fr') ? 'fr-FR' : 'en-US',
  ).format(n);

/** What the pack holds, with the number of questions when there is a bank. */
export const packContents = (
  questionCount: number,
  text: Pick<AgentText, 'contents' | 'contentsNoBank'>,
  language: string | undefined,
): string =>
  questionCount > 0
    ? fill(text.contents, { questions: formatCount(questionCount, language) })
    : text.contentsNoBank;

/** The pack's size, characters and estimated tokens, as the interface writes numbers. */
export const packSizeLine = (
  pack: string,
  text: Pick<AgentText, 'size'>,
  language: string | undefined,
): string => {
  const size = packSize(pack);
  return fill(text.size, {
    chars: formatCount(size.chars, language),
    tokens: formatCount(size.tokens, language),
  });
};

/** The tab, for an academy: on when it turns it on and the course has chapters to read. */
export const aiPackFeature = (
  features: Pick<Features, 'aiPack'> = academy.features,
): Feature => ({
  id: 'aiAgent',
  tab: {
    id: 'aiAgent',
    label: 'features.aiPack.tab',
    path: 'ai-pack',
    onlyForLoggedIn: false,
    appliesTo: (course: CourseResponse) => features.aiPack && hasBook(course),
  },
});

export const aiPack = aiPackFeature();
