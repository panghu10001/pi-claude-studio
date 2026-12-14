import { mountMascot } from './mascot.mjs';
import { mountCaret } from './caret.mjs';
import { mountReveal } from './reveal.mjs';
import { mountRevealSettings } from './reveal-settings.mjs';
import { mountCaretSettings } from './caret-settings.mjs';
import { mountPaletteSettings } from './palette-settings.mjs';
import { createPrefsStore, PREFS_STORAGE_KEY } from './prefs-store.mjs';
import { pane as visiblePane, domSessionId } from './dom.mjs';
import { trackSession } from './session.mjs';
import { mountFeatures } from './features.mjs';
import { WORKSPACE_CSS } from './workspace-style.mjs';
import { THEMES, icon, galleryMarkup, syncGallery } from './theme-gallery.mjs';
import { mountCurrencySettings } from './currency-settings.mjs';
import { FONT_CSS } from './font-faces.mjs';

/**
 * Claude Studio renderer. Host bridge verified against PI-Desktop 0.23:
 * pi-renderer-index.js L30 I$: no theme/settings/window actions; L42 pW/SW:
 * pi.dispatch('plugin.call', { method, args }) is the only renderer bridge action used here;
 * this plugin never submits a draft.
 * No private IPC, application store access or network. Extras read loaded DOM text.
 *
 * Feature contract (all functions are synchronous except pi.dispatch):
 * mountFeatures({ pi, shadow, container: #extras, notify, readPrefs, savePrefs })
 * must return an idempotent cleanup function. notify(message, kind?) is local.
 * readPrefs() / savePrefs(partial) handle validated core preferences.
 * Optional feature storage: readPrefs('features', primitiveDefaults) registers a
 * strict key/type whitelist; savePrefs(partial, 'features') stores that scope.
 * Register defaults before writing. Strings are limited to 80 characters;
 * feature-specific enums/ranges must also be validated by the feature module.
 */
const STORAGE_KEY = 'local.claude-studio.v1';
const THEME_PREFIX = 'plugin:local.claude-studio:';
const ROOT_ATTRIBUTE = 'data-cs-studio';
const REPLACE_EVENT = 'cs:studio-replace';
const FOCUS_ATTRIBUTE = 'data-cs-focus-reading';
const FONTS = Object.freeze({
  serif: '"Claude Studio Anthropic Serif", "Anthropic Serif", Georgia, "Noto Serif SC", "Noto Serif CJK SC", "Source Han Serif SC", "Songti SC", SimSun, serif',
  sans: '"Claude Studio Anthropic Sans", "Anthropic Sans", "Claude Studio Sans", "Noto Sans SC", "Source Han Sans SC", "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
  code: '"Claude Studio Anthropic Mono", "Anthropic Mono", "JetBrains Mono", "Cascadia Code", "SFMono-Regular", Consolas, "Microsoft YaHei", monospace',
});
const UI_FONTS = Object.freeze({
  claude: FONTS.sans,
  system: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
  serif: FONTS.serif,
});
const TABS = [['general','通用'],['appearance','外观'],['conversation','对话'],['motion','动效']];
const OLD_TABS = new Map([['pet','appearance'],['reading','conversation'],['extras','general']]);
const DEFAULTS = Object.freeze({
  theme: 'claude-light', fontSize: 16, chatWidth: 820, leading: 1.75,
  font: 'serif', uiFont: 'claude', focusReading: false, followLatest: false,
  petVisible: true, petMotion: true, petScale: 'medium', petLabels: true,
  petPosition: null, activeTab: 'appearance', caretMotion: 'typing', motion: 'system', mascotScope: 'all', chatReveal: 'on',
});
const STATE_COPY = Object.freeze({
  idle: ['陪你慢慢来', '空闲'], busy: ['正在认真工作', '工作中'],
  done: ['这一段写好了', '回复已结束'], error: ['有一步需要留意', '需要留意'],
  awaiting: ['等你做个决定', '等待确认'], typing: ['我在听，你慢慢写', '正在输入'],
  sleep: ['歇一会儿，随时叫我', '休息中'],
});
const PIXELS = [
  '   TT                TT   ',
  '  TTTT              TTTT  ',
  ' TTHHT              THHTT ',
  ' TTTTT  TT      TT  TTTTT ',
  '  TTT   THHTTTTHHT   TTT  ',
  '   TTTTTTHHHHHHHHTTTTTT   ',
  '     TTTHHHHHHHHHHTTT     ',
  '    TTTHHHEHHHHEHHHTTT    ',
  '    TTHHHHEHHHHEHHHHTT    ',
  '    TTHHHHHHHHHHHHHHTT    ',
  '     TTHHHHTTTTHHHHTT     ',
  '      TTTTHHHHHHTTTT      ',
  '     TT TTTTTTTTTT TT     ',
  '    TT  TT  TT  TT  TT    ',
  '    T   T   TT   T   T    ',
];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
function validateCore(raw = {}) {
  const source = isRecord(raw) ? raw : {};
  const next = { ...DEFAULTS };
  for (const key of ['focusReading', 'followLatest', 'petVisible', 'petMotion', 'petLabels']) {
    if (typeof source[key] === 'boolean') next[key] = source[key];
  }
  for (const [key, min, max, step] of [
    ['fontSize', 14, 22, 1], ['chatWidth', 640, 1100, 10], ['leading', 1.4, 2.1, 0.05],
  ]) {
    if (typeof source[key] === 'number' && Number.isFinite(source[key])) {
      next[key] = Number((Math.round(clamp(source[key], min, max) / step) * step).toFixed(2));
    }
  }
  if (THEMES.includes(source.theme)) next.theme = source.theme;
  else if (typeof source.theme === 'string' && source.theme.endsWith('-dark')) next.theme = 'claude-dark';
  if (typeof source.font === 'string' && Object.hasOwn(FONTS, source.font)) next.font = source.font;
  if (typeof source.uiFont === 'string' && Object.hasOwn(UI_FONTS, source.uiFont)) next.uiFont = source.uiFont;
  if (['small', 'medium', 'large'].includes(source.petScale)) next.petScale = source.petScale;
  if (['typing','off'].includes(source.caretMotion)) next.caretMotion=source.caretMotion;
  if (['system','reduced','full'].includes(source.motion)) next.motion=source.motion;
  if (['all','home'].includes(source.mascotScope)) next.mascotScope=source.mascotScope;
  if (['on','off'].includes(source.chatReveal)) next.chatReveal=source.chatReveal;
  const tab = OLD_TABS.get(source.activeTab) ?? source.activeTab;
  if (TABS.some(([id]) => id === tab)) next.activeTab = tab;
  const position = source.petPosition;
  if (isRecord(position) && [position.x, position.y].every(n => typeof n === 'number' && Number.isFinite(n))) {
    next.petPosition = { x: clamp(position.x, 0, 100000), y: clamp(position.y, 0, 100000) };
  }
  return next;
}
function loadStored() {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    if (!text || text.length > 32768) return {};
    const value = JSON.parse(text);
    return isRecord(value) && value.version === 1 ? value : {};
  } catch { return {}; }
}
function validateFeatureScope(raw, defaults) {
  const result = {};
  for (const [key, fallback] of Object.entries(defaults)) {
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(key) || ['constructor', 'prototype', '__proto__'].includes(key)) continue;
    const value = isRecord(raw) ? raw[key] : undefined;
    if (typeof fallback === 'boolean') result[key] = typeof value === 'boolean' ? value : fallback;
    if (typeof fallback === 'number' && Number.isFinite(fallback)) {
      result[key] = typeof value === 'number' && Number.isFinite(value) ? clamp(value, -1000000, 1000000) : fallback;
    }
    if (typeof fallback === 'string' && fallback.length <= 80) {
      result[key] = typeof value === 'string' && value.length <= 80 && !/[\u0000-\u001f]/.test(value) ? value : fallback;
    }
    if (Object.keys(result).length >= 80) break;
  }
  return result;
}

