'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Award, Download, Link2 } from 'lucide-react';
import { I18N } from '../../data/i18n';
import { fmt } from '../../data/i18n-lab';
import { COURSES } from '../../data/courses';
import { MATH1_COURSE_ID } from '../../data/math1/constants';
import { useAuth } from '../../lib/auth-context';
import {
  certificateError, getMyCertificates, issueCertificate, verifyLink,
  type Certificate, type CertificateError, type MyCertificates,
} from '../../lib/platform';
import type { Language } from '../../lib/storage';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { PageHeader } from '../ui/PageHeader';
import { courseTitle } from '../activity/format';
import { CertificateSheet } from './CertificateSheet';
import styles from './platform.module.css';

const COURSE_ORDER = [MATH1_COURSE_ID, ...COURSES.map(course => course.id)];
const LANGS: Language[] = ['kz', 'ru', 'en'];
const LANG_LABEL: Record<Language, string> = { kz: 'Қазақша', ru: 'Русский', en: 'English' };

const ERROR_KEYS: Record<CertificateError, string> = {
  'sign-in required': 'cert_err_signin',
  'invalid course': 'cert_err_course',
  'invalid name': 'cert_err_name',
  'course not finished': 'cert_err_unfinished',
  'test not passed': 'cert_err_test',
};

const PRINT_CLASS = 'mu-print-certificate';

/** Opens the print dialog with only the certificate on a landscape A4 page ("Save as PDF"). */
function printCertificate() {
  const html = document.documentElement;
  const page = document.createElement('style');
  page.textContent = '@page { size: A4 landscape; margin: 0; }';
  document.head.appendChild(page);
  html.classList.add(PRINT_CLASS);
  // Desktop browsers block in print() and fire afterprint; mobile ones may return at once,
  // so the page rule is only removed after printing (or when the preview closes).
  const done = () => {
    html.classList.remove(PRINT_CLASS);
    page.remove();
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  window.print();
}

export function CertificatesView({ lang, onSignIn }: { lang: Language; onSignIn?: () => void }) {
  const t = I18N[lang];
  const { user, loading } = useAuth();
  const [data, setData] = useState<MyCertificates>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const request = new AbortController();
    setFailed(false);
    getMyCertificates(request.signal).then(result => {
      if (!request.signal.aborted && result) setData(result);
    }).catch(() => {
      if (!request.signal.aborted) setFailed(true);
    });
    return () => request.abort();
  }, [user, revision]);

  const certificate = open ? data?.certificates.find(item => item.course_id === open) : undefined;

  return (
    <div className={styles.view}>
      <PageHeader eyebrow={t.cert_eyebrow} title={t.cert_title} lead={certificate ? undefined : t.cert_lead} />
      {loading ? <p className="empty-state" role="status">{t.loading}</p> : !user ? (
        <section className={`panel ${styles.panel}`}>
          <p className="field-help">{t.cert_login}</p>
          {onSignIn && (
            <div className={styles.actions}>
              <button type="button" className="btn btn--secondary btn--sm" onClick={onSignIn}>{t.a_login}</button>
            </div>
          )}
        </section>
      ) : failed && !data ? (
        <div className="empty-state" role="status">
          <p>{t.cert_load_error}</p>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => setRevision(value => value + 1)}>
            {t.activity_retry}
          </button>
        </div>
      ) : !data ? (
        <p className="empty-state" role="status">{t.loading}</p>
      ) : certificate ? (
        <CertificatePreview lang={lang} certificate={certificate} notice={notice} onBack={() => {
          setOpen(null);
          setNotice(null);
        }} />
      ) : (
        <CourseList lang={lang} data={data} onOpen={course => {
          setNotice(null);
          setOpen(course);
        }} onIssued={(next, course) => {
          setData(next);
          setNotice(t.cert_issued_ok);
          setOpen(course);
        }} />
      )}
    </div>
  );
}

