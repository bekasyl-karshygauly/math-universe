'use client';

import { useEffect, useMemo, useState } from 'react';
import { I18N } from '../../data/i18n';
import { fmt, htmlLang } from '../../data/i18n-lab';
import { COURSES } from '../../data/courses';
import { MATH1_COURSE_ID } from '../../data/math1/constants';
import { getPlatformStats, type PlatformStats } from '../../lib/platform';
import type { Language } from '../../lib/storage';
import { PageHeader } from '../ui/PageHeader';
import { courseTitle, fullDate, minutesText, shortDate, topicTitle } from '../activity/format';
import styles from './platform.module.css';

const COURSE_ORDER = [MATH1_COURSE_ID, ...COURSES.map(course => course.id)];

/** «Платформа в цифрах»: public totals for presenting the site; no names. */
export function StatsView({ lang }: { lang: Language }) {
  const t = I18N[lang];
  const [stats, setStats] = useState<PlatformStats>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    setFailed(false);
    getPlatformStats(request.signal).then(result => {
      if (!request.signal.aborted) setStats(result);
    }).catch(() => {
      if (!request.signal.aborted) setFailed(true);
    });
    return () => request.abort();
  }, [revision]);

  return (
    <div className={styles.view}>
      <PageHeader eyebrow={t.pf_eyebrow} title={t.pf_title} lead={t.pf_lead} />
      {failed && !stats ? (
        <div className="empty-state" role="status">
          <p>{t.pf_error}</p>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => setRevision(value => value + 1)}>
            {t.activity_retry}
          </button>
        </div>
      ) : !stats ? (
        <p className="empty-state" role="status">{t.loading}</p>
      ) : (
        <StatsContent lang={lang} stats={stats} />
      )}
    </div>
  );
}