function renderMarkup() {
  const toggle = (key, title, hint) => `<label class="row" for="pref-${key}"><span class="row-label">${title}<span>${hint}</span></span><input class="switch" type="checkbox" id="pref-${key}" data-pref="${key}"></label>`;
  return `<style>${WORKSPACE_CSS}</style>
    <div id="dock" data-state="idle" data-scale="medium" hidden>
      <button id="pet" type="button" aria-label="打开 Claude 工具，可拖动桌宠；方向键移动，Home 复位" aria-controls="panel" aria-expanded="false" aria-describedby="pet-help"><span class="crab" aria-hidden="true"></span><span id="pet-label">陪你慢慢来</span></button>
      <button id="pet-hide" type="button" aria-label="收起桌宠，保留工具入口" title="收起桌宠">×</button>
      <span class="sr-only" id="pet-help">单击打开工作台。拖动调整位置；方向键移动，Shift 加速；Home 恢复默认位置。</span>
    </div>
    <section id="panel" role="dialog" aria-modal="false" aria-labelledby="panel-title" hidden>
      <header class="panel-header">
        <div class="brand"><span class="brand-icon" aria-hidden="true"></span><h1 id="panel-title">Claude Studio</h1></div>
        <button id="close-panel" class="icon-button" type="button" aria-label="关闭工作台" title="关闭 · Esc">${icon('close')}</button>
      </header>
      <div class="tabs" role="tablist" aria-label="设置分类">${TABS.map(([id,label]) => `<button type="button" role="tab" id="tab-${id}" aria-controls="view-${id}" aria-selected="false" tabindex="-1" data-tab="${id}">${icon(id)}${label}</button>`).join('')}</div>
      <div class="panel-body">
        <div id="view-appearance" role="tabpanel" aria-labelledby="tab-appearance" tabindex="0">
          ${galleryMarkup()}
          <div class="essentials">
            <label class="row" for="pref-uiFont">${icon('font')}<span class="row-label">界面字体</span><select id="pref-uiFont" data-pref="uiFont"><option value="claude">Claude · 无衬线</option><option value="system">系统无衬线</option><option value="serif">衬线 · 思源宋体</option></select></label>
            <label class="row" for="pref-petMotion">${icon('companion')}<span class="row-label">小蟹动画<span id="pet-state-text">空闲</span></span><input class="switch" type="checkbox" id="pref-petMotion" data-pref="petMotion"></label>
          </div>
          <div class="actions" hidden><button id="reset-position">恢复桌宠位置</button><button id="greet-pet">和小蟹打招呼</button></div>
        </div>
        <div id="view-conversation" role="tabpanel" aria-labelledby="tab-conversation" tabindex="0" hidden>
          <div class="preview">
            <div class="preview-head"><small>阅读预览</small><button type="button" id="reset-reading">${icon('restore')}恢复默认</button></div>
            <p id="reading-preview">把复杂的问题，<strong>一点一点</strong>想清楚。<br>Good ideas need <strong>a little room</strong>.</p>
          </div>
          <label class="row" for="pref-font"><span>正文字体</span><select id="pref-font" data-pref="font"><option value="serif">Claude · 衬线</option><option value="sans">无衬线 · 清晰</option><option value="code">等宽 · 专注</option></select></label>
          <div class="type-scales">
            ${[['fontSize','正文字号',14,22,1],['chatWidth','对话宽度',640,1100,10],['leading','阅读行距',1.4,2.1,0.05]].map(([key,title,min,max,step])=>`<div class="scale"><label for="pref-${key}">${title}</label><input type="range" id="pref-${key}" data-pref="${key}" min="${min}" max="${max}" step="${step}"><output id="out-${key}" for="pref-${key}"></output></div>`).join('')}
          </div>
          ${toggle('focusReading','专注阅读','淡化过程区域，悬停或聚焦即恢复；审批与输入保持可见')}
          ${toggle('followLatest','跟随最新回复','只在底部跟随；向上阅读时自动暂停')}
          <p id="follow-state" class="hint"></p><div class="actions"><button type="button" class="button" id="jump-top">↑ 当前记录顶部</button><button type="button" class="button" id="jump-bottom">↓ 最新位置</button></div>
        </div>
        <div id="view-general" role="tabpanel" aria-labelledby="tab-general" tabindex="0" hidden><div id="extras"></div></div>
        <div id="view-motion" role="tabpanel" aria-labelledby="tab-motion" tabindex="0" hidden>
          <label class="row"><span>动画效果</span><select data-pref="motion"><option value="system">跟随系统</option><option value="reduced">减少动态效果</option><option value="full">始终播放</option></select></label>
          <div id="reveal-settings" class="section"></div>
          <div id="caret-settings" class="section"></div>
        </div>
      </div>
      <footer class="panel-footer"><span>${icon('local')}<span id="storage-state">偏好保存在本机</span></span><button type="button" id="about-storage">${icon('about')}关于工作台</button></footer>
    </section>
    <div id="notice" role="status" aria-live="polite" aria-atomic="true" hidden></div>`;
}

