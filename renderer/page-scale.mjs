// PI public-DOM adapter; upstream arithmetic: dsh-claude-style 23ca574a985ccdd2e212a0159879bd14bcfa94b8.
// Copyright (c) 2026 Nwflower (upstream helpers), MIT; see vendor/dsh-LICENSE.txt.
/**
 * REVIEWABLE, NOT INTEGRATED. mountPageScale({readPrefs}) -> {sync, dispose}.
 * readPrefs returns canonical prefs (prefs-store/prefs-schema already applies the
 * exact legacy lookup BEFORE trim().slice(0,8).trim()). Do not migrate again here:
 * canonical '1.5' obtained from raw ' 1.5 ' must draw at 60%, not 150%.
 * pageZoom is percent, not a factor or pixels; interfaceFontSize scales UI text
 * only. Empty/invalid/nonpositive rounded values draw at 100%; positive rounded
 * values clamp to 60..200 and 80..160 respectively. parseFloat accepts suffixes.
 *
 * Audited upstream: contracts/src/prefs.ts:227-234,354-361,479-493;
 * client/src/shared/{page-zoom.ts:49-62,interface-font-size.ts:5-21,
 * page-scale.ts:40-101,page-scale-columns.ts:134-256};
 * client/src/features/settings/settings-tab-general.ts:129-165. The UI writes
 * integer percentage strings and resets to '100'. Engine scaled-layer.ts:29-109
 * counter-scales client-positioned host cards; stylesheet cards keep page scale.
 * Settings UI audit: settings-percent-control.ts:36-70,107-146 uses parseInt
 * (not the executor's rounding), maxLength=4, Enter/blur commit, Escape restores
 * current text, invalid/empty commit keeps the current preference, step=1 range
 * commits on native change. Raw stored '' still executes at 100%. Upstream
 * theme/chrome.css:147-165 projects zoom plus viewport width/height on body;
 * typography.css:348-358 uses max(16px,16px*fontScale) below logical width 768.
 *
 * Audited PI assets: host-assets/index.html:15 (#root); index-DGJA1nF8.js:45
 * (root/app-shell), :28 (VX modal-layer-host, Xs portal, w8 html-level tooltip
 * portal); index-yFTWnQ4Y.css:1 (root height:100%, shell flex, --text-* tokens,
 * fixed native popover and viewport caps); ChatSurface-D43fsS0Q.js:10
 * (context uses client DOMRects and Xs portal).
 * #root must be a direct body child. Only it gets zoom and inverse viewport
 * width/height. html/body, #pi-desktop-overlays, #pi-plugin-layers,
 * #claude-studio-root and [data-cs-caret-home] remain in client pixel space.
 * No React nodes are reparented. Known inline-positioned host floats INSIDE
 * #root receive inverse zoom; their inline left/top/maxWidth and CSS vh/vw caps
 * therefore remain client pixels, including late mounts and host repositioning.
 *
 * Integration blockers, deliberately not concealed by this module:
 * - caret-measure.mjs:248-250 mixes client field.left/top with unscaled mirror
 *   dx/dy/client borders/scroll; rich empty/BR fallback also needs scale. Moving
 *   the body caret layer does not fix these measurements or cache invalidation.
 * - Native sidebar drag (index-DGJA1nF8.js:41, H9 deltaX:E.clientX-q.startX)
 *   uses client deltas as CSS widths; divide those by scale in its owner.
 *   Work-panel drag still needs audit. Arbitrary inline absolute geometry,
 *   transformed containing blocks and unknown portals are NOT converted.
 * - PI viewport media queries do not see zoom. Root width marks are projected,
 *   but a full responsive port must replace relevant media queries with them.
 *   Non-float 100vh/100vw/100dvh caps (e.g. transcript hydration spacer, dialogs)
 *   still require the projected page width/height variables in their owner CSS.
 * - Fixed-pixel UI fonts beyond the explicit PI rules below and studio's shadow
 *   UI need coordinated CSS. This module does not claim complete font coverage.
 * - Existing context-card positioning needs refresh after a preference change;
 *   call its owner's refresh or dispatch resize AFTER sync from integration.
 * Mount once after root exists; subscribe store changes to sync; on unload
 * unsubscribe then dispose. If PI replaces #root, call sync (no document watcher).
 */
import { PAGE_ZOOM_MIN, PAGE_ZOOM_MAX, INTERFACE_FONT_SIZE_MIN, INTERFACE_FONT_SIZE_MAX } from './prefs-schema.mjs';

