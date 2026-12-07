import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { LinkUpgradeProps } from '../types.ts';

/**
 * Placeholder for a simulator mission link: a card that opens the mission
 * in a split screen, course on the left, simulator on the right (an iframe
 * on the link's own URL). The engine is not part of the LMS; the real panel
 * and the tool bar are designed later.
 */
const SimulatorLink = ({ href, params, children }: LinkUpgradeProps) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <span className="my-2 flex w-full flex-wrap items-center gap-3 rounded-xl border border-orange-500 bg-orange-50 p-3">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-lg bg-orange-500 px-4 py-2 font-medium text-white hover:bg-orange-600"
        >
          {t('features.simulator.open')}
        </button>
        <span className="flex min-w-0 flex-col">
          <span className="font-medium text-black">{children}</span>
          <span className="text-sm text-neutral-600">
            {params.bench} · {params.mission}
          </span>
        </span>
      </span>
      {open && (
        <SplitPane
          href={href}
          title={typeof children === 'string' ? children : params.mission}
          onClose={close}
        />
      )}
    </>
  );
};

const SplitPane = ({
  href,
  title,
  onClose,
}: {
  href: string;
  title: string;
  onClose: () => void;
}) => {
  const { t } = useTranslation();

  // On wide screens the page keeps the left half; on phones the pane covers it.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 768px)').matches;
    const body = document.body;
    const previous = body.style.marginRight;
    if (wide) body.style.marginRight = '50vw';

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      body.style.marginRight = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-label={title}
      className="fixed inset-y-0 right-0 z-200 flex w-full flex-col border-l border-neutral-200 bg-white shadow-xl md:w-[50vw]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-4 py-2">
        <span className="truncate font-medium text-black">{title}</span>
        <span className="flex shrink-0 items-center gap-3">
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-blue-500 underline"
          >
            {t('features.simulator.newTab')}
          </a>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-neutral-100 px-3 py-1 text-sm text-black"
          >
            {t('words.close')}
          </button>
        </span>
      </div>
      <iframe
        src={href}
        title={title}
        className="w-full grow border-0"
        sandbox="allow-scripts allow-same-origin allow-forms"
      />
    </div>,
    document.body,
  );
};

export default SimulatorLink;
