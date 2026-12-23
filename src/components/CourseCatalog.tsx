'use client';

import { ArrowUpRight, Check } from 'lucide-react';
import { CATALOG, courseNumber } from '../data/catalog';
import { I18N } from '../data/i18n';
import { fmt } from '../data/i18n-lab';
import type { Language } from '../lib/storage';
import { Reveal } from './ui/Reveal';

/** Every course by group: elementary mathematics, then higher mathematics with «Математика 1». */
export function CourseCatalog({ lang, progress, query = '', headingLevel = 3, animated = false, onOpen }: {
  lang: Language;
  progress: Record<string, boolean[]>;
  /** Lower-case search text; empty shows everything. */
  query?: string;
  headingLevel?: 2 | 3;
  animated?: boolean;
  onOpen: (courseId: string) => void;
}) {
  const t = I18N[lang];
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const has = (text: Record<Language, string>) => text[lang].toLowerCase().includes(query);
  const groups = CATALOG.map((group) => ({
    ...group,
    // A search for the group's own name lists the whole group
    courses: !query || t[group.titleKey].toLowerCase().includes(query)
      ? group.courses
      : group.courses.filter((c) => has(c.title) || has(c.desc) || c.lessonTitles.some(has)),
  })).filter((group) => group.courses.length > 0);

  const found = groups.reduce((sum, group) => sum + group.courses.length, 0);

  return (
    <>
      {/* Screen readers hear how many courses a search leaves */}
      <p className="sr-only" aria-live="polite">{query && found}</p>
      {found === 0 && <p className="empty-state">{t.search_empty}</p>}
      {groups.map((group) => (
        <section key={group.id} className="course-group" aria-labelledby={`course-group-${group.id}`}>
          <Heading id={`course-group-${group.id}`} className="course-group__title">{t[group.titleKey]}</Heading>
          <ol className="course-list">
            {group.courses.map((c, i) => {
              const done = (progress[c.id] || []).slice(0, c.total).filter(Boolean).length;
              const pct = Math.round((done / c.total) * 100);
              const matches = query ? c.lessonTitles.filter(has) : [];
              return (
                <Reveal as="li" index={i} key={c.id} disabled={!animated}>
                  <button type="button" className="course-row" onClick={() => onOpen(c.id)}>
                    <span className="course-row__num mono">{courseNumber(c.id)}</span>
                    <span className="course-row__main">
                      <span className="course-row__title">{c.title[lang]}</span>
                      <span className="course-row__desc">{c.desc[lang]}</span>
                      {matches.length > 0 && (
                        <span className="course-row__matches">
                          {matches.map((title) => <span key={title[lang]} className="chip chip--accent">{title[lang]}</span>)}
                        </span>
                      )}
                    </span>
                    <span className="course-row__meta">
                      <span className="mono">{fmt(t.course_done, { done, total: c.total })}</span>
                      <span className="progress-track" aria-hidden="true">
                        <span className="progress-fill" style={{ display: 'block', width: `${pct}%` }} />
                      </span>
                      {done === c.total && (
                        <span className="course-row__done"><Check size={14} aria-hidden="true" /> {pct}%</span>
                      )}
                    </span>
                    <ArrowUpRight size={20} aria-hidden="true" className="course-row__arrow" />
                  </button>
                </Reveal>
              );
            })}
          </ol>
        </section>
      ))}
    </>
  );
}
