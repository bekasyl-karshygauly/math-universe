import { scrollToElement } from '../LenisProvider';

export function scrollToStudyTarget(target: HTMLElement, smooth: boolean) {
  // The header stays on screen only where it replaces the side menu
  const header = document.querySelector<HTMLElement>('.app-header');
  const clearance = (header && getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0) + 12;
  const reader = target.closest<HTMLElement>('.m1-reader');
  if (!reader || getComputedStyle(reader).overflowY !== 'auto') {
    scrollToElement(target, smooth, -clearance);
    return;
  }

  const bounds = reader.getBoundingClientRect();
  const top = target.getBoundingClientRect().top - bounds.top + reader.scrollTop - 12;
  reader.scrollTo({ top, behavior: smooth ? 'smooth' : 'instant' });
  if (Math.abs(bounds.top - clearance) > 2) {
    scrollToElement(reader, smooth, -clearance);
  }
}
