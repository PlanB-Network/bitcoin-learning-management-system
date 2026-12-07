import { Button } from '@blms/ui';
import { Link } from '@tanstack/react-router';
import { useInterfaceTranslate } from '../use-translate.ts';
import {
  type ChapterStep,
  finalStepCard,
  finalStepsText,
} from './final-steps.ts';

interface FinalStepCardProps {
  step: ChapterStep;
  courseId: string;
}

/**
 * The review or exam chapter when the final steps are tabs: a short card
 * that leads to its tab ("Take the final exam →", "Give your feedback →").
 * The chapter stays in the list, so numbering, progress and previous
 * / next stay as they are; nothing of the exam or the form is drawn here.
 */
export const FinalStepCard = ({ step, courseId }: FinalStepCardProps) => {
  const text = finalStepsText(useInterfaceTranslate());
  const card = finalStepCard(step, courseId, text);

  return (
    <section
      className="flex flex-col gap-5 md:gap-6 w-full rounded-[10px] lg:rounded-[20px] bg-header p-5 md:p-8"
      data-final-step={step}
    >
      <p className="text-neutral-1000 body-16px md:subtitle-large-18px">
        {card.text}
      </p>
      <Link to={card.href} className="w-fit max-md:mx-auto" data-to={card.href}>
        <Button variant="primary" size="l">
          {card.action}
        </Button>
      </Link>
    </section>
  );
};
