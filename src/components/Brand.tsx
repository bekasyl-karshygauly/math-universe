import { I18N } from '../data/i18n';
import type { Language } from '../lib/storage';

/** Logo button that leads home; used in the side menu and in the narrow-screen header. */
export function Brand({ lang, onHome }: { lang: Language; onHome: () => void }) {
  return (
    <button type="button" className="brand" onClick={onHome} aria-label="Math Universe">
      <span className="brand__mark" aria-hidden="true">
        m<span>u</span>
      </span>
      <span className="brand__name" aria-hidden="true">
        Math Universe
        <br />
        {I18N[lang].brand_sub}
      </span>
    </button>
  );
}
