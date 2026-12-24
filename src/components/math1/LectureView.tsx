'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ArrowRight, BookOpen, CirclePlay } from 'lucide-react';
import { Language } from '../../lib/storage';
import { Block, Example, Lecture, MATH1_SYLLABUS, passScore } from '../../data/math1';
import { MATH1_VIDEOS } from '../../data/math1/videos';
import { COURSES } from '../../data/courses';
import { fmt } from '../../data/i18n-lab';
import { SegmentedTabs } from '../ui/SegmentedTabs';
import { Reveal } from '../ui/Reveal';
import { scrollToStudyTarget } from './studyScroll';
import { MathText, TexBlock, useT } from './shared';
import { LectureVisual } from './visuals';
import { Trainer } from './Trainer';
import { playSuccessSound } from '../../lib/sound';
import { useReduceMotion } from '../../lib/motionPref';
import { lectureSections, type StudyTarget } from '../../data/math1/search';
import { StudyQuiz } from './StudyQuiz';
import { VideoLesson } from './VideoLesson';
import { BoardButton } from '../whiteboard/BoardButton';

type Tab = 'theory' | 'video' | 'practice' | 'check';

function ExampleCard({ example, lang }: { example: Example; lang: Language }) {
  const t = useT(lang);
  const [shown, setShown] = useState(0);
  const total = example.steps.length;
  const done = shown >= total;

  return (
    <div className="example-box m1-example">
      <div className="m1-example__head">
        <b>{example.title[lang]}</b>
        {example.added && <span className="chip">{t('m1_added_example')}</span>}
      </div>
      <MathText as="p" text={example.task[lang]} />
      {example.given && <TexBlock tex={example.given} />}
      {example.steps.slice(0, shown).map((s, i) => (
        <div key={i} className="m1-example__step">
          <span className="m1-example__num mono" aria-hidden="true">
            {i + 1}
          </span>
          <div className="m1-example__body">
            {s.text && <MathText as="p" text={s.text[lang]} />}
            {s.tex && <TexBlock tex={s.tex} />}
          </div>
        </div>
      ))}
      {done && example.answer && (
        <p className="m1-example__answer">
          {t('m1_answer')}: <MathText text={example.answer[lang]} />
        </p>
      )}
      <div className="m1-visual__controls">
        <BoardButton lang={lang} problem={
          <>
            <MathText as="p" text={example.task[lang]} />
            {example.given && <TexBlock tex={example.given} />}
          </>
        } />
        {!done && (
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => setShown(shown + 1)}>
            <ChevronDown size={15} aria-hidden="true" /> {shown === 0 ? t('m1_show_solution') : t('m1_next_step')}
          </button>
        )}
        {!done && total > 1 && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setShown(total)}>
            {t('m1_all_steps')}
          </button>
        )}
      </div>
    </div>
  );
}

function BlockView({ block, lang, headingId }: { block: Block; lang: Language; headingId?: string }) {
  const t = useT(lang);
  switch (block.kind) {
    case 'h':
      return <h3 id={headingId} tabIndex={headingId ? -1 : undefined} className="m1-h">{block.text[lang]}</h3>;
    case 'p':
      return <MathText as="p" className="m1-p" text={block.text[lang]} />;
    case 'def':
      return (
        <div className="m1-def">
          <p className="m1-def__label">
            {t('m1_definition')} · <b>{block.term[lang]}</b>
          </p>
          <MathText as="p" text={block.text[lang]} />
          {block.tex && <TexBlock tex={block.tex} />}
        </div>
      );
    case 'thm':
      return (
        <div className="m1-def m1-def--thm">
          <p className="m1-def__label">
            <b>{block.title[lang]}</b>
          </p>
          <MathText as="p" text={block.text[lang]} />
          {block.tex && <TexBlock tex={block.tex} />}
        </div>
      );
    case 'formula':
      return (
        <div className="formula-box m1-formula">
          <TexBlock tex={block.tex} />
          {(block.tag || block.note) && <span className="m1-formula__tag mono">{block.tag ? `(${block.tag})` : block.note![lang]}</span>}
        </div>
      );
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return (
        <Tag className="m1-list">
          {block.items.map((it, i) => (
            <li key={i}>
              <MathText text={it[lang]} />
            </li>
          ))}
        </Tag>
      );
    }
    case 'example':
      return <ExampleCard example={block.example} lang={lang} />;
    case 'note':
      return <MathText as="div" className={block.tone === 'tip' ? 'tip-box' : 'warn-box'} text={block.text[lang]} />;
    case 'visual':
      return <LectureVisual id={block.id} lang={lang} />;
  }
}

