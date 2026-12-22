'use client';

import { ArrowRight, Lock } from 'lucide-react';
import { I18N } from '../data/i18n';
import { fmt } from '../data/i18n-lab';
import type { Language } from '../lib/storage';

/** Shown in place of a topic opened by a link or search before the previous ones are finished. */
export function LockedTopic({ lang, current, onOpenCurrent }: {
  lang: Language;
  /** Title of the topic to finish first. */
  current: string;
  onOpenCurrent: () => void;
}) {
  const t = I18N[lang];
  return (
    <div className="locked-topic" role="status">
      <Lock size={24} aria-hidden="true" />
      <h2 className="lesson__title">{t.lock_title}</h2>
      <p>{fmt(t.lock_text, { title: current })}</p>
      <button type="button" className="btn btn--primary" onClick={onOpenCurrent}>
        {t.lock_open} <ArrowRight size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
