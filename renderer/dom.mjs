// Public DOM adaptation only. Never reach React internals or application stores.
export function visible(node) {
  return !!node?.getClientRects?.().length && !node.closest('[hidden],[inert],[aria-hidden="true"],[data-visible="false"]');
}
export function pane() {
  for (const selector of ['[data-session-pane][data-visible="true"]', '.chat-surface[data-visible="true"],.main-pane[data-visible="true"]', '.chat-surface,.main-pane']) {
    const found = [...document.querySelectorAll(selector)].filter(visible);
    const outer = found.filter(node => !found.some(other => other !== node && other.contains(node)));
    if (outer.length === 1) return outer[0];
    if (outer.length > 1) return null;
  }
  return null;
}
export function rows() {
  const scope = pane();
  if (!scope) return [];
  const found = [...scope.querySelectorAll('.message-row.user,.message-row.assistant,.assistant-turn,[data-message-role="user"],[data-message-role="assistant"],[data-role="user"],[data-role="assistant"]')].filter(visible);
  return found.filter(node => !found.some(other => other !== node && other.contains(node)));
}
export function text(node) { return (node?.innerText || node?.textContent || '').trim(); }
const EXCLUDED = '.turn-process-body,.tool-row,.tool-result,.thinking-prose,.message-actions,button,[aria-hidden="true"],[hidden]';
export function messageBody(row) {
  if (!row) return '';
  const parts = [...row.querySelectorAll('.message-user-text,.prose-chat,.message-content,[data-message-content]')]
    .filter(node => !node.closest(EXCLUDED));
  const outer = parts.filter(node => !parts.some(other => other !== node && other.contains(node)));
  const clean = node => {
    const clone = node.cloneNode(true);
    clone.querySelectorAll(EXCLUDED).forEach(child => child.remove());
    clone.querySelectorAll('br').forEach(child => child.replaceWith('\n'));
    clone.querySelectorAll('p,div,li,pre,h1,h2,h3,h4,tr').forEach(child => child.append('\n'));
    return text(clone);
  };
  return (outer.length ? outer : [row.querySelector('.message-col,.message-body') || row]).map(clean).filter(Boolean).join('\n\n');
}
export function isUserRow(row) {
  return row?.classList.contains('user') || row?.getAttribute('data-message-role') === 'user' || row?.getAttribute('data-role') === 'user';
}
export function domSessionId() {
  const current = pane();
  if (!current || document.querySelector('.chat-surface.session-switching,[data-session-switching="true"]')) return '';
  const id = current.getAttribute('data-session-pane');
  if (id && id !== 'visible-session' && id !== 'true') return id;
  const active = [...document.querySelectorAll('.thread-item.active[data-sidebar-session-row],[data-session-row][aria-current="true"]')].filter(visible);
  return active.length === 1 ? active[0].getAttribute('data-sidebar-session-row') || active[0].getAttribute('data-session-row') || '' : '';
}
