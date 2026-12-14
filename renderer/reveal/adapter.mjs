import { pane, visible } from '../dom.mjs';
import { trackSession } from '../session.mjs';
import { CHAT_REVEAL_COLOR_VAR, CHAT_REVEAL_RUN_ATTR } from './constants.mjs';
// Verified against host-assets/ChatSurface-D43fsS0Q.js: the fragment, not
// the whole turn, owns the streaming flag. Virtualized history is placeholder.
export const STREAMING_SELECTOR = '.assistant-turn-fragment.streaming > .prose-chat[data-transcript-content="mounted"]';
export const STREAMING_ATTRIBUTE = 'class';
export const DARK_THEME_ATTRIBUTE = 'data-theme';
const excluded = '.turn-process-body,.tool-row,.tool-result,.thinking-prose,.permission-card,.subagent-answer,[role="dialog"],button';
export function inCurrentConversation(container) {
  const current = pane();
  return !!current && !document.querySelector('.chat-surface.session-switching,[data-session-switching="true"]') && current.contains(container) && visible(container) && !container.closest(excluded);
}
export function requestFrame({ write }) {
  const id = requestAnimationFrame(write);
  return () => cancelAnimationFrame(id);
}
export function subscribeMutations(target, options, callback) {
  const observer = new MutationObserver(callback);
  observer.observe(target, options);
  return () => observer.disconnect();
}
export function observeSession(pi, callback) { return trackSession(pi, callback); }

export function relevantAttributeMutation(record, liveContainers) {
  if (record.attributeName !== 'class') return true;
  const target = record.target;
  if (!(target instanceof Element)) return false;
  if (target === document.body || target.matches('.main-pane,.chat-surface,.assistant-turn-fragment')) return true;
  return !!target.closest(STREAMING_SELECTOR) || !!target.querySelector(STREAMING_SELECTOR) || liveContainers.some(live => target.contains(live) || live.contains(target));
}

// Restore exactly the properties we own. Prune removed/rebuilt Markdown nodes
// on structural scans so the bookkeeping cannot retain every token in a stream.
export function createOwnedColorPublisher() {
  const owned = new Map();
  let reads = new WeakMap();
  const restoreOne = (element, before) => {
    if (element.getAttribute(CHAT_REVEAL_RUN_ATTR) === '') {
      if (before.attr === null) element.removeAttribute(CHAT_REVEAL_RUN_ATTR);
      else element.setAttribute(CHAT_REVEAL_RUN_ATTR, before.attr);
    }
    if (element.style.getPropertyValue(CHAT_REVEAL_COLOR_VAR) === before.written) {
      if (before.value) element.style.setProperty(CHAT_REVEAL_COLOR_VAR, before.value, before.priority);
      else element.style.removeProperty(CHAT_REVEAL_COLOR_VAR);
      if (!before.hadStyle && element.getAttribute('style') === '') element.removeAttribute('style');
    }
    owned.delete(element);
    reads.delete(element);
  };
  const publish = element => {
    if (!element?.isConnected) return;
    const decidedBy = `${document.documentElement.getAttribute('data-theme')} ${document.documentElement.getAttribute('data-plugin-theme')} ${document.body.getAttribute('class')} ${element.getAttribute('class')}`;
    if (reads.get(element) === decidedBy) return;
    reads.set(element, decidedBy);
    let before = owned.get(element);
    if (!before) {
      before = { attr: element.getAttribute(CHAT_REVEAL_RUN_ATTR), value: element.style.getPropertyValue(CHAT_REVEAL_COLOR_VAR), priority: element.style.getPropertyPriority(CHAT_REVEAL_COLOR_VAR), hadStyle: element.hasAttribute('style'), written: null };
      owned.set(element, before);
    }
    if (!element.hasAttribute(CHAT_REVEAL_RUN_ATTR)) element.setAttribute(CHAT_REVEAL_RUN_ATTR, '');
    const style = getComputedStyle(element), color = style.color;
    if (style.getPropertyValue(CHAT_REVEAL_COLOR_VAR).trim() !== color) {
      element.style.setProperty(CHAT_REVEAL_COLOR_VAR, color);
      before.written = color;
    }
  };
  publish.restore = () => { for (const [element, before] of owned) restoreOne(element, before); reads = new WeakMap(); };
  publish.prune = () => { for (const [element, before] of owned) { const container = element.closest(STREAMING_SELECTOR); if (!element.isConnected || !container || !inCurrentConversation(container)) restoreOne(element, before); } };
  return publish;
}
