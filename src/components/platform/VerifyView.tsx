'use client';

import { useEffect, useState } from 'react';
import { BadgeCheck, CircleAlert } from 'lucide-react';
import { I18N } from '../../data/i18n';
import { MATH1_COURSE_ID } from '../../data/math1/constants';
import {
  CERT_CODE_PATTERN, formatCertCode, normalizeCertCode, verifyCertificate, type Certificate,
} from '../../lib/platform';
import type { Language } from '../../lib/storage';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { PageHeader } from '../ui/PageHeader';
import { courseTitle, fullDate, minutesText } from '../activity/format';
import styles from './platform.module.css';

type Result =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'found'; certificate: Certificate }
  | { state: 'missing' }
  | { state: 'error' };

/** Public check of a certificate by its code (#/verify/MU-XXXXX-XXXXX); works without an account. */
export function VerifyView({ lang, code, onCode }: {
  lang: Language;
  /** Code from the address, letters and digits only. */
  code?: string;
  onCode: (code: string) => void;
}) {
  const t = I18N[lang];
  const normalized = normalizeCertCode(code ?? '');
  const [input, setInput] = useState(() => (normalized ? formatCertCode(normalized) : ''));
  const [inputError, setInputError] = useState<string | null>(null);
  const [result, setResult] = useState<Result>({ state: 'idle' });
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!CERT_CODE_PATTERN.test(normalized)) {
      setResult({ state: 'idle' });
      if (normalized) setInputError(t.ver_invalid_code);
      return;
    }
    setInput(formatCertCode(normalized));
    setInputError(null);
    const request = new AbortController();
    setResult({ state: 'checking' });
    verifyCertificate(normalized, request.signal).then(found => {
      if (!request.signal.aborted) setResult(found ? { state: 'found', certificate: found } : { state: 'missing' });
    }).catch(() => {
      if (!request.signal.aborted) setResult({ state: 'error' });
    });
    return () => request.abort();
    // t only changes with the language; the check depends on the code.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normalized, revision]);

  function submit() {
    const clean = normalizeCertCode(input);
    if (!CERT_CODE_PATTERN.test(clean)) {
      setInputError(t.ver_invalid_code);
      return;
    }
    if (clean === normalized) setRevision(value => value + 1);
    else onCode(clean);
  }

  return (
    <div className={styles.view}>
      <PageHeader eyebrow={t.ver_eyebrow} title={t.ver_title} lead={t.ver_lead} />
      <div className={styles.stack}>
        <form className={styles.verifyForm} onSubmit={event => {
          event.preventDefault();
          submit();
        }}>
          <Field label={t.ver_code_label} error={inputError ?? undefined} mono value={input} maxLength={20}
            autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="MU-XXXXX-XXXXX"
            onChange={event => {
              setInput(event.target.value.toUpperCase());
              setInputError(null);
            }} />
          <Button type="submit" variant="secondary" loading={result.state === 'checking'}>{t.ver_check}</Button>
        </form>

        <div aria-live="polite">
          {result.state === 'found' && <Found lang={lang} certificate={result.certificate} />}
          {result.state === 'missing' && (
            <div className={`${styles.result} ${styles.resultBad}`}>
              <p className={styles.resultTitle}><CircleAlert size={20} aria-hidden="true" />{t.ver_not_found}</p>
            </div>
          )}
          {result.state === 'error' && <p role="alert" className="status status--danger">{t.ver_error}</p>}
        </div>
      </div>
    </div>
  );
}

function Found({ lang, certificate }: { lang: Language; certificate: Certificate }) {
  const t = I18N[lang];
  const lectures = certificate.course_id === MATH1_COURSE_ID;
  return (
    <div className={`${styles.result} ${certificate.revoked ? styles.resultBad : styles.resultOk}`}>
      <p className={styles.resultTitle}>
        {certificate.revoked ? <CircleAlert size={20} aria-hidden="true" /> : <BadgeCheck size={20} aria-hidden="true" />}
        {certificate.revoked ? t.ver_revoked : t.ver_valid}
      </p>
      {certificate.revoked && <p className="field-help">{t.ver_revoked_text}</p>}
      <dl className={styles.facts}>
        <dt>{t.ver_holder}</dt><dd className={styles.holder}>{certificate.holder_name}</dd>
        <dt>{t.ver_course}</dt><dd>{courseTitle(lang, certificate.course_id) ?? certificate.course_id}</dd>
        <dt>{lectures ? t.cert_sheet_count_lectures : t.cert_sheet_count_lessons}</dt><dd>{certificate.lesson_count}</dd>
        {certificate.course_minutes > 0 && (<><dt>{t.cert_sheet_time}</dt><dd>{minutesText(lang, certificate.course_minutes)}</dd></>)}
        <dt>{t.cert_sheet_date}</dt><dd>{fullDate(lang, new Date(certificate.issued_at))}</dd>
        <dt>{t.cert_sheet_code}</dt><dd>{formatCertCode(certificate.code)}</dd>
      </dl>
      <p className="field-help">{t.cert_sheet_note}</p>
    </div>
  );
}
