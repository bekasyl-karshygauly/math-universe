'use client';

import React, { useId, useRef } from 'react';
import { motion } from 'motion/react';
import { useReduceMotion } from '../../lib/motionPref';
import { X } from 'lucide-react';
import { useModal } from './useModal';

interface DialogProps {
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  closeLabel: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Extra content in the header row, e.g. a sign-out button */
  headerActions?: React.ReactNode;
  maxWidth?: number;
  /** Fixed height for chat-like dialogs whose body manages its own scroll */
  height?: string;
  bodyClassName?: string;
  onBackdropClose?: boolean;
}

/**
 * Accessible modal: labelled by its title, closes on Escape and backdrop click,
 * traps Tab inside, returns focus to the opener and locks page scroll without
 * shifting the layout (scrollbar width is compensated).
 */
export function Dialog({
  onClose,
  title,
  subtitle,
  closeLabel,
  children,
  footer,
  headerActions,
  maxWidth = 560,
  height,
  bodyClassName = '',
  onBackdropClose = true,
}: DialogProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReduceMotion();

  useModal(panelRef, onClose);

  return (
    <motion.div
      className="dialog-backdrop"
      data-lenis-prevent
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.22 }}
      onMouseDown={(e) => {
        if (onBackdropClose && e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="dialog"
        style={{ maxWidth, height }}
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.99 }}
        transition={{ duration: reduceMotion ? 0 : 0.3, ease: [0.2, 0, 0, 1] }}
      >
        <div className="dialog__header">
          <div style={{ minWidth: 0 }}>
            <h2 id={titleId} className="dialog__title">
              {title}
            </h2>
            {subtitle && <p className="dialog__subtitle">{subtitle}</p>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 'none' }}>
            {headerActions}
            <button type="button" className="icon-btn" onClick={onClose} aria-label={closeLabel} title={closeLabel}>
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className={`dialog__body ${bodyClassName}`.trim()}>{children}</div>
        {footer && <div className="dialog__footer">{footer}</div>}
      </motion.div>
    </motion.div>
  );
}
