import { effectivePalette } from './palette-pi.mjs';
import { normalizePalettePrefs } from './palette.mjs';

const paths = {
  general:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h6m4 0h8M7 4v4m10 2v4m-8 2v4',
  appearance:'M20 3C14 3 8 10 8 14l3 3c4 0 11-7 10-14ZM8 14c-6 0-3 5-6 7 6 1 9-1 9-4M13 8l3 3',
  conversation:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14',
  motion:'M12 3a9 9 0 1 1-8.5 12M4 10h.2M7 5h.2M10 8l6 4-6 4Z',
  light:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  dark:'M20.5 14.5A9 9 0 0 1 9.5 3.4a9 9 0 1 0 11 11.1Z',
  close:'M6 6l12 12M6 18 18 6', check:'M5 12.5 10 17 19 7',
  restore:'M3 4v6h6M3.5 10A9 9 0 1 1 5 18',
  local:'M3 4h18v13H3ZM8 21h8m-4-4v4M8 10l3 3 5-5',
  about:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5m0-9v.4',
  font:'M3 19 9 5l6 14M5 15h8M20 19v-7m0 1a3.5 3.5 0 1 0 0 5',
  companion:'M4 11h16v8H4ZM3 12 1 9m2 3 3-4m15 4 2-3m-2 3-3-4M8 14v2m8-2v2M6 19v2m12-2v2M10 5h4',
};
export const icon = key => `<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
const modes = { light:'浅色', dark:'深色' };
export const THEMES = Object.keys(modes).map(mode => `claude-${mode}`);

export function galleryMarkup() {
  return `<div class="gallery-head"><h2>Claude Jelly</h2><div class="mode-picker" role="group" aria-label="明暗模式">
    ${Object.entries(modes).map(([id,label])=>`<button type="button" data-mode="${id}">${icon(id)}${label}</button>`).join('')}
  </div></div>
  <div class="gallery-foot"><span id="theme-current" role="status"></span><button type="button" id="claude-default" title="切换到 Claude 经典，明暗跟随系统">${icon('restore')}恢复默认</button></div>`;
}

// Read active state from the host, not from the last successful button press.
export function syncGallery(shadow, root, prefs) {
  const mode = root.dataset.theme === 'dark' ? 'dark' : 'light';
  const active = root.dataset.pluginTheme === `plugin:local.claude-studio:claude-${mode}`;
  const loaded = active && getComputedStyle(root).getPropertyValue('--cs-jelly-mode').trim() === mode;
  for (const button of shadow.querySelectorAll('.mode-picker button')) {
    button.setAttribute('aria-pressed',String(active && mode === button.dataset.mode));
  }
  const {scheme} = normalizePalettePrefs(effectivePalette(prefs));
  const text = loaded ? (matchMedia('(forced-colors: active)').matches ? '系统强制颜色已开启' : `全局果冻已启用 · ${scheme?.name || modes[mode]}`)
    : active ? '样式未加载，请在设置 → 外观重选 Claude Jelly' : '选择浅色或深色启用全局果冻';
  const status = shadow.getElementById('theme-current');
  if (status.textContent !== text) status.textContent = text;
}