const factorOf = (stored, min, max) => {
  const percent = Math.round(Number.parseFloat(stored));
  return !Number.isFinite(percent) || percent <= 0 ? 1 : Math.min(max, Math.max(min, percent)) / 100;
};
export const pageZoomOf = stored => factorOf(stored, PAGE_ZOOM_MIN, PAGE_ZOOM_MAX);
export const interfaceFontSizeOf = stored => factorOf(stored, INTERFACE_FONT_SIZE_MIN, INTERFACE_FONT_SIZE_MAX);
export const pageZoomText = factor => String(Math.round(factor * 100) / 100);
export const pageZoomPercent = stored => Math.round(pageZoomOf(stored) * 100);
export const interfaceFontSizePercent = stored => Math.round(interfaceFontSizeOf(stored) * 100);

const FLOATS = '.modal-layer-host [style],.context-menu[style],.context-inspector-popover[style],.notification-popover[style],.live-voice-popup[style],.composer-autocomplete[style]';
const WIDTH_MARKS = [1000, 768, 600, 480];
// Public PI token values from index-yFTWnQ4Y.css, not a global --font-scale edit:
// the latter also changes conversation/code fonts and is a different setting.
const TEXT_SIZES = {'3xs':10.5,'2xs':11,xs:11,'xs-plus':11.5,sm:12,'sm-plus':12.5,md:13,'md-plus':13.5,base:14,'base-plus':15,lg:16,'lg-plus':18,xl:20,'2xl':28};
const textTokens = scale => Object.entries(TEXT_SIZES).map(([name, px]) => `--text-${name}:calc(${px}px * var(--font-scale,1) * ${scale});`).join('');
const FONT_CSS = `
#root[data-cs-page-scale-font]{${textTokens('var(--dsh-claude-interface-font-scale,1)')}font-size:var(--text-base)}
#root[data-cs-page-scale-font] :is(.prose-chat,.message-user-text,.thinking-prose,.monaco-editor,.cm-editor){${textTokens('1')}}
#root[data-cs-page-scale-font] :is(.sidebar-surface,.settings-nav){font-size:calc(13px * var(--dsh-claude-interface-font-scale,1))}
#root[data-cs-page-scale-font] :is(.context-menu,.home-project-switcher-menu,.composer-model-menu,.composer-mode-menu,.composer-permission-menu,.composer-model-thinking-menu,.composer-autocomplete,.settings-theme-menu,.settings-menu-select-menu,.turn-usage-popover,.sidebar-floating-menu,.sidebar-submenu) :is(button,[role=menuitem],[role=option]){font-size:calc(13px * var(--dsh-claude-interface-font-scale,1))}
#root[data-cs-page-scale-font] :is(.composer-input,.composer-placeholder){font-size:calc(15px * var(--font-scale,1) * var(--dsh-claude-interface-font-scale,1))}
#root[data-dsh-claude-page-under-768] :is(textarea,input,select,[contenteditable=true],[contenteditable=""]){font-size:max(16px,calc(16px * var(--dsh-claude-interface-font-scale,1)))!important}
`;

// Restore property value AND priority, including preexisting important styles.
// If the host overwrites an owned property, retain that latest host value.
function declarations() {
  const records = new Map();
  const read = (node, key) => [node.style.getPropertyValue(key), node.style.getPropertyPriority(key)];
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  function restore(node, key) {
    const props = records.get(node), saved = props?.get(key);
    if (!saved) return;
    if (same(read(node, key), saved.written)) {
      if (saved.old[0]) node.style.setProperty(key, ...saved.old);
      else node.style.removeProperty(key);
    }
    props.delete(key); if (!props.size) records.delete(node);
  }
  return {
    set(node, key, value) {
      let props = records.get(node);
      if (!props) records.set(node, props = new Map());
      const current = read(node, key);
      let saved = props.get(key);
      if (!saved) props.set(key, saved = {old:current,written:current});
      else if (!same(current, saved.written)) saved.old = current;
      if (current[0] !== value || current[1] !== '') node.style.setProperty(key, value);
      saved.written = read(node, key);
    },
    restore,
    restoreNode(node) { for (const key of [...(records.get(node)?.keys() || [])]) restore(node, key); },
    clear() { for (const node of [...records.keys()]) this.restoreNode(node); },
  };
}

