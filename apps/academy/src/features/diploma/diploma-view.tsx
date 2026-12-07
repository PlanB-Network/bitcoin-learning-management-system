import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { scrollPageToTop } from '../scroll.ts';
import {
  type CertificateData,
  certificateDocument,
  printCertificate,
} from './certificate.ts';
import {
  CertificateStage,
  LockedStage,
  NameStage,
} from './certificate-stages.tsx';
import {
  browserStorage,
  type DiplomaQuestion,
  loadState,
  saveState,
  startAttempt,
  usableQuestions,
} from './diploma.ts';
import {
  ExamSession,
  IntroStage,
  ModeChoice,
  ResultStage,
} from './exam-stages.tsx';
import {
  attemptQuestions,
  canSetMode,
  certificateDataOf,
  type DiplomaPart,
  diplomaReducer,
  openDiploma,
} from './flow.ts';
import {
  answerPractice,
  emptyPractice,
  loadExamMode,
  loadPractice,
  nextPractice,
  type PracticeState,
  practiceFor,
  practiceWithin,
  refilterPractice,
  saveExamMode,
  savePractice,
} from './practice.ts';
import {
  filterPool,
  loadPracticeFilter,
  normalizeFilter,
  openPractice,
  type PlanPart,
  type PracticeFilter,
  savePracticeFilter,
} from './practice-filter.ts';
import { PracticeStage } from './practice-stage.tsx';
import type { CertificateText, DiplomaText } from './text.ts';

export interface DiplomaViewProps {
  course: { id: string; code: string; title: string; lang: string };
  /** Every question of the course in its language (the pool). */
  pool: readonly DiplomaQuestion[];
  /** Words of the page, in the interface language. */
  text: DiplomaText;
  /** Words of the certificate, in the course language. */
  certificateText: CertificateText;
  /** Logo, colours and name for the certificate. */
  brand: CertificateData['brand'];
  /** The part this host shows (`flow.ts`). */
  part: DiplomaPart;
  /**
   * The course plan (`bookParts`): the practice filter's topics. Without
   * it, the practice can still be filtered by difficulty.
   */
  plan?: readonly PlanPart[];
  /** Exam part, after a pass: to the diploma tab. */
  onCertificate?: () => void;
  /** Certificate part, before a pass: to the exam tab. */
  onExam?: () => void;
}

/**
 * The diploma in the browser: presentation, exam, result with the answers
 * review, practice test, name and certificate, as the part allows. The
 * steps are `flow.ts`'s reducer; what this browser remembers is saved on
 * every change (`diploma.ts`, `practice.ts`, `practice-filter.ts`, the same
 * keys as ever). Every move to a step starts at the top of the page.
 */
