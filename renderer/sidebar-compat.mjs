import { visible } from './dom.mjs';

// PI renders separate expand/collapse buttons and replaces them on navigation.
// Project disclosures also expose aria-expanded; names cannot identify the rail.
const nativeToggle = () => [...document.querySelectorAll('button[data-nav="toggle-sidebar"][aria-expanded]')]
  .find(node => visible(node) && !node.closest('.is-exiting'));

export function mountSidebarPeek({ enabled }) {
  const abort = new AbortController();
  let timer, owned = false, stopped = false;
  const clear = () => { clearTimeout(timer); timer = undefined; };
  const closeOwned = () => {
    if (!owned) return;
    owned = false;
    const toggle = nativeToggle();
    if (toggle?.getAttribute('aria-expanded') === 'true') toggle.click();
  };
  const update = () => { clear(); if (!enabled()) closeOwned(); };
  document.addEventListener('pointermove', event => {
    clear();
    if (!enabled()) { closeOwned(); return; }
    if (event.clientX < 8 && !owned) {
      const toggle = nativeToggle();
      if (toggle?.getAttribute('aria-expanded') === 'false') timer = setTimeout(() => {
        if (stopped || !enabled()) return;
        const current = nativeToggle();
        if (current?.getAttribute('aria-expanded') !== 'false') return;
        owned = true;
        current.click();
      }, 350);
    } else if (owned) {
      const sidebar = document.querySelector('.sidebar-surface:not(.is-exiting)');
      if (sidebar && event.clientX > sidebar.getBoundingClientRect().right + 24 && !sidebar.contains(document.activeElement)) {
        timer = setTimeout(closeOwned, 650);
      }
    }
  }, { signal: abort.signal, passive: true });
  // A real click (including keyboard activation) commits the user's choice.
  document.addEventListener('click', event => {
    if (event.isTrusted && event.target.closest?.('.sidebar-surface,[data-nav="toggle-sidebar"]')) {
      clear();
      owned = false;
    }
  }, { signal: abort.signal, capture: true });
  return {
    update,
    destroy() { stopped = true; clear(); abort.abort(); closeOwned(); },
  };
}
