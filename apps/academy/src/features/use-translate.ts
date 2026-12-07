import { useParams } from '@tanstack/react-router';
import type { TOptions } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { Translate } from './text.ts';

/**
 * The React boundary of the features' words: the only place they meet
 * i18next. A page builds its typed text object here
 * (`bookText(useTranslate(language).t)`) and hands it to the plain modules.
 */

/**
 * i18next's `t` fixed to a language (`i18n.getFixedT`), as a `Translate`.
 * `language` undefined: the interface's. Another language (the course's,
 * for the book, the AI pack and the certificate) is loaded on demand:
 * `ready` stays false until it is, and `t` meanwhile answers in English.
 */
export const useTranslate = (
  language?: string,
): { t: Translate; ready: boolean } => {
  const { t, ready } = useTranslation(undefined, {
    lng: language,
    useSuspense: false,
  });
  return useMemo(
    () => ({
      t: (key, values) => String(t(key, values as TOptions | undefined)),
      ready,
    }),
    [t, ready],
  );
};

/** The interface language: the `$lang` of the URL, else i18next's. */
export const useInterfaceLanguage = (): string => {
  const { i18n } = useTranslation();
  const { lang } = useParams({ strict: false }) as { lang?: string };
  return lang ?? i18n.language;
};

/** `useTranslate` in the interface language. */
export const useInterfaceTranslate = (): Translate =>
  useTranslate(useInterfaceLanguage()).t;
