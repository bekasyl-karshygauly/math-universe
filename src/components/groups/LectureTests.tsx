'use client';

import { I18N } from '../../data/i18n';
import { fmt } from '../../data/i18n-lab';
import { MATH1_LECTURES, MATH1_PASS_PERCENT } from '../../data/math1';
import type { GroupReport, GroupStudent } from '../../lib/groups';
import type { Language } from '../../lib/storage';
import { MathText } from '../math1/shared';
import { lessonTitle, percentText, testedLessons } from './shared';
import styles from './groups.module.css';

const HARD_QUESTIONS = 5;

/** Results of the lecture tests: students by lectures, then the questions the group gets wrong most often. */
export function LectureTests({ lang, report, students }: {
  lang: Language;
  report: GroupReport;
  /** In the order chosen in the students table. */
  students: GroupStudent[];
}) {
  const t = I18N[lang];
  const lessons = testedLessons(report.group.course_id);
  const taken = students.some(student => student.tests.length > 0);
  const hardest = report.questions
    .filter(item => item.wrong > 0)
    .sort((a, b) => b.wrong / b.answered - a.wrong / a.answered || b.wrong - a.wrong)
    .slice(0, HARD_QUESTIONS);

  return (
    <section aria-label={t.grp_tests_title}>
      <h4 className={styles.blockTitle}>{t.grp_tests_title}</h4>
      {!taken ? <p className={styles.empty}>{t.grp_tests_empty}</p> : (
        <>
          <p className="field-help">{fmt(t.grp_tests_help, { p: percentText(lang, MATH1_PASS_PERCENT) })}</p>
          <div className={`scroll-x ${styles.tableWrap} ${styles.testsWrap}`} tabIndex={0} role="region" aria-label={t.grp_tests_title}>
            <table className={`data-table ${styles.table}`}>
              <thead>
                <tr>
                  <th scope="col">{t.grp_col_student}</th>
                  {lessons.map(index => (
                    <th key={index} scope="col" title={lessonTitle(lang, report.group.course_id, index)}>
                      <span aria-hidden="true">{index + 1}</span>
                      <span className="sr-only">
                        {fmt(t.grp_lesson_n, { n: index + 1, title: lessonTitle(lang, report.group.course_id, index) })}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {students.map(student => (
                  <tr key={student.user_id}>
                    <th scope="row" className={styles.studentCell}><span className={styles.studentName}>{student.name}</span></th>
                    {lessons.map(index => {
                      const test = student.tests.find(item => item.lesson === index);
                      if (!test) return <td key={index} className={styles.muted}>—</td>;
                      return (
                        <td key={index} className={test.passed ? undefined : styles.testFailed} title={fmt(t.grp_attempts, { n: test.attempts })}>
                          <span className={styles.figure}>{percentText(lang, test.best)}</span>
                          {!test.passed && <small>{t.grp_test_failed}</small>}
                          {test.attempts > 1 && <small>{fmt(t.grp_test_first, { p: percentText(lang, test.first) })}</small>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {hardest.length > 0 && (
            <div className={styles.hardest}>
              <h5 className={styles.blockTitle}>{t.grp_hard_title}</h5>
              <p className="field-help">{t.grp_hard_help}</p>
              <ol>
                {hardest.map(item => {
                  const question = MATH1_LECTURES[item.lesson]?.test[item.question];
                  if (!question) return null;
                  return (
                    <li key={`${item.lesson}-${item.question}`}>
                      <p className={styles.hardMeta}>
                        <span>{fmt(t.grp_lesson_n, { n: item.lesson + 1, title: lessonTitle(lang, report.group.course_id, item.lesson) })}</span>
                        <b>{fmt(t.grp_hard_wrong, { n: item.wrong, total: item.answered })}</b>
                      </p>
                      <MathText as="p" text={question.q[lang]} />
                      <p className={styles.hardAnswer}>
                        {t.grp_hard_answer} <MathText text={question.options[question.correct][lang]} />
                      </p>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </>
      )}
    </section>
  );
}