function CourseList({ lang, data, onOpen, onIssued }: {
  lang: Language;
  data: MyCertificates;
  onOpen: (course: string) => void;
  onIssued: (next: MyCertificates, course: string) => void;
}) {
  const t = I18N[lang];
  const [form, setForm] = useState<string | null>(null);
  const courses = [...data.progress]
    .filter(course => COURSE_ORDER.includes(course.course_id))
    .sort((a, b) => COURSE_ORDER.indexOf(a.course_id) - COURSE_ORDER.indexOf(b.course_id));

  return (
    <section className={`panel ${styles.panel}`}>
      <ul className={styles.courses}>
        {courses.map(course => {
          const issued = data.certificates.find(item => item.course_id === course.course_id);
          const quizLeft = course.quiz && !course.quiz.passed ? course.quiz : null;
          const finished = course.done >= course.total && !quizLeft;
          const name = courseTitle(lang, course.course_id) ?? course.course_id;
          return (
            <li key={course.course_id} className={styles.course}>
              <div className={styles.courseHead}>
                <span className={styles.courseName}>{name}</span>
                <span className={styles.courseMeta}>{fmt(t.cert_done_of, { n: course.done, total: course.total })}</span>
              </div>
              <span className={styles.courseTrack} aria-hidden="true">
                <span className={styles.courseFill} style={{ width: `${Math.min(100, (course.done / course.total) * 100)}%` }} />
              </span>
              {issued ? (
                <div className={styles.actions}>
                  <Button variant="secondary" size="sm" onClick={() => onOpen(course.course_id)}>
                    <Award size={14} aria-hidden="true" />{t.cert_open}
                  </Button>
                  {issued.revoked && <span className="status status--danger">{t.cert_revoked}</span>}
                </div>
              ) : finished ? (
                form === course.course_id ? (
                  <IssueForm lang={lang} course={course.course_id} onCancel={() => setForm(null)}
                    onIssued={next => onIssued(next, course.course_id)} />
                ) : (
                  <div className={styles.actions}>
                    <span className="field-help">{t.cert_ready}</span>
                    <Button size="sm" onClick={() => setForm(course.course_id)}>
                      <Award size={14} aria-hidden="true" />{t.cert_get}
                    </Button>
                  </div>
                )
              ) : (
                <>
                  {course.done < course.total && <p className="field-help">{fmt(t.cert_left, { n: course.total - course.done })}</p>}
                  {quizLeft && (
                    <p className="field-help">
                      {fmt(t.cert_quiz_left, { course: name })}{' '}
                      {quizLeft.best !== null && <>{fmt(t.cert_quiz_best, { n: quizLeft.best })} </>}
                      <a className="text-link" href="#/quiz">{t.cert_quiz_open}</a>
                    </p>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function IssueForm({ lang, course, onCancel, onIssued }: {
  lang: Language;
  course: string;
  onCancel: () => void;
  onIssued: (next: MyCertificates) => void;
}) {
  const t = I18N[lang];
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      onIssued(await issueCertificate(course, name));
    } catch (failure) {
      const known = certificateError(failure);
      setError(t[known ? ERROR_KEYS[known] : 'cert_err_generic']);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={styles.issueForm} onSubmit={event => {
      event.preventDefault();
      void submit();
    }}>
      <Field label={t.cert_name_label} help={t.cert_name_help} value={name} maxLength={80} required autoFocus
        autoComplete="name" onChange={event => setName(event.target.value)} />
      {error && <p role="alert" className="status status--danger">{error}</p>}
      <div className={styles.actions}>
        <Button type="submit" loading={saving} disabled={name.trim().length < 2}>{t.cert_issue}</Button>
        <Button variant="ghost" onClick={onCancel}>{t.cert_cancel}</Button>
      </div>
    </form>
  );
}

function CertificatePreview({ lang, certificate, notice, onBack }: {
  lang: Language;
  certificate: Certificate;
  notice: string | null;
  onBack: () => void;
}) {
  const t = I18N[lang];
  const [sheetLang, setSheetLang] = useState<Language>(lang);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(notice ? { ok: true, text: notice } : null);
  const course = courseTitle(lang, certificate.course_id) ?? certificate.course_id;

  // Leaving the preview drops the print marker if a mobile browser never reported the end of printing.
  useEffect(() => () => document.documentElement.classList.remove(PRINT_CLASS), []);

  async function copyLink() {
    const link = verifyLink(certificate.code);
    try {
      await navigator.clipboard.writeText(link);
      setMessage({ ok: true, text: t.cert_copied });
    } catch {
      setMessage({ ok: false, text: fmt(t.cert_copy_failed, { url: link }) });
    }
  }

  return (
    <section className={styles.stack} aria-label={fmt(t.cert_preview, { course })}>
      <div className={styles.previewHead}>
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft size={14} aria-hidden="true" />{t.cert_back}
        </Button>
        <div role="group" aria-label={t.cert_lang} className="lang-switch">
          {LANGS.map(code => (
            <button key={code} type="button" className="lang-switch__btn" aria-pressed={sheetLang === code}
              lang={code === 'kz' ? 'kk' : code} onClick={() => setSheetLang(code)}>
              {LANG_LABEL[code]}
            </button>
          ))}
        </div>
      </div>

      {certificate.revoked && <p role="alert" className="status status--danger">{t.cert_revoked}</p>}

      <div className={styles.actions}>
        <Button onClick={printCertificate} disabled={certificate.revoked}>
          <Download size={14} aria-hidden="true" />{t.cert_print}
        </Button>
        <Button variant="secondary" onClick={() => void copyLink()}>
          <Link2 size={14} aria-hidden="true" />{t.cert_copy_link}
        </Button>
      </div>
      <p className="field-help">{t.cert_print_help}</p>
      <div aria-live="polite">
        {message && <p className={`status ${message.ok ? 'status--success' : 'status--danger'}`}>{message.text}</p>}
      </div>

      <CertificateSheet certificate={certificate} lang={sheetLang} />

      {/* The printed copy sits directly in <body>, outside the animated page, so print CSS can show it alone. */}
      {createPortal(
        <div className={styles.printCopy} aria-hidden="true">
          <CertificateSheet certificate={certificate} lang={sheetLang} />
        </div>,
        document.body,
      )}
    </section>
  );
}
