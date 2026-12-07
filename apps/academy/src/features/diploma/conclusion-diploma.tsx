import { ButtonWithArrow, brand, DividerSimple } from '@blms/ui';
import { Link } from '@tanstack/react-router';
import { useMemo } from 'react';
import { academy } from '../../brands/academy.ts';
import { finalStepHref } from '../final-steps/final-steps.ts';
import { useInterfaceTranslate } from '../use-translate.ts';
import {
  conclusionTab,
  diplomaRoute,
  readConclusionOutcome,
} from './conclusion.ts';
import { EXAM_QUESTION_COUNT, PASS_RATIO } from './diploma.ts';
import { diplomaText } from './text.ts';

interface ConclusionDiplomaProps {
  course: Parameters<typeof diplomaRoute>[0] & { id: string };
}

/**
 * The diploma block of the course conclusion in browser mode: the
 * browser exam in the interface language, what this browser remembers of
 * it (localStorage, nothing asked of the server) and a button to the
 * diploma tab; when the final steps are tabs, to the diploma tab once
 * the exam is passed and to the exam tab before.
 * Replaces Plan ₿'s block (server results, timestamping).
 */
export const ConclusionDiploma = ({ course }: ConclusionDiplomaProps) => {
  const text = diplomaText(useInterfaceTranslate());
  const route = diplomaRoute(course);
  const outcome = useMemo(() => readConclusionOutcome(course.id), [course.id]);

  if (!route) return null;

  const cover = brand.bookCover;
  const score =
    outcome.status === 'notTaken' ? null : text.percent(outcome.score);
  const status =
    outcome.status === 'passed'
      ? text.conclusionPassed(score ?? '')
      : outcome.status === 'failed'
        ? text.conclusionFailed(score ?? '')
        : text.conclusionNotTaken;

  return (
    <>
      <DividerSimple className="my-5 md:mt-3 md:mb-8" />
      <section className="w-full flex flex-col" data-diploma="browser">
        <h4 className="subtitle-medium-caps-18px text-orange-500">
          {text.tab}
        </h4>

        <p className="mt-1 md:mt-6 label-large-20px md:display-small-32px text-black">
          {text.conclusionHeadline}
        </p>

        <div className="flex flex-col md:flex-row gap-6 lg:gap-12 mt-6 md:mt-7">
          <div
            className="max-md:mx-auto shrink-0 w-full max-w-[403px] aspect-[403/260] rounded-[20px] flex flex-col items-center justify-center gap-3 p-6"
            style={{ background: cover.background, color: cover.text }}
            data-outcome={outcome.status}
          >
            <img src={cover.mark} alt="" className="h-10 w-auto" />
            <span
              className="display-small-32px md:text-5xl font-semibold leading-none"
              style={{
                color: outcome.status === 'passed' ? cover.accent : cover.text,
              }}
            >
              {score ?? '—'}
            </span>
            <span className="body-16px text-center opacity-80" data-status>
              {status}
            </span>
          </div>

          <div className="flex flex-col justify-between gap-4 grow md:pb-2">
            <p className="text-neutral-1000 md:text-justify body-16px md:subtitle-medium-16px whitespace-pre-line">
              {text.conclusionAbout(
                EXAM_QUESTION_COUNT,
                Math.round(PASS_RATIO * 100),
              )}
            </p>

            <Link
              to={
                academy.features.finalSteps === 'tabs'
                  ? finalStepHref(course.id, conclusionTab(outcome))
                  : route === 'retake-exam'
                    ? '/courses/$courseId/retake-exam'
                    : '/courses/$courseId/single-trial-exam'
              }
              params={{ courseId: course.id }}
              className="w-fit"
              asChild
            >
              <ButtonWithArrow className="w-fit max-md:mx-auto">
                {outcome.status === 'passed'
                  ? text.getCertificate
                  : outcome.status === 'failed'
                    ? text.retake
                    : text.conclusionTake}
              </ButtonWithArrow>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
};