export function mountPageScale({readPrefs = () => ({})} = {}) {
  const styles = declarations(), floats = new Set(), attrs = new Map();
  const fontStyle = document.createElement('style');
  fontStyle.dataset.csPageScaleStyle = ''; fontStyle.textContent = FONT_CSS;
  let root = null, observer = null, frame = null, stopped = false, scale = 1;
  function attr(name, value) {
    if (!attrs.has(name)) attrs.set(name, root.getAttribute(name));
    if (value === null) root.removeAttribute(name);
    else if (root.getAttribute(name) !== value) root.setAttribute(name, value);
  }
  function restoreAttrs() {
    if (!root) return;
    for (const [name, value] of attrs) {
      if (value === null) root.removeAttribute(name); else root.setAttribute(name, value);
    }
    attrs.clear();
  }
  function settleFloats() {
    if (!root || scale === 1 || stopped) return;
    const present = new Set();
    for (const node of root.querySelectorAll(FLOATS)) {
      if (!(node instanceof HTMLElement) || !node.style.left || !node.style.top) continue;
      const position = getComputedStyle(node).position;
      if (position !== 'fixed' && position !== 'absolute') continue;
      // Never divide twice when float wrappers are nested.
      if ([...present].some(parent => parent.contains(node))) continue;
      present.add(node); styles.set(node, 'zoom', String(1 / scale));
    }
    for (const node of floats) if (!present.has(node)) styles.restoreNode(node);
    floats.clear(); for (const node of present) floats.add(node);
  }
  function stopObserver() {
    observer?.disconnect(); observer = null;
    if (frame !== null) cancelAnimationFrame(frame); frame = null;
    for (const node of floats) styles.restoreNode(node); floats.clear();
  }
  function releaseRoot() {
    stopObserver(); restoreAttrs(); if (root) styles.restoreNode(root); root = null;
  }
  function observe() {
    if (observer) return;
    observer = new MutationObserver(records => {
      const relevant = records.some(record => record.type === 'attributes'
        ? floats.has(record.target) || record.target.matches(FLOATS)
        : record.target.closest('.modal-layer-host') || [...record.addedNodes, ...record.removedNodes].some(node => node instanceof Element && (floats.has(node) || node.matches(FLOATS) || node.querySelector(FLOATS))));
      if (relevant && frame === null) frame = requestAnimationFrame(() => { frame = null; settleFloats(); });
    });
    // One observer, only while zoomed, no text/class/general attribute watching.
    observer.observe(root, {subtree:true,childList:true,attributes:true,attributeFilter:['style']});
  }
  function sync() {
    if (stopped) return;
    const candidate = document.getElementById('root');
    if (candidate !== root) { releaseRoot(); if (candidate instanceof HTMLElement && candidate.parentElement === document.body) root = candidate; }
    if (!root) { fontStyle.remove(); return; }
    const prefs = readPrefs() || {};
    scale = pageZoomOf(typeof prefs.pageZoom === 'string' ? prefs.pageZoom : '100');
    const font = interfaceFontSizeOf(typeof prefs.interfaceFontSize === 'string' ? prefs.interfaceFontSize : '100');
    const width = window.innerWidth / scale, height = window.innerHeight / scale;
    if (scale !== 1) {
      styles.set(root, 'zoom', pageZoomText(scale));
      styles.set(root, 'width', `${width}px`); styles.set(root, 'height', `${height}px`);
      styles.set(root, '--dsh-claude-page-width', `${Math.round(width)}px`);
      styles.set(root, '--dsh-claude-page-height', `${Math.round(height)}px`);
      observe(); settleFloats();
    } else {
      stopObserver();
      for (const key of ['zoom','width','height','--dsh-claude-page-width','--dsh-claude-page-height']) styles.restore(root, key);
    }
    if (font !== 1) {
      styles.set(root, '--dsh-claude-interface-font-scale', String(font)); attr('data-cs-page-scale-font', '');
    } else {
      styles.restore(root, '--dsh-claude-interface-font-scale');
      // Hand back the marker as well as the inline property when disabled.
      if (attrs.has('data-cs-page-scale-font')) { const old = attrs.get('data-cs-page-scale-font'); attr('data-cs-page-scale-font', old); }
    }
    for (const mark of WIDTH_MARKS) attr(`data-dsh-claude-page-under-${mark}`, width <= mark ? '' : null);
    if (font !== 1 || width <= 768) { if (!fontStyle.isConnected) document.head.append(fontStyle); }
    else fontStyle.remove();
  }
  window.addEventListener('resize', sync);
  sync();
  return {sync, dispose() {
    if (stopped) return; stopped = true;
    window.removeEventListener('resize', sync); releaseRoot(); styles.clear(); fontStyle.remove();
  }};
}