function SelfCheck({ lecture, lang }: { lecture: Lecture; lang: Language }) {
  const t = useT(lang);
  const [open, setOpen] = useState<boolean[]>(() => lecture.selfCheck.map(() => false));
  return (
    <ol className="m1-selfcheck">
      {lecture.selfCheck.map((item, i) => (
        <li key={i} className="m1-selfcheck__item">
          <MathText as="p" className="m1-selfcheck__q" text={item.q[lang]} />
          <BoardButton lang={lang} problem={<MathText as="p" text={item.q[lang]} />} />
          {open[i] ? (
            <MathText as="div" className="m1-selfcheck__a" text={item.a[lang]} />
          ) : (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setOpen(open.map((v, k) => (k === i ? true : v)))}
            >
              <ChevronDown size={15} aria-hidden="true" /> {t('m1_show_answer')}
            </button>
          )}
        </li>
      ))}
    </ol>
  );
}


interface LectureViewProps {
  lecture: Lecture;
  jump?: StudyTarget;
  /** Part from the address (#/math1/<n>/<part>); undefined is the theory */
  part?: Tab;
  /** Reports the open part so the address follows it */
  onPartChange?: (part: Tab) => void;
  lang: Language;
  isDone: boolean;
  signedIn: boolean;
  /** Saves the finished test; resolves to whether it is passed, rejects when it was not saved. */
  onSubmitTest: (answers: number[], passedHere: boolean) => Promise<boolean>;
  onOpenRelated: (courseId: string, lessonId: string) => void;
  onNext?: () => void;
}

