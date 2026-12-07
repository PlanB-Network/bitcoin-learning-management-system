import { Button } from '@blms/ui';
import { useEffect, useRef } from 'react';
import { TbDownload } from 'react-icons/tb';
import {
  CERT_WIDTH,
  type CertificateData,
  showCertificate,
} from './certificate.ts';
import { certifiedResult, type DiplomaState } from './diploma.ts';
import { NameForm, Note, ScoreCard, StageTitle } from './exam-stages.tsx';
import { bestResult, PASS_PERCENT } from './flow.ts';
import type { DiplomaText } from './text.ts';

/**
 * The stages of the diploma tab: the name for the certificate, the
 * certificate with its print button, or a lock while the exam is not
 * passed. The certificate itself is a printable document
 * (`certificate.ts`), shown in a shadow root of its own and scaled to the
 * room; everything around it is React.
 */

/** The passed score and the name for the certificate. */
export const NameStage = ({
  text,
  state,
  onName,
}: {
  text: DiplomaText;
  state: DiplomaState;
  onName: (name: string) => void;
}) => {
  const result = certifiedResult(state);
  if (!result) return null;
  return (
    <section className="flex flex-col gap-7 text-black dark:text-white">
      <StageTitle>{text.certificate}</StageTitle>
      <ScoreCard text={text} result={result} />
      <NameForm text={text} name={state.name} onName={onName} />
    </section>
  );
};

/** The certificate document, scaled down to the width it has. */
const CertificatePreview = ({ data }: { data: CertificateData }) => {
  const room = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    return el ? showCertificate(el, data) : undefined;
  }, [data]);

  useEffect(() => {
    const box = room.current;
    const el = host.current;
    if (!box || !el) return;
    const fit = () =>
      el.style.setProperty(
        '--cert-scale',
        String(Math.min(1, box.clientWidth / CERT_WIDTH)),
      );
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="w-full rounded-xl bg-neutral-100 dark:bg-neutral-800 p-2 md:p-4 overflow-hidden">
      <div ref={room} className="w-full">
        <div ref={host} />
      </div>
    </div>
  );
};

/** The certificate, "Save as PDF" (the print dialog) and "Change the name". */
export const CertificateStage = ({
  text,
  data,
  onPrint,
  onEditName,
}: {
  text: DiplomaText;
  data: CertificateData;
  onPrint: () => void;
  onEditName: () => void;
}) => (
  <section className="flex flex-col gap-[18px] text-black dark:text-white">
    <StageTitle>{text.certificate}</StageTitle>
    <CertificatePreview data={data} />
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="primary" size="m" className="gap-2.5" onClick={onPrint}>
        {text.savePdf}
        <TbDownload size={18} aria-hidden />
      </Button>
      <Button variant="outline" size="m" onClick={onEditName}>
        {text.editName}
      </Button>
    </div>
    <p className="body-14px text-neutral-600 dark:text-neutral-400">
      {text.printHint}
    </p>
  </section>
);

/** The exam not passed yet: say so, the best score, the way to the exam. */
export const LockedStage = ({
  text,
  state,
  onExam,
}: {
  text: DiplomaText;
  state: DiplomaState;
  onExam?: () => void;
}) => {
  const best = bestResult(state.results);
  return (
    <section
      data-locked
      className="flex flex-col gap-[18px] max-w-[816px] text-black dark:text-white"
    >
      <StageTitle>{text.certificate}</StageTitle>
      <p className="body-16px">{text.lockedHeadline}</p>
      {best && (
        <Note>
          {text.best} : {text.percent(best.score)} ·{' '}
          {text.passHint(PASS_PERCENT)}
        </Note>
      )}
      <Button variant="primary" size="m" onClick={onExam}>
        {text.lockedAction}
      </Button>
    </section>
  );
};