function StatsContent({ lang, stats }: { lang: Language; stats: PlatformStats }) {
  const t = I18N[lang];
  const number = new Intl.NumberFormat(htmlLang(lang));
  const percent = (value: number) => new Intl.NumberFormat(htmlLang(lang), { style: 'percent', maximumFractionDigits: 0 }).format(value / 100);
  const time = new Intl.DateTimeFormat(htmlLang(lang), { hour: '2-digit', minute: '2-digit' }).format(new Date(stats.generated_at));

  const tiles: [string, string, string?][] = [
    [t.pf_accounts, number.format(stats.accounts)],
    [t.pf_visitors, number.format(stats.visitors)],
    [t.pf_learners_30, number.format(stats.learners_30)],
    [t.pf_study, minutesText(lang, stats.study_minutes), fmt(t.pf_study_of, { t: minutesText(lang, stats.site_minutes) })],
    [t.pf_lessons, number.format(stats.lessons_done)],
    [t.pf_quizzes, number.format(stats.quiz_attempts),
      stats.quiz_average === null ? undefined : fmt(t.pf_quiz_avg, { p: percent(stats.quiz_average) })],
    [t.pf_certificates, number.format(stats.certificates)],
  ];

  const courses = useMemo(
    () => [...stats.courses].sort((a, b) => COURSE_ORDER.indexOf(a.course_id) - COURSE_ORDER.indexOf(b.course_id)),
    [stats.courses],
  );

  return (
    <div className={styles.stack}>
      <dl className={styles.tiles}>
        {tiles.map(([label, value, note]) => (
          <div key={label} className={styles.tile}>
            <dt>{label}</dt>
            <dd className={styles.tileValue}>{value}</dd>
            {note && <dd className={styles.tileNote}>{note}</dd>}
          </div>
        ))}
      </dl>

      <section className={`panel ${styles.panel}`} aria-labelledby="pf-weeks">
        <h2 id="pf-weeks" className={styles.panelTitle}>{t.pf_weeks_title}</h2>
        <p className="field-help">{t.pf_weeks_note}</p>
        <WeekBars lang={lang} weeks={stats.weeks} />
      </section>

      <section className={`panel ${styles.panel}`} aria-labelledby="pf-math1">
        <h2 id="pf-math1" className={styles.panelTitle}>{courseTitle(lang, MATH1_COURSE_ID)}</h2>
        <dl className={styles.mini}>
          <div><dt>{t.pf_math1_learners}</dt><dd>{number.format(stats.math1.learners)}</dd></div>
          <div><dt>{t.pf_math1_finished}</dt><dd>{number.format(stats.math1.finished)}</dd></div>
          <div><dt>{t.pf_math1_minutes}</dt><dd>{minutesText(lang, stats.math1.minutes)}</dd></div>
        </dl>
        <h3 className={styles.blockTitle}>{t.pf_math1_bars}</h3>
        <LectureBars lang={lang} lectures={stats.math1.lectures} />
      </section>

      <section className={`panel ${styles.panel}`} aria-labelledby="pf-courses">
        <h2 id="pf-courses" className={styles.panelTitle}>{t.pf_courses_title}</h2>
        <div className="scroll-x">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">{t.pf_col_course}</th>
                <th scope="col">{t.pf_col_learners}</th>
                <th scope="col">{t.pf_col_lessons}</th>
              </tr>
            </thead>
            <tbody>
              {courses.map(course => (
                <tr key={course.course_id}>
                  <th scope="row" className={styles.rowHead}>{courseTitle(lang, course.course_id) ?? course.course_id}</th>
                  <td>{number.format(course.learners)}</td>
                  <td>{number.format(course.lessons_done)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className={styles.notes}>
        {stats.since && <p className="field-help">{fmt(t.pf_since, { date: fullDate(lang, new Date(stats.since)) })}</p>}
        <p className="field-help">{t.pf_privacy}</p>
        <p className="field-help">{fmt(t.pf_updated, { time })}</p>
      </div>
    </div>
  );
}

function weekDate(start: string) {
  const [y, m, d] = start.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function WeekBars({ lang, weeks }: { lang: Language; weeks: PlatformStats['weeks'] }) {
  const t = I18N[lang];
  const max = Math.max(1, ...weeks.map(week => week.total));
  return (
    <>
      <ul className={styles.legend}>
        <li><span className={styles.swatchStudy} aria-hidden="true" />{t.act_study_time}</li>
        <li><span className={styles.swatchOther} aria-hidden="true" />{t.act_other_time}</li>
      </ul>
      <div className={styles.weeks} aria-hidden="true">
        {weeks.map(week => {
          const label = shortDate(lang, weekDate(week.start));
          return (
            <div key={week.start} className={styles.week}
              title={`${fmt(t.pf_week_of, { d: label })} · ${t.act_study_time}: ${minutesText(lang, week.study)} · ${t.act_site_time}: ${minutesText(lang, week.total)}`}>
              <div className={styles.weekStack} style={{ height: `${(week.total / max) * 100}%` }}>
                {week.total - week.study > 0 && <span className={styles.other} style={{ flexGrow: week.total - week.study }} />}
                {week.study > 0 && <span className={styles.study} style={{ flexGrow: week.study }} />}
              </div>
              <span className={styles.weekTick}>{label}</span>
            </div>
          );
        })}
      </div>
      <details className={styles.tableToggle}>
        <summary>{t.act_table}</summary>
        <table className="data-table">
          <thead><tr><th scope="col">{t.pf_week}</th><th scope="col">{t.act_study_time}</th><th scope="col">{t.act_site_time}</th></tr></thead>
          <tbody>
            {weeks.map(week => (
              <tr key={week.start}>
                <th scope="row">{fmt(t.pf_week_of, { d: shortDate(lang, weekDate(week.start)) })}</th>
                <td>{minutesText(lang, week.study)}</td>
                <td>{minutesText(lang, week.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}

function LectureBars({ lang, lectures }: { lang: Language; lectures: number[] }) {
  const t = I18N[lang];
  const number = new Intl.NumberFormat(htmlLang(lang));
  const max = Math.max(1, ...lectures);
  return (
    <ol className={styles.bars}>
      {lectures.map((count, index) => (
        <li key={index} className={styles.bar}>
          <span className={styles.barLabel}>
            {fmt(t.grp_lesson_n, { n: index + 1, title: topicTitle(lang, MATH1_COURSE_ID, index)?.[1] ?? '' })}
          </span>
          <span className={styles.barTrack} aria-hidden="true">
            <span className={styles.barFill} style={{ width: `${(count / max) * 100}%` }} />
          </span>
          <span className={styles.barValue}>{number.format(count)}</span>
        </li>
      ))}
    </ol>
  );
}