export function LectureView({ lecture, jump, part, onPartChange, lang, isDone, signedIn, onSubmitTest, onOpenRelated, onNext }: LectureViewProps) {
  const t = useT(lang);
  const [tab, setTab] = useState<Tab>('theory');
  const [videoOpened, setVideoOpened] = useState(false);
  const [practiceOpened, setPracticeOpened] = useState(false);
  const [quizUnlocked, setQuizUnlocked] = useState(false);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [pendingTarget, setPendingTarget] = useState<StudyTarget>();
  const reduce = useReduceMotion();
  const startHeading = useRef<HTMLHeadingElement>(null);
  const focusStart = useRef(false);
  const [attempt, setAttempt] = useState<{ answers: number[]; score: number; status: 'saving' | 'passed' | 'failed' | 'error' }>();
  // Number of the attempt on screen: a slow save of an earlier one must not replace its result
  const attemptNumber = useRef(0);
  const testTotal = lecture.test.length;
  const testNeed = passScore(testTotal);
  const canOpenQuiz = quizUnlocked || isDone;
  const videos = MATH1_VIDEOS[lecture.number];
  const tabs: { id: Tab; label: string }[] = [{ id: 'theory', label: t('m1_tab_theory') }];
  if (videos) tabs.push({ id: 'video', label: t('m1_tab_video') });
  tabs.push({ id: 'practice', label: t('m1_tab_practice') });
  if (canOpenQuiz) tabs.push({ id: 'check', label: t('m1_tab_check') });
  const idPrefix = `m1-${lecture.id}`;
  const sections = lectureSections(lecture);
  const depth = lecture.deepDive ?? [];
  const targetId = (id: string) => `${idPrefix}-${id}`;

  function selectTab(next: Tab) {
    if (next === 'video') setVideoOpened(true);
    if (next === 'practice') setPracticeOpened(true);
    if (next === 'check') setQuizUnlocked(true);
    setTab(next);
    if (next !== tab) onPartChange?.(next);
  }

  // Back / Forward or an edited address opens that part; a lecture without videos has no video part
  useEffect(() => {
    const next = part === 'video' && !videos ? 'theory' : part ?? 'theory';
    if (next !== tab) selectTab(next);
    if (part === 'video' && !videos) onPartChange?.('theory');
  }, [part]); // eslint-disable-line react-hooks/exhaustive-deps

  async function saveTest(answers: number[], score: number) {
    const number = ++attemptNumber.current;
    setAttempt({ answers, score, status: 'saving' });
    try {
      const passed = await onSubmitTest(answers, score >= testNeed);
      if (number !== attemptNumber.current) return;
      if (passed) playSuccessSound();
      setAttempt({ answers, score, status: passed ? 'passed' : 'failed' });
    } catch (err) {
      console.error('submit_lesson_test failed:', err);
      if (number !== attemptNumber.current) return;
      setAttempt({ answers, score, status: 'error' });
    }
  }

  function goTo(next: 'video' | 'practice' | 'check') {
    focusStart.current = true;
    selectTab(next);
  }

  function openSection(section: StudyTarget) {
    selectTab(section.tab);
    if (depth.some(item => item.id === section.id)) {
      setExpanded(previous => previous.includes(section.id) ? previous : [...previous, section.id]);
    }
    setPendingTarget(section);
  }

  useEffect(() => {
    if (!jump) return;
    setTab(jump.tab);
    onPartChange?.(jump.tab);
    if (jump.tab === 'video') {
      setVideoOpened(true);
      setPendingTarget(undefined);
      return;
    }
    if (jump.tab === 'practice') setPracticeOpened(true);
    if (lecture.deepDive?.some(section => section.id === jump.id)) {
      setExpanded(previous => previous.includes(jump.id) ? previous : [...previous, jump.id]);
    }
    setPendingTarget(jump);
  }, [jump, lecture]);

  useLayoutEffect(() => {
    if (!pendingTarget || tab !== pendingTarget.tab) return;
    const target = document.getElementById(`${idPrefix}-${pendingTarget.id}`);
    if (!target) return;
    target.focus({ preventScroll: true });
    scrollToStudyTarget(target, !reduce);
    setPendingTarget(undefined);
  }, [pendingTarget, tab, idPrefix, reduce]);

  useLayoutEffect(() => {
    if (!focusStart.current || !startHeading.current) return;
    focusStart.current = false;
    startHeading.current.focus({ preventScroll: true });
    scrollToStudyTarget(startHeading.current, !reduce);
  }, [tab, reduce]);

  return (
    <article className="lesson m1-lecture" aria-labelledby={`${idPrefix}-title`}>
      <p className="eyebrow eyebrow--muted">
        {fmt(t('m1_lecture_n'), { n: String(lecture.number).padStart(2, '0') })} / {String(MATH1_SYLLABUS.length).padStart(2, '0')}
      </p>
      <h2 id={`${idPrefix}-title`} className="lesson__title" tabIndex={-1}>
        {lecture.title[lang]}
      </h2>
      <p className="lesson__summary">{lecture.summary[lang]}</p>
      <div className="m1-topics">
        {lecture.topics.map((tp, i) => (
          <span key={i} className="chip">
            {tp[lang]}
          </span>
        ))}
      </div>

      <div className="lesson__levels">
        <SegmentedTabs label={t('m1_lecture_parts')} items={tabs} value={tab} onChange={selectTab} idPrefix={idPrefix} />
      </div>

      <div id={`${idPrefix}-panel`} role="tabpanel" aria-labelledby={`${idPrefix}-tab-${tab}`} className="m1-lecture__panel" tabIndex={0}>
        <div className="m1-theory" hidden={tab !== 'theory'}>
          <nav className="m1-contents" aria-label={t('m1_contents')}>
            <p className="eyebrow eyebrow--muted">{t('m1_contents')}</p>
            <ul>
              {[...sections, ...depth].map(section => (
                <li key={section.id}>
                  <button type="button" className="text-link" onClick={() => openSection({ id: section.id, tab: 'theory' })}>
                    {section.title[lang]}
                  </button>
                </li>
              ))}
              <li><button type="button" className="text-link" onClick={() => goTo('practice')}>{t('m1_practice_link')} <ArrowRight size={14} aria-hidden="true" /></button></li>
            </ul>
          </nav>
          {sections.map(section => (
            <Reveal key={section.id} className="m1-study-section" y={8} disabled={reduce}>
              {section.blocks[0]?.kind !== 'h' && <h3 id={targetId(section.id)} tabIndex={-1} className="sr-only">{section.title[lang]}</h3>}
              {section.blocks.map((block, j) => <BlockView key={j} block={block} lang={lang} headingId={j === 0 ? targetId(section.id) : undefined} />)}
            </Reveal>
          ))}
          {depth.length > 0 && (
            <section className="m1-depth" aria-labelledby={targetId('depth')}>
              <h3 id={targetId('depth')} className="m1-h">{t('m1_depth')}</h3>
              <p className="field-help">{t('m1_depth_help')}</p>
              {depth.map(section => {
                const isOpen = expanded.includes(section.id);
                const id = targetId(section.id);
                return (
                  <Reveal key={section.id} className="m1-study-section" y={8} disabled={reduce}>
                    <section className="m1-depth-card" data-open={isOpen}>
                      <h4>
                        <button id={id} type="button" className="m1-depth-card__trigger" aria-expanded={isOpen} aria-controls={id + '-body'}
                          onClick={() => setExpanded(previous => isOpen ? previous.filter(key => key !== section.id) : [...previous, section.id])}>
                          <span>{section.title[lang]}</span>
                          <ChevronDown size={18} aria-hidden="true" />
                        </button>
                      </h4>
                      <p className="m1-depth-card__summary">{section.summary[lang]}</p>
                      <div id={id + '-body'} className="m1-depth-card__disclosure" inert={!isOpen}>
                        <div className="m1-depth-card__clip">
                          <div className="m1-depth-card__body">
                            {section.blocks.map((block, i) => <BlockView key={i} block={block} lang={lang} />)}
                          </div>
                        </div>
                      </div>
                    </section>
                  </Reveal>
                );
              })}
            </section>
          )}
          <div className="m1-study-actions">
            {videos && (
              <button type="button" className="btn btn--secondary" onClick={() => goTo('video')}>
                <CirclePlay size={16} aria-hidden="true" /> {t('m1_videos')}
              </button>
            )}
            <button type="button" className="btn btn--primary" onClick={() => goTo('practice')}>
              {t('m1_go_practice')} <ArrowRight size={16} aria-hidden="true" />
            </button>
            {!canOpenQuiz && <p className="field-help">{t('m1_test_unlock_hint')}</p>}
          </div>
        </div>

        {videos && videoOpened && (
          <VideoLesson videos={videos} lang={lang} active={tab === 'video'}
            startHeading={tab === 'video' ? startHeading : undefined}
            jump={jump?.tab === 'video' ? jump : undefined}
            onPractice={() => goTo('practice')} onFinalTest={() => goTo('check')} />
        )}

        {practiceOpened && (
          <div className="m1-practice" hidden={tab !== 'practice'}>
            <h3 ref={tab === 'practice' ? startHeading : undefined} tabIndex={-1} className="m1-h">
              {t('m1_tab_practice')}
            </h3>
            <p className="eyebrow eyebrow--muted">{fmt(t('m1_practice_sessions'), { s: lecture.practice.sessions })}</p>
            <p className="m1-p">
              <b>{t('m1_goal')}:</b> {lecture.practice.goal[lang]}
            </p>
            <div className="m1-questions">
              <p className="m1-def__label">{t('m1_questions')}</p>
              <ol>
                {lecture.practice.questions.map((q, i) => (
                  <li key={i}>
                    <MathText text={q[lang]} />
                  </li>
                ))}
              </ol>
            </div>
            {lecture.practice.examples.map((ex, i) => (
              <Reveal key={i} className="m1-study-section" y={8} disabled={reduce}>
                <div id={targetId('example-' + i)} tabIndex={-1} aria-label={ex.title[lang]}>
                  <ExampleCard example={ex} lang={lang} />
                </div>
              </Reveal>
            ))}
            <h3 className="m1-h">{t('m1_trainer')}</h3>
            <p className="field-help">{t('m1_trainer_lead')}</p>
            <Trainer lang={lang} kinds={lecture.trainers} compact />
            <h3 className="m1-h">{t('m1_selfcheck')}</h3>
            <SelfCheck lecture={lecture} lang={lang} />
            <div className="m1-study-actions">
              <button type="button" className="btn btn--primary" onClick={() => {
                goTo('check');
              }}>
                {t('m1_start_test')} <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {canOpenQuiz && (
          <div className="m1-check" hidden={tab !== 'check'}>
            <h3 ref={tab === 'check' ? startHeading : undefined} tabIndex={-1} className="m1-h">{t('m1_test')}</h3>
            <p className="field-help">{fmt(t('m1_test_rule'), { need: testNeed, total: testTotal })}</p>
            <StudyQuiz id={lecture.id} questions={lecture.test} label={t('m1_test')} lang={lang}
              onFinish={(answers, score) => void saveTest(answers, score)}
              onRetry={() => {
                attemptNumber.current++;
                setAttempt(undefined);
              }}
              resultNote={attempt && (
                <div aria-live="polite">
                  {attempt.status === 'saving' && <p className="field-help">{t('m1_test_saving')}</p>}
                  {attempt.status === 'passed' && <p className="status status--success">{t('m1_test_passed')}</p>}
                  {attempt.status === 'failed' && (
                    <p className="status status--warning">
                      {fmt(t(isDone ? 'm1_test_failed_done' : 'm1_test_failed'), { need: testNeed, total: testTotal })}
                    </p>
                  )}
                  {attempt.status === 'error' && <p className="status status--danger">{t('m1_test_error')}</p>}
                  {attempt.status === 'passed' && !signedIn && <p className="field-help">{t('m1_test_guest')}</p>}
                </div>
              )}
              resultActions={(
                <>
                  {attempt?.status === 'error' && (
                    <button type="button" className="btn btn--primary" onClick={() => void saveTest(attempt.answers, attempt.score)}>
                      {t('m1_test_save_again')}
                    </button>
                  )}
                  {onNext && (
                    <button type="button" className="btn btn--secondary" onClick={onNext}>
                      {t('m1_next_lecture')} <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  )}
                </>
              )} />
          </div>
        )}
      </div>

      <div className="lesson__actions">
        {isDone && tab !== 'check' && (
          <span className="chip"><Check size={15} aria-hidden="true" /> {t('lesson_done_state')}</span>
        )}
        {isDone && tab !== 'check' && onNext && (
          <button type="button" className="btn btn--secondary" onClick={onNext}>
            {t('m1_next_lecture')} <ArrowRight size={16} aria-hidden="true" />
          </button>
        )}
        {lecture.related.map((rel) => {
          const course = COURSES.find((c) => c.id === rel.courseId);
          const lesson = course?.lessons.find((l) => l.id === rel.lessonId);
          if (!course || !lesson) return null;
          return (
            <button key={rel.lessonId} type="button" className="btn btn--ghost" onClick={() => onOpenRelated(rel.courseId, rel.lessonId)}>
              <BookOpen size={16} aria-hidden="true" />
              {fmt(t('m1_related'), { title: lesson.title[lang] })}
            </button>
          );
        })}
      </div>
    </article>
  );
}
