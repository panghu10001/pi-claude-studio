import { createChatRevealEngine } from './reveal/reveal-engine.mjs';
import { revealCSS } from './reveal/styles.mjs';

/** Call sync() after preference writes. Unsupported browsers fail closed.
 * readPrefs(): {chatReveal:'on'|'off', motion:'full'|'reduced'|'system'}
 * PI session fallback is provided by trackSession(pi,onId).
 */
export function mountReveal({ pi, readPrefs }) {
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let stop = null, style = null, previous = null, disposed = false;
  const disable = () => {
    stop?.(); stop = null;
    style?.remove(); style = null;
    if (previous !== null) {
      if (previous.present) document.documentElement.setAttribute('data-cs-reveal-active', previous.value);
      else document.documentElement.removeAttribute('data-cs-reveal-active');
      previous = null;
    }
  };
  const sync = () => {
    if (disposed) return;
    const prefs = readPrefs();
    const allowed = prefs.chatReveal === 'on' && prefs.motion !== 'reduced' && !(prefs.motion !== 'full' && media.matches);
    if (!allowed) { disable(); return; }
    if (stop) return;
    if (!globalThis.CSS?.highlights || typeof globalThis.Highlight !== 'function' || typeof globalThis.StaticRange !== 'function' || !CSS.supports('color', 'color-mix(in srgb, currentColor 50%, transparent)')) return;
    previous = { present: document.documentElement.hasAttribute('data-cs-reveal-active'), value: document.documentElement.getAttribute('data-cs-reveal-active') };
    document.documentElement.setAttribute('data-cs-reveal-active', '');
    style = document.createElement('style'); style.dataset.csRevealStyle = ''; style.textContent = revealCSS; document.head.append(style);
    try { stop = createChatRevealEngine({ pi }); if (!stop) disable(); }
    catch (error) { disable(); throw error; }
  };
  media.addEventListener('change', sync);
  sync();
  return { sync, dispose() { if (disposed) return; disposed = true; media.removeEventListener('change', sync); disable(); } };
}