export const DiplomaView = ({
  course,
  pool,
  text,
  certificateText,
  brand,
  part,
  plan,
  onCertificate,
  onExam,
}: DiplomaViewProps) => {
  const storage = useMemo(() => browserStorage(), []);
  const questions = useMemo(() => usableQuestions(pool), [pool]);
  const byId = useMemo(
    () => new Map(questions.map((q) => [q.id, q])),
    [questions],
  );

  const [model, dispatch] = useReducer(diplomaReducer, null, () => {
    const state = loadState(course.id, storage);
    return openDiploma({
      part,
      state,
      resumable:
        !state.attempt || attemptQuestions(state.attempt, byId) !== null,
      now: Date.now(),
      storedMode: loadExamMode(storage),
    });
  });

  // what this browser remembers, saved on every change (and as it opens)
  const [stored, setStored] = useState(true);
  useEffect(() => {
    setStored(saveState(course.id, model.state, storage));
  }, [course.id, model.state, storage]);

  // every move to a step starts at the top of the page; opening does not
  const moves = useRef(model.moves);
  useEffect(() => {
    if (model.moves === moves.current) return;
    moves.current = model.moves;
    scrollPageToTop();
  }, [model.moves]);

  // ---- the practice test: its own state and keys, never the exam's ----
  const [opening] = useState(() =>
    openPractice(questions, plan, loadPracticeFilter(course.id, storage)),
  );
  const offered = opening.offered;
  const [filter, setFilter] = useState<PracticeFilter>(opening.filter);
  const [activeIds, setActiveIds] = useState<string[]>(opening.activeIds);
  const [practice, setPractice] = useState<PracticeState>(() => {
    const loaded = practiceWithin(
      loadPractice(course.id, storage),
      questions.map((q) => q.id),
      opening.activeIds,
    );
    // the course changed under the stored filter: a fresh cycle
    return opening.changed
      ? refilterPractice(loaded, opening.activeIds)
      : loaded;
  });
  useEffect(() => {
    if (opening.changed) savePracticeFilter(course.id, opening.filter, storage);
  }, [opening, course.id, storage]);

  const inPractice = model.stage === 'practice';
  const keepPractice = useCallback(
    (next: PracticeState) => {
      setPractice(next);
      savePractice(course.id, next, storage);
    },
    [course.id, storage],
  );

  const practiceAnswer = (order: number) => {
    if (!inPractice) return;
    // in place: the feedback appears under the question
    keepPractice(answerPractice(practice, order));
  };
  const practiceNext = () => {
    if (!inPractice) return;
    keepPractice(nextPractice(practice, activeIds));
    dispatch({ type: 'go', stage: 'practice' });
  };
  const practiceRestart = () => {
    if (!inPractice) return;
    keepPractice(practiceFor(emptyPractice(), activeIds));
    dispatch({ type: 'go', stage: 'practice' });
  };
  /** Puts a filter in force: a fresh cycle over its questions, the counters go on. */
  const applyFilter = (next: PracticeFilter) => {
    if (!inPractice || filterPool(questions, next, offered).length === 0)
      return;
    const kept = normalizeFilter(next, questions, offered);
    savePracticeFilter(course.id, kept, storage);
    const ids = filterPool(questions, kept, offered).map((q) => q.id);
    setFilter(kept);
    setActiveIds(ids);
    keepPractice(refilterPractice(practice, ids));
    dispatch({ type: 'go', stage: 'practice' });
  };

  // ---- the exam ----
  const start = () => {
    if (questions.length === 0) return;
    dispatch({
      type: 'start',
      attempt: startAttempt(questions, Date.now()),
    });
  };
  const submit = useCallback(
    () => dispatch({ type: 'submit', now: Date.now() }),
    [],
  );
  const setMode = (mode: 'final' | 'practice') => {
    if (canSetMode(model)) saveExamMode(mode, storage);
    dispatch({ type: 'mode', mode });
  };

  const certificate = useMemo(
    () => certificateDataOf(model.state, course, certificateText, brand),
    [model.state, course, certificateText, brand],
  );
  const editName = () =>
    dispatch({ type: 'go', stage: part === 'certificate' ? 'name' : 'result' });
  const setName = (name: string) => dispatch({ type: 'name', name });

  const modes =
    part === 'exam' ? (
      <ModeChoice mode={model.mode} text={text} onChange={setMode} />
    ) : null;

  switch (model.stage) {
    case 'intro':
      return (
        <div className="w-full max-w-[1056px]">
          {modes}
          <IntroStage
            text={text}
            poolSize={questions.length}
            stored={stored}
            hasResults={model.state.results.length > 0}
            onStart={start}
            onResults={() => dispatch({ type: 'go', stage: 'result' })}
          />
        </div>
      );
    case 'exam': {
      const attempt = model.state.attempt;
      const asked = attempt && attemptQuestions(attempt, byId);
      if (!attempt || !asked) return null;
      return (
        <div className="w-full max-w-[1056px]">
          <ExamSession
            text={text}
            attempt={attempt}
            questions={asked}
            onAnswer={(questionId, order) =>
              dispatch({ type: 'answer', questionId, order })
            }
            onSubmit={submit}
          />
        </div>
      );
    }
    case 'result': {
      const result =
        model.shown ?? model.state.results[model.state.results.length - 1];
      if (!result) return null;
      return (
        <div className="w-full max-w-[1056px]">
          {modes}
          <ResultStage
            text={text}
            part={part}
            result={result}
            state={model.state}
            byId={byId}
            onCertificate={onCertificate}
            onName={setName}
            onRetake={start}
          />
        </div>
      );
    }
    case 'practice':
      return (
        <div className="w-full max-w-[1056px]">
          <PracticeStage
            text={text}
            modes={modes}
            practice={practice}
            byId={byId}
            pool={questions}
            offered={offered}
            filter={filter}
            activeIds={activeIds}
            onAnswer={practiceAnswer}
            onNext={practiceNext}
            onRestart={practiceRestart}
            onFilter={applyFilter}
          />
        </div>
      );
    case 'name':
      return (
        <div className="w-full max-w-[1056px]">
          <NameStage text={text} state={model.state} onName={setName} />
        </div>
      );
    case 'certificate':
      if (!certificate) return null;
      return (
        <div className="w-full max-w-[1056px]">
          <CertificateStage
            text={text}
            data={certificate}
            onPrint={() => printCertificate(certificateDocument(certificate))}
            onEditName={editName}
          />
        </div>
      );
    case 'locked':
      return (
        <div className="w-full max-w-[1056px]">
          <LockedStage text={text} state={model.state} onExam={onExam} />
        </div>
      );
  }
};
