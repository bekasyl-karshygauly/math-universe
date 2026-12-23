'use client';

import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity, Award, BookOpen, Calculator, ChartSpline, GraduationCap, House, Lightbulb, ListChecks, NotebookPen,
  PanelLeftClose, PanelLeftOpen, Sparkles, X, type LucideIcon,
} from 'lucide-react';
import { I18N } from '../data/i18n';
import { useReduceMotion } from '../lib/motionPref';
import { playSmoothSound } from '../lib/sound';
import type { Language } from '../lib/storage';
import { Brand } from './Brand';
import { useModal } from './ui/useModal';

export type NavPage = 'home' | 'courses' | 'math1' | 'calc' | 'plot' | 'quiz' | 'activity' | 'notes' | 'hacks' | 'bonus'
  | 'certificates'
  // Screens reached from the footer, not from the menu.
  | 'stats' | 'verify';

interface NavItem { id: NavPage; key: string; icon: LucideIcon }

const NAV_GROUPS: { key?: string; items: NavItem[] }[] = [
  { items: [{ id: 'home', key: 'nav_home', icon: House }] },
  {
    key: 'nav_group_study',
    items: [
      { id: 'courses', key: 'nav_courses', icon: BookOpen },
      { id: 'math1', key: 'nav_math1', icon: GraduationCap },
      { id: 'quiz', key: 'nav_quiz', icon: ListChecks },
    ],
  },
  {
    key: 'nav_group_tools',
    items: [
      { id: 'calc', key: 'nav_calc', icon: Calculator },
      { id: 'plot', key: 'nav_plot', icon: ChartSpline },
      { id: 'notes', key: 'nav_notes', icon: NotebookPen },
    ],
  },
  {
    key: 'nav_group_progress',
    items: [
      { id: 'activity', key: 'nav_activity', icon: Activity },
      { id: 'certificates', key: 'nav_certificates', icon: Award },
    ],
  },
  {
    key: 'nav_group_more',
    items: [
      { id: 'hacks', key: 'nav_hacks', icon: Lightbulb },
      { id: 'bonus', key: 'nav_bonus', icon: Sparkles },
    ],
  },
];

const COLLAPSED_KEY = 'mu_sidebar';

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === 'collapsed';
  } catch {
    return false;
  }
}

interface SideNavProps {
  currentPage: NavPage;
  lang: Language;
  onSelectPage: (page: NavPage) => void;
}

function NavList({ currentPage, lang, onSelectPage, compact = false }: SideNavProps & { compact?: boolean }) {
  const t = I18N[lang];
  return (
    <nav className="side-nav__scroll" aria-label={t.nav_label}>
      {NAV_GROUPS.map((group) => (
        <div key={group.key ?? 'home'} className="side-nav__group">
          {group.key && <p className="side-nav__heading">{t[group.key]}</p>}
          <ul>
            {group.items.map(({ id, key, icon: Icon }) => (
              <li key={id}>
                <button
                  type="button"
                  className="side-nav__link"
                  aria-current={currentPage === id ? 'page' : undefined}
                  title={compact ? t[key] : undefined}
                  onClick={() => {
                    playSmoothSound();
                    onSelectPage(id);
                  }}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span className="side-nav__label">{t[key]}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Sections of the site down the left side; can be folded to icons. Hidden on narrow screens (see NavDrawer). */
export function SideNav(props: SideNavProps) {
  const t = I18N[props.lang];
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSED_KEY, next ? 'collapsed' : 'open');
    } catch { /* The choice then lasts until the page is reloaded. */ }
  };
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <aside className={`side-nav${collapsed ? ' side-nav--collapsed' : ''}`}>
      <Brand lang={props.lang} onHome={() => props.onSelectPage('home')} />
      <NavList {...props} compact={collapsed} />
      <button type="button" className="side-nav__link side-nav__toggle" aria-expanded={!collapsed} onClick={toggle}
        aria-label={collapsed ? t.nav_expand : t.nav_collapse} title={collapsed ? t.nav_expand : undefined}>
        <Icon size={18} aria-hidden="true" />
        <span className="side-nav__label">{t.nav_collapse}</span>
      </button>
    </aside>
  );
}

/** The same menu sliding in from the left on phones and tablets. Mount inside AnimatePresence. */
export function NavDrawer({ onClose, onSelectPage, ...props }: SideNavProps & { onClose: () => void }) {
  const t = I18N[props.lang];
  const panelRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReduceMotion();
  useModal(panelRef, onClose);
  const select = (page: NavPage) => {
    onClose();
    onSelectPage(page);
  };
  return (
    <motion.div className="nav-drawer" data-lenis-prevent
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.2 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}>
      <motion.div ref={panelRef} role="dialog" aria-modal="true" aria-label={t.nav_label} tabIndex={-1} className="nav-drawer__panel"
        initial={{ x: reduceMotion ? 0 : '-100%' }} animate={{ x: 0 }} exit={{ x: reduceMotion ? 0 : '-100%' }}
        transition={{ duration: reduceMotion ? 0 : 0.25, ease: [0.2, 0, 0, 1] }}>
        <div className="nav-drawer__head">
          <Brand lang={props.lang} onHome={() => select('home')} />
          <button type="button" className="icon-btn" data-autofocus onClick={onClose} aria-label={t.close} title={t.close}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <NavList {...props} onSelectPage={select} />
      </motion.div>
    </motion.div>
  );
}
