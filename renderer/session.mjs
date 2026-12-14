import { domSessionId, pane } from './dom.mjs';
// The renderer dispatches only a declared own-plugin method. Host API stays in main.js.
export function trackSession(pi, changed) {
  let stopped = false, pending = false, epoch = 0, current = '', timer;
  const publish = value => { if (!stopped && value !== current) { current = value; changed(value); } };
  const refresh = async () => {
    if (stopped || pending || document.hidden) return;
    const domId = domSessionId();
    if (domId) { publish(domId); return; }
    if (!pane()) { publish(''); return; }
    const version = epoch, before = pane();
    pending = true;
    try {
      const value = await pi.dispatch('plugin.call', { method: 'studio.getActiveSession', args: {} });
      if (!stopped && version === epoch && pane() === before && !domSessionId()) {
        publish(typeof value?.sessionId === 'string' ? value.sessionId : '');
      }
    } catch { if (!stopped && version === epoch) publish(''); }
    finally { pending = false; }
  };
  const observer = new MutationObserver(records => {
    if (!records.some(record => (record.type === 'attributes' && (record.attributeName !== 'class' || record.target.matches('.thread-item,.chat-surface,.main-pane'))) || [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === 1 && (node.matches?.('[data-session-pane],.chat-surface,.main-pane') || node.querySelector?.('[data-session-pane],.chat-surface,.main-pane'))))) return;
    epoch++;
    publish(domSessionId());
    clearTimeout(timer); timer = setTimeout(refresh, 180);
  });
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class','data-session-pane','data-visible','data-session-switching','aria-current'] });
  const interval = setInterval(refresh, 2000);
  void refresh();
  return () => { stopped = true; epoch++; observer.disconnect(); clearInterval(interval); clearTimeout(timer); };
}