let dispose = null;
export function onLoad(pi) {
  onUnload();
  // Renderer generations may overlap while the host awaits the old onLoad.
  // Release the previous generation before registering any global listeners.
  document.dispatchEvent(new Event(REPLACE_EVENT));
  const cleanups = [];
  const timers = new Set();
  let stopped = false;
  const later = (fn, delay) => {
    const timer = setTimeout(() => { timers.delete(timer); if (!stopped) fn(); }, delay);
    timers.add(timer);
    return timer;
  };
  const cancel = timer => { clearTimeout(timer); timers.delete(timer); };
  const listen = (node, name, fn, options) => {
    node.addEventListener(name, fn, options);
    cleanups.push(() => node.removeEventListener(name, fn, options));
  };
  const root = document.documentElement;
  const oldAttributes = new Map([ROOT_ATTRIBUTE, FOCUS_ATTRIBUTE].map(name => [name, root.getAttribute(name)]));
  const instance = `studio-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const host = document.createElement('div');
  host.id = 'claude-studio-root';
  host.lang = 'zh-CN';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none;isolation:isolate;-webkit-app-region:no-drag';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = renderMarkup();
  const $ = selector => shadow.querySelector(selector);
  const panel = $('#panel');
  const pet = $('#pet');
  const dock = $('#dock');
  const readingStyle = document.createElement('style');
  readingStyle.id = 'claude-studio-reading-style';
  const stored = loadStored();
  let prefs = validateCore(stored.core);
  let featureDefaults = {};
  const canonicalPrefs=createPrefsStore();
  const sharedKeys=['motion','caretMotion','mascotScope','chatReveal'];
  let hasCanonicalPrefs=true;
  try{hasCanonicalPrefs=!!localStorage.getItem(PREFS_STORAGE_KEY);}catch{}
  if(!hasCanonicalPrefs){
    const migrated={};for(const key of sharedKeys)if(stored.core?.[key]!==undefined)migrated[key]=stored.core[key];
    if(Object.keys(migrated).length)canonicalPrefs.set(migrated);
  }
  prefs=validateCore({...prefs,...Object.fromEntries(sharedKeys.map(key=>[key,canonicalPrefs.getSnapshot()[key]]))});
  cleanups.push(()=>canonicalPrefs.destroy());
  let featurePrefs = {};
  let featureCleanup = null, mascotUI = null, caretUI = null, revealUI = null;
  let layer = null;
  let storageFailed = false;
  let noticeTimer = null;
  let drag = null;
  let suppressClickUntil = 0;
  let previousFocus = null;
  let position = { x: 0, y: 0 };
  let panelOpen = false;
  let scanTimer = null;
  let activityAt = Date.now();
  let typingUntil = 0;
  let contextKey = '';
  let contextPane = null;
  let switchedAt = 0;
  let busyEvidence = null;
  let doneUntil = 0;
  let lastState = '';
  let scrollTarget = null;
  let scrollCleanup = null;
  let followPinned = false;
  let lastScrollTop = 0;
  let priorScrollHeight = 0;
  let featureRaw = isRecord(stored.features) ? stored.features : {};
  let activeSessionId = '';
  const sessionEventCleanups = [];

  dispose = () => {
    if (stopped) return;
    stopped = true;
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    const pointerId = drag?.id;
    drag = null;
    if (pointerId !== undefined) { try { pet.releasePointerCapture(pointerId); } catch {} }
    try { featureCleanup?.(); } catch (error) { console.warn('[Claude Studio] feature cleanup failed', error); }
    scrollCleanup?.();
    for (const cleanup of cleanups.reverse()) { try { cleanup(); } catch {} }
    for (const cleanup of sessionEventCleanups.splice(0)) { try { cleanup(); } catch {} }
    host.remove();
    try { layer?.close(); } catch {}
    readingStyle.remove();
    if (root.getAttribute(ROOT_ATTRIBUTE) === instance) {
      for (const [name, value] of oldAttributes) {
        if (value === null) root.removeAttribute(name); else root.setAttribute(name, value);
      }
    }
  };
  listen(document, REPLACE_EVENT, onUnload, { once: true });

  function notify(message, kind = 'info') {
    if (stopped) return;
    const notice = $('#notice');
    notice.textContent = String(message ?? '').slice(0, 600);
    notice.dataset.kind = kind;
    notice.hidden = false;
    cancel(noticeTimer);
    noticeTimer = later(() => { notice.hidden = true; }, 5000);
  }
  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, core: prefs, features: featurePrefs }));
      storageFailed = false;
    } catch {
      if (!storageFailed) notify('浏览器未允许保存偏好；本次窗口内的设置仍然有效。', 'error');
      storageFailed = true;
    }
    $('#storage-state').textContent = storageFailed ? '本次有效 · 保存不可用' : '偏好保存在本机';
  }
  function readPrefs(scope = 'core', defaults) {
    if (scope === 'features') {
      if (isRecord(defaults)) {
        featureDefaults = validateFeatureScope(defaults, defaults);
        featurePrefs = validateFeatureScope({ ...featureRaw, ...featurePrefs }, featureDefaults);
        featureRaw = {};
      }
      return { ...featurePrefs };
    }
    return { ...prefs, petPosition: prefs.petPosition ? { ...prefs.petPosition } : null };
  }
  function savePrefs(partial, scope = 'core') {
    if (stopped || !isRecord(partial)) return readPrefs(scope);
    if (scope === 'features') {
      featurePrefs = validateFeatureScope({ ...featurePrefs, ...partial }, featureDefaults);
    } else {
      const previous = prefs;
      prefs = validateCore({ ...prefs, ...partial });
      syncControls();
      applyReading();
      const shared={};for(const key of sharedKeys)if(Object.hasOwn(partial,key))shared[key]=prefs[key];
      if(Object.keys(shared).length)canonicalPrefs.set(shared);
      applyPet();
      mascotUI?.sync();caretUI?.sync();revealUI?.sync();
      if (previous.followLatest !== prefs.followLatest) {
        followPinned = prefs.followLatest && atBottom(scrollTarget);
        updateFollowText();
      }
      if (previous.activeTab !== prefs.activeTab) selectTab(prefs.activeTab, false);
    }
    persist();
    return readPrefs(scope);
  }
  function applyReading() {
    const scope = `:root[data-plugin-theme^="${THEME_PREFIX}"][${ROOT_ATTRIBUTE}="${instance}"]`;
    readingStyle.textContent = `${scope}{--cs-prose-size:${prefs.fontSize}px;--cs-chat-width:${prefs.chatWidth}px;--cs-prose-leading:${prefs.leading};--cs-prose-font:${FONTS[prefs.font]};--cs-font-reading:${FONTS[prefs.font]};--cs-font-ui:${UI_FONTS[prefs.uiFont]};--cs-font-code:${FONTS.code};}
${scope} .thread-content{max-width:var(--cs-chat-width);width:100%;margin-inline:auto;}
${scope} .thread-content :is(.message-bubble,.message-user-text,.prose-chat,.markdown,.markdown-body){font-size:var(--cs-prose-size);line-height:var(--cs-prose-leading);font-family:var(--cs-prose-font);}
${scope} .thread-content .message-row.user :is(.message-bubble,.message-user-text){font-family:var(--cs-font-ui);line-height:1.65;}
${scope} .thread-content :is(pre,code,kbd,samp){font-family:${FONTS.code};}
${scope}[${FOCUS_ATTRIBUTE}="true"] :is(.turn-process,.process-activity-group):not(:has(.permission-card,.asktool-card,.plan-approval-bar,[data-status="pending"],.composer-input)){opacity:.56;}
${scope}[${FOCUS_ATTRIBUTE}="true"] :is(.turn-process,.process-activity-group):is(:hover,:focus-within){opacity:1;}`;
    root.setAttribute(FOCUS_ATTRIBUTE, String(prefs.focusReading));
    const preview = $('#reading-preview');
    preview.style.fontFamily = FONTS[prefs.font];
    preview.style.fontSize = `${prefs.fontSize}px`;
    preview.style.lineHeight = String(prefs.leading);
    preview.style.maxWidth = `${Math.round(prefs.chatWidth / 11)}%`;
  }
  function syncControls() {
    for (const input of shadow.querySelectorAll('[role="tabpanel"] [data-pref]:not(#extras [data-pref])')) {
      const value = prefs[input.dataset.pref];
      if (input.type === 'checkbox') input.checked = value;
      else input.value = String(value);
      if (input.type === 'range') input.style.setProperty('--progress', `${100 * (input.valueAsNumber - Number(input.min)) / (Number(input.max) - Number(input.min))}%`);
    }
    $('#out-fontSize').textContent = `${prefs.fontSize} px`;
    $('#out-chatWidth').textContent = `${prefs.chatWidth} px`;
    $('#out-leading').textContent = `${prefs.leading.toFixed(2)} 倍`;
    panel.dataset.motion = prefs.motion;
    updateThemeCards();
  }
  function updateThemeCards() {
    syncGallery(shadow, root, canonicalPrefs.getSnapshot());
  }
  function selectTab(id, focus = false) {
    if (!$(`#tab-${id}`).matches('[aria-selected="true"]')) $('.panel-body').scrollTop = 0;
    for (const tab of $('.tabs').querySelectorAll('[role="tab"]')) {
      const selected = tab.dataset.tab === id;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      $(`#view-${tab.dataset.tab}`).hidden = !selected;
      if (selected && focus) tab.focus();
    }
  }
  function setPanel(open, returnFocus = false) {
    panelOpen = open;
    panel.hidden = !open;
    pet.setAttribute('aria-expanded', String(open));
    document.querySelector('.cs-dsh-mascot-hit')?.setAttribute('aria-expanded', String(open));
    applyPet();
    if (open) {
      previousFocus = shadow.activeElement || document.activeElement;
      updateThemeCards();
      $(`#tab-${prefs.activeTab}`).focus({ preventScroll: true });
    } else if (returnFocus) {
      const launcher=document.querySelector('.cs-dsh-mascot-hit');
      if(launcher)launcher.focus({preventScroll:true});
      else if(previousFocus?.isConnected&&previousFocus.getRootNode()!==shadow)previousFocus.focus({preventScroll:true});
    }
  }
  function clampPosition(x, y) {
    const rect = dock.getBoundingClientRect();
    const width = rect.width || 140;
    const height = rect.height || 112;
    const top = Math.min(64, Math.max(0, window.innerHeight - height - 8));
    return {
      x: Math.round(clamp(x, 8, Math.max(8, window.innerWidth - width - 8))),
      y: Math.round(clamp(y, top, Math.max(top, window.innerHeight - height - 8))),
    };
  }
  function placePet(x, y) {
    position = clampPosition(x, y);
    dock.style.left = `${position.x}px`;
    dock.style.top = `${position.y}px`;
  }
  function defaultPosition() { return { x: window.innerWidth - 166, y: window.innerHeight - 154 }; }
  function resetPosition() {
    const next = defaultPosition();
    placePet(next.x, next.y);
    savePrefs({ petPosition: null });
  }
  function applyPet() {
    dock.hidden = true;
    dock.dataset.scale = prefs.petScale;
    dock.dataset.motion = prefs.petMotion ? 'on' : 'off';
    $('#pet-label').hidden = !prefs.petLabels;
    const next = prefs.petPosition || defaultPosition();
    if (!drag) placePet(next.x, next.y);
  }
  function readContext() {
    const pane = visiblePane();
    if (!pane) return { key: '', pane: null, ready: false };
    const key = domSessionId() || activeSessionId;
    if (!key) return { key: '', pane: null, ready: false };
    const rows = [...document.querySelectorAll('.thread-item.active[data-sidebar-session-row],[data-session-row][aria-current="true"]')];
    if (rows.length && rows.some(row => (row.getAttribute('data-sidebar-session-row') || row.getAttribute('data-session-row')) !== key)) return { key: '', pane: null, ready: false };
    const switching = document.querySelector('.chat-surface.session-switching,[data-session-switching="true"]');
    const settling = pane.querySelector('[data-transcript-settling="true"],.transcript-settle-veil[aria-busy="true"]');
    return { key, pane, ready: !switching && !settling };
  }
  function visibleQuery(scope, selector) {
    return [...scope.querySelectorAll(selector)].find(node => node.getClientRects().length && !node.closest('[hidden],[inert],[aria-hidden="true"]')) || null;
  }
  function atBottom(node) { return !!node && node.scrollHeight - node.clientHeight - node.scrollTop <= 56; }
  function updateFollowText() {
    $('#follow-state').textContent = !prefs.followLatest ? '自动跟随已关闭' : !scrollTarget ? '等待打开可识别的对话' : followPinned ? '正在跟随最新回复' : '已暂停跟随 · 回到底部后自动恢复';
  }
  function findScrollTarget(pane) {
    if (!pane) return null;
    const known = visibleQuery(pane, '.thread-scroll[data-scroll-owner="transcript"],.thread-scroll');
    if (known) return known;
    let node = pane.querySelector('.thread-content')?.parentElement;
    while (node && node !== pane.parentElement) {
      const style = getComputedStyle(node);
      if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight) return node;
      node = node.parentElement;
    }
    return null;
  }
  function bindScroll(pane) {
    const next = findScrollTarget(pane);
    if (scrollTarget === next) return;
    scrollCleanup?.();
    scrollTarget = next;
    scrollCleanup = null;
    followPinned = prefs.followLatest && atBottom(next);
    priorScrollHeight = next?.scrollHeight || 0;
    lastScrollTop = next?.scrollTop || 0;
    if (next) {
      const scroll = () => {
        if (next.scrollTop < lastScrollTop - 2) followPinned = false;
        else if (atBottom(next)) followPinned = prefs.followLatest;
        lastScrollTop = next.scrollTop;
        updateFollowText();
      };
      const wheel = event => { if (event.deltaY < 0) { followPinned = false; updateFollowText(); } };
      const touch = () => { followPinned = false; updateFollowText(); };
      const key = event => {
        if (event.target.closest('input,textarea,[contenteditable="true"]')) return;
        if (['ArrowUp', 'PageUp', 'Home'].includes(event.key)) touch();
      };
      next.addEventListener('scroll', scroll, { passive: true });
      next.addEventListener('wheel', wheel, { passive: true });
      next.addEventListener('touchstart', touch, { passive: true });
      next.addEventListener('keydown', key);
      scrollCleanup = () => {
        next.removeEventListener('scroll', scroll);
        next.removeEventListener('wheel', wheel);
        next.removeEventListener('touchstart', touch);
        next.removeEventListener('keydown', key);
      };
    }
    updateFollowText();
  }
  function setState(state) {
    if (state === lastState) return;
    lastState = state;
    dock.dataset.state = state;
    pet.dataset.state = state; // Shared read-only state hook for optional features.
    $('#pet-label').textContent = STATE_COPY[state][0];
    $('#pet-state-text').textContent = `当前心情：${STATE_COPY[state][1]}${!contextKey ? ' · 未连接会话状态' : ''}`;
    pet.title = `${STATE_COPY[state][0]} · 单击打开工具，拖动调整位置`;
  }
  function scan() {
    if (stopped) return;
    const now = Date.now();
    const context = readContext();
    if (context.key !== contextKey || context.pane !== contextPane) {
      contextKey = context.key;
      contextPane = context.pane;
      switchedAt = now;
      busyEvidence = null;
      doneUntil = 0;
      typingUntil = 0;
      lastState = '';
      bindScroll(context.ready ? context.pane : null);
      setState('idle');
    }
    bindScroll(context.ready ? context.pane : null);
    if (!context.ready) {
      busyEvidence = null;
      doneUntil = 0;
      if (Date.now() < typingUntil && !document.hidden) { setState('typing'); return; }
      setState(document.hidden || now - activityAt > 120000 ? 'sleep' : 'idle');
      return;
    }
    if (document.hidden) { busyEvidence = null; doneUntil = 0; setState('sleep'); return; }
    if (scrollTarget) {
      const height = scrollTarget.scrollHeight;
      const selection = window.getSelection();
      if (prefs.followLatest && followPinned && height !== priorScrollHeight && (!selection || selection.isCollapsed)) {
        scrollTarget.scrollTop = height;
        lastScrollTop = scrollTarget.scrollTop;
      }
      priorScrollHeight = height;
    }
    const pane = context.pane;
    const turns = pane.querySelectorAll('.assistant-turn[data-minimap-id]');
    const latest = turns[turns.length - 1] || null;
    const anchor = latest?.getAttribute('data-minimap-id') || '';
    const approval = visibleQuery(pane, '.permission-card,.asktool-card,.plan-approval-bar[data-status="pending"]');
    const error = latest?.querySelector('.message-error,.run-activity-error-popover') || visibleQuery(pane, '.turn-outcome-card[data-outcome="failed"]');
    const busy = !!visibleQuery(pane, '.stop-btn,.assistant-turn.streaming,.turn-process.active,.transcript-runtime-status .activity-marker');
    if (approval) { busyEvidence = null; doneUntil = 0; setState('awaiting'); return; }
    if (busy) {
      doneUntil = 0;
      const rowActive = latest?.matches('.streaming') || !!latest?.querySelector('.turn-process.active');
      if (rowActive && anchor && !latest.querySelector(':scope > .message-col > .message-actions') && now - switchedAt > 700) {
        busyEvidence = { pane, key: contextKey, latest, anchor };
      } else if (busyEvidence?.latest !== latest) busyEvidence = null;
      setState('busy');
      return;
    }
    if (error) { busyEvidence = null; doneUntil = 0; setState('error'); return; }
    if (busyEvidence) {
      // Require the same physical row AND stable session identity. Merely losing
      // a stop button or replacing/hydrating a transcript never means success.
      if (busyEvidence.pane === pane && busyEvidence.key === contextKey && busyEvidence.latest === latest &&
          busyEvidence.anchor === anchor && latest?.querySelector(':scope > .message-col > .message-actions') && now - switchedAt > 700) {
        doneUntil = now + 6500;
        later(scheduleScan, 6600);
      }
      busyEvidence = null;
    }
    if (document.hidden || now - activityAt > 120000) setState('sleep');
    else if (now < typingUntil) setState('typing');
    else if (now < doneUntil) setState('done');
    else setState('idle');
  }
  function scheduleScan() {
    if (stopped || scanTimer !== null) return;
    scanTimer = later(() => { scanTimer = null; scan(); }, 160);
  }
  sessionEventCleanups.push(trackSession(pi, id => {
    if (stopped || id === activeSessionId) return;
    activeSessionId = id;
    busyEvidence = null; doneUntil = 0; switchedAt = Date.now(); scheduleScan();
  }));
  function jump(bottom) {
    const context = readContext();
    bindScroll(context.ready ? context.pane : null);
    if (!scrollTarget) { notify('请先打开一段对话；当前没有可识别的对话滚动区域。'); return; }
    followPinned = bottom && prefs.followLatest;
    scrollTarget.scrollTo({ top: bottom ? scrollTarget.scrollHeight : 0, behavior: 'instant' });
    lastScrollTop = scrollTarget.scrollTop;
    updateFollowText();
    if (bottom) notify('已移到当前加载记录的底部；更早或更新的历史记录由宿主加载。');
  }

  try {
    const crab = $('.crab');
    PIXELS.forEach((row, y) => [...row.padEnd(26).slice(0, 26)].forEach((cell, x) => {
      if (cell === ' ') return;
      const pixel = document.createElement('span');
      pixel.className = `pixel${cell === 'H' ? ' highlight' : cell === 'E' ? ' eye' : y > 10 ? ' shadow' : ''}`;
      pixel.style.gridColumn = String(x + 1);
      pixel.style.gridRow = String(y + 1);
      crab.append(pixel);
    }));
    if (typeof pi?.ui?.openLayer === 'function') layer = pi.ui.openLayer();
    (layer?.element || document.body || root).append(host);
    if (FONT_CSS) {
      const fonts = document.createElement('style');
      fonts.id = 'claude-studio-font-faces';
      fonts.textContent = FONT_CSS;
      (document.head || root).append(fonts);
      cleanups.push(() => fonts.remove());
    }
    (document.head || root).append(readingStyle);
    root.setAttribute(ROOT_ATTRIBUTE, instance);
    syncControls();
    applyReading();
    applyPet();
    selectTab(prefs.activeTab);
    updateFollowText();
    const currencyUI=mountCurrencySettings({container:$('#view-appearance'),store:canonicalPrefs,onChange:()=>mascotUI?.sync()});
    cleanups.push(()=>currencyUI.dispose());
    mascotUI=mountMascot({shadow,readPrefs:()=>({...readPrefs(),...currencyUI.readPrefs()}),readCostRate:()=>currencyUI.readExchangeRate(),onActivate:()=>setPanel(true)});
    cleanups.push(()=>mascotUI.dispose());
    caretUI=mountCaret({readPrefs});
    cleanups.push(()=>caretUI.dispose());
    revealUI=mountReveal({pi,readPrefs:()=>canonicalPrefs.getSnapshot()});
    cleanups.push(()=>revealUI.dispose());
    const revealSettings=mountRevealSettings({container:$('#reveal-settings'),store:canonicalPrefs});
    cleanups.push(()=>revealSettings.dispose());
    const caretSettings=mountCaretSettings({container:$('#caret-settings'),store:canonicalPrefs});
    cleanups.push(()=>caretSettings.dispose());
    const paletteUI=mountPaletteSettings({container:$('#view-appearance'),store:canonicalPrefs,notify});
    cleanups.push(()=>paletteUI.dispose());
    cleanups.push(canonicalPrefs.subscribe(snapshot=>{
      if(stopped)return;
      prefs=validateCore({...prefs,...Object.fromEntries(sharedKeys.map(key=>[key,snapshot[key]]))});
      syncControls();mascotUI.sync();caretUI.sync();revealUI.sync();
    }));

    listen(pet, 'pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: { ...position }, moved: false };
      try { pet.setPointerCapture(event.pointerId); } catch { drag = null; }
    });
    listen(pet, 'pointermove', event => {
      if (!drag || drag.id !== event.pointerId) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (Math.hypot(dx, dy) > 5) drag.moved = true;
      if (drag.moved) {
        event.preventDefault();
        dock.setAttribute('data-dragging', '');
        placePet(drag.start.x + dx, drag.start.y + dy);
      }
    });
    const finishDrag = event => {
      if (!drag || drag.id !== event.pointerId) return;
      const moved = drag.moved;
      const cancelled = event.type !== 'pointerup';
      const origin = drag.start;
      drag = null;
      dock.removeAttribute('data-dragging');
      try { pet.releasePointerCapture(event.pointerId); } catch {}
      if (moved) {
        suppressClickUntil = Date.now() + 350;
        if (cancelled) placePet(origin.x, origin.y);
        else savePrefs({ petPosition: { ...position } });
      }
    };
    listen(pet, 'pointerup', finishDrag);
    listen(pet, 'pointercancel', finishDrag);
    listen(pet, 'lostpointercapture', finishDrag);
    listen(pet, 'click', () => { if (Date.now() >= suppressClickUntil) setPanel(!panelOpen); });
    listen(pet, 'keydown', event => {
      if (event.key === 'Home') { event.preventDefault(); resetPosition(); notify('小蟹回到默认位置了。'); return; }
      const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (!Object.hasOwn(moves, event.key)) return;
      event.preventDefault();
      const [dx, dy] = moves[event.key], step = event.shiftKey ? 24 : 8;
      placePet(position.x + dx * step, position.y + dy * step);
      savePrefs({ petPosition: { ...position } });
    });
    listen($('#close-panel'), 'click', () => setPanel(false, true));
    listen(shadow, 'keydown', event => {
      if (event.key === 'Escape' && panelOpen) { event.preventDefault(); event.stopPropagation(); setPanel(false, true); }
    });
    listen($('.tabs'), 'click', event => {
      const tab = event.target.closest('[data-tab]');
      if (tab) { savePrefs({ activeTab: tab.dataset.tab }); selectTab(tab.dataset.tab, true); }
    });
    listen($('.tabs'), 'keydown', event => {
      const tab = event.target.closest('[data-tab]');
      if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const tabs = [...$('.tabs').querySelectorAll('[role="tab"]')];
      const index = tabs.indexOf(tab);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      savePrefs({ activeTab: tabs[next].dataset.tab });
      tabs[next].focus();
    });
    const updatePreference = event => {
      const input = event.target.closest('[data-pref]');
      if (!input) return;
      if (input.closest('#extras')) return;
      if ((event.type === 'input') !== (input.type === 'range')) return;
      const value = input.type === 'checkbox' ? input.checked : input.type === 'range' ? Number(input.value) : input.value;
      savePrefs({ [input.dataset.pref]: value });
    };
    listen(shadow, 'input', updatePreference);
    listen(shadow, 'change', updatePreference);
    async function applyTheme(themeId, resetPalette = false) {
      const cards = [...shadow.querySelectorAll('.mode-picker button,#claude-default')];
      if (stopped || cards[0].disabled || !THEMES.includes(themeId)) return;
      const focused = shadow.activeElement;
      cards.forEach(card => { card.disabled=true; });
      try {
        const result=await pi.dispatch('plugin.call',{method:'studio.setTheme',args:{themeId}});
        if(result?.ok!==true)throw new Error('Theme change not acknowledged');
        if (!stopped) {
          if (resetPalette) canonicalPrefs.set({paletteColorsOverride:'claude'});
          savePrefs({theme:themeId});
          updateThemeCards();
        }
      } catch { notify('主题暂未应用，请在「设置 → 外观」选择，或重新加载插件。','error'); }
      finally {
        if (!stopped) {
          cards.forEach(card => { card.disabled=false; });
          if (panelOpen && cards.includes(focused) && !shadow.activeElement && document.activeElement===document.body) focused.focus({preventScroll:true});
        }
      }
    }
    listen($('.mode-picker'), 'click', event => {
      const button = event.target.closest('[data-mode]');
      if (button) void applyTheme(`claude-${button.dataset.mode}`);
    });
    listen($('#claude-default'), 'click', () => void applyTheme(matchMedia('(prefers-color-scheme: dark)').matches?'claude-dark':'claude-light',true));
    listen($('#reset-position'), 'click', () => { resetPosition(); notify('桌宠位置已复位。'); });
    listen($('#greet-pet'), 'click', () => { activityAt = Date.now(); typingUntil = activityAt + 2400; scheduleScan(); later(scheduleScan, 2500); notify('小蟹向你挥挥钳子。今天也慢慢来。'); });
    listen($('#reset-reading'), 'click', () => {
      savePrefs({ fontSize: DEFAULTS.fontSize, chatWidth: DEFAULTS.chatWidth, leading: DEFAULTS.leading, font: DEFAULTS.font, focusReading: false, followLatest: false });
      notify('阅读设置已恢复默认。');
    });
    listen($('#jump-top'), 'click', () => jump(false));
    listen($('#jump-bottom'), 'click', () => jump(true));
    listen($('#about-storage'), 'click', () => notify('Claude Studio · 点击小蟹打开工作台，按 Esc 收起。偏好与导入动画仅保存在本机。'));
    listen(window, 'resize', () => {
      if (drag) {
        const pointerId = drag.id;
        drag = null;
        dock.removeAttribute('data-dragging');
        try { pet.releasePointerCapture(pointerId); } catch {}
        prefs = validateCore({ ...prefs, petPosition: { ...position } });
        suppressClickUntil = Date.now() + 350;
      }
      const next = prefs.petPosition || defaultPosition();
      placePet(next.x, next.y);
      if (prefs.petPosition) savePrefs({ petPosition: { ...position } });
      scheduleScan();
    });
    listen(document, 'input', event => {
      if (event.target instanceof Element && event.target.closest('.composer-input')) {
        activityAt = Date.now();
        typingUntil = activityAt + 3200;
        scheduleScan();
        later(scheduleScan, 3300);
      }
    }, { passive: true });
    const activity = () => { const wasSleeping = lastState === 'sleep'; activityAt = Date.now(); if (wasSleeping) scheduleScan(); };
    listen(document, 'pointerdown', activity, { passive: true });
    listen(document, 'keydown', activity, { passive: true });
    listen(document, 'visibilitychange', () => {
      // Background transitions discard completion evidence: never celebrate an
      // unseen result or a session replacement when the window becomes visible.
      busyEvidence = null;
      doneUntil = 0;
      activityAt = Date.now();
      scheduleScan();
    });
    listen(window, 'focus', () => { activityAt = Date.now(); scheduleScan(); });
    const observer = new MutationObserver(records => {
      // Invalidate immediately, before the debounced scan. A quick away/back
      // session switch must not reuse a prior row's completion evidence.
      if (records.some(record => record.type === 'attributes' && (
        ['data-visible', 'data-session-pane', 'data-sidebar-session-row', 'data-transcript-settling'].includes(record.attributeName) ||
        record.target.matches?.('.thread-item[data-sidebar-session-row],.chat-surface,.transcript-settle-veil')
      ))) {
        busyEvidence = null;
        doneUntil = 0;
        switchedAt = Date.now();
      }
      scheduleScan();
    });
    observer.observe(document.body || root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'data-visible', 'data-session-pane', 'data-sidebar-session-row', 'aria-busy', 'data-status', 'data-outcome', 'data-transcript-settling'] });
    cleanups.push(() => observer.disconnect());
    const themeObserver = new MutationObserver(updateThemeCards);
    themeObserver.observe(root, { attributes: true, attributeFilter: ['data-plugin-theme','data-theme'] });
    cleanups.push(() => themeObserver.disconnect());
    listen(matchMedia('(forced-colors: active)'), 'change', updateThemeCards);
    const heartbeat = setInterval(scheduleScan, 12000);
    cleanups.push(() => clearInterval(heartbeat));
    scan();
    try {
      featureCleanup = mountFeatures({ pi, shadow, container: $('#extras'), notify, readPrefs, savePrefs });
      if (typeof featureCleanup !== 'function') featureCleanup = null;
    } catch (error) {
      console.warn('[Claude Studio] optional features could not mount', error);
      $('#extras').textContent = '更多功能暂时无法加载。外观、桌宠与阅读设置仍可使用；请重新加载插件后重试。';
    }
  } catch (error) {
    onUnload();
    throw error;
  }
}

export function onUnload() {
  const cleanup = dispose;
  dispose = null;
  cleanup?.();
}
