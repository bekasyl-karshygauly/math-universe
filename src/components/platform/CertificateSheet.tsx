'use client';

import { I18N } from '../../data/i18n';
import { fmt, htmlLang } from '../../data/i18n-lab';
import { MATH1_COURSE_ID } from '../../data/math1/constants';
import { formatCertCode, verifyLink, type Certificate } from '../../lib/platform';
import type { Language } from '../../lib/storage';
import { courseTitle, fullDate, minutesText } from '../activity/format';
import styles from './platform.module.css';

/** The certificate as printed: landscape A4, in its own language, independent of the site theme. */
export function CertificateSheet({ certificate, lang }: { certificate: Certificate; lang: Language }) {
  const t = I18N[lang];
  const lectures = certificate.course_id === MATH1_COURSE_ID;
  const course = courseTitle(lang, certificate.course_id) ?? certificate.course_id;
  const code = formatCertCode(certificate.code);
  const link = verifyLink(certificate.code).replace(/^https?:\/\//, '');

  return (
    <div className={styles.sheetWrap}>
      <article className={styles.sheet} lang={htmlLang(lang)} aria-label={fmt(t.cert_preview, { course })}>
        <div className={styles.sheetFrame}>
          <header className={styles.sheetHead}>
            <span className={styles.brand}>Math Universe</span>
            <span className={styles.sheetCode}>{code}</span>
          </header>
          <div className={styles.sheetBody}>
            <p className={styles.sheetTitle}>{t.cert_sheet_title}</p>
            <p className={styles.sheetPre}>{t.cert_sheet_pre}</p>
            <p className={styles.sheetName}>{certificate.holder_name}</p>
            <p className={styles.sheetPost}>
              {fmt(lectures ? t.cert_sheet_post_lectures : t.cert_sheet_post_lessons, { n: certificate.lesson_count, course })}
            </p>
            <dl className={styles.sheetFacts}>
              <div><dt>{t.cert_sheet_date}</dt><dd>{fullDate(lang, new Date(certificate.issued_at))}</dd></div>
              <div>
                <dt>{lectures ? t.cert_sheet_count_lectures : t.cert_sheet_count_lessons}</dt>
                <dd>{certificate.lesson_count}</dd>
              </div>
              {certificate.course_minutes > 0 && (
                <div><dt>{t.cert_sheet_time}</dt><dd>{minutesText(lang, certificate.course_minutes)}</dd></div>
              )}
              <div><dt>{t.cert_sheet_code}</dt><dd>{code}</dd></div>
            </dl>
          </div>
          <footer className={styles.sheetFoot}>
            <span>{t.cert_sheet_verify}: <b>{link}</b></span>
            <span>{t.cert_sheet_note}</span>
          </footer>
        </div>
      </article>
    </div>
  );
}
