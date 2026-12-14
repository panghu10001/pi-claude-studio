import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { estimateVisibleTokens } from '../renderer/features.mjs';
import vm from 'node:vm';
import { validateWorkspace } from '../renderer/workspace.mjs';
import { THEMES } from '../renderer/theme-gallery.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const manifest = JSON.parse(read('manifest.json'));

assert.equal(manifest.id, 'local.claude-studio');
assert.equal(manifest.version, JSON.parse(read('package.json')).version);
for (const locale of ['zh-CN','en']) {
  for (const field of ['name','description','safetyNotes']) {
    const text = manifest.i18n?.[locale]?.[field];
    assert.ok(typeof text === 'string' && text.trim(), `Missing ${locale}.${field}`);
    assert.doesNotMatch(text, /[\x00-\x1f\x7f\u200b-\u200f\ufeff]|\\[nrt"]|<\/?[A-Za-z][^>]*>|&(?:\w+|#\d+);/);
    if (locale === 'zh-CN') assert.equal(text, manifest[field]);
  }
}
assert.equal(manifest.renderer, 'renderer/studio.mjs');
assert.deepEqual(manifest.rendererActions, ['plugin.call']);
assert.deepEqual(manifest.rendererCallMethods, ['studio.setTheme', 'studio.getActiveSession', 'studio.getSessionUsage']);
assert.ok(manifest.permissions.includes('session.read'));
assert.ok(manifest.permissions.includes('usage.read'));
const ids = ['claude-light', 'claude-dark'];
assert.deepEqual(manifest.contributes.themes.map(theme=>theme.id),ids);
assert.deepEqual(THEMES,ids);
assert.deepEqual(fs.readdirSync(path.join(root,'themes')).filter(name=>name.endsWith('.css')).sort(),ids.map(id=>`${id}.css`).sort());
assert.equal(estimateVisibleTokens('你好'), 2);
assert.equal(estimateVisibleTokens('abcd'), 1);
assert.equal(estimateVisibleTokens('汉字 abcdefg'), 4);

for (const file of ['main.js', 'scripts/build.mjs', ...fs.readdirSync(path.join(root,'renderer')).filter(name=>name.endsWith('.mjs')).map(name=>'renderer/'+name)]) {
  const result = spawnSync(process.execPath, ['--check', path.join(root, file)], { encoding: 'utf8' });
  assert.equal(result.status, 0, `${file} failed syntax check:\n${result.stderr}`);
}
assert.ok(fs.statSync(path.join(root, 'assets/fonts/InterVariable.woff2')).size > 100000);
assert.match(read('scripts/build.mjs'), /InterVariable\.woff2/);

const components = read('src/components.css');
assert.match(components, /--cs-font-ui/);
assert.match(components, /\.sidebar-surface/);
assert.match(components, /\.work-panel/);
assert.match(components, /\.composer-shell/);
assert.match(components, /\.context-menu/);
assert.match(components, /\.prose-chat/);
assert.match(components, /\.code-block/);

const studio = read('renderer/studio.mjs');
assert.match(studio, /pref-uiFont/);
assert.match(studio, /Claude Studio Sans/);
assert.match(studio, /JetBrains Mono/);

const features = read('renderer/features.mjs');
assert.match(features, /bookmarks/);
assert.match(features, /当前已加载消息/);
assert.match(features, /当前界面已加载/);
const contextCard = read('renderer/context-card.mjs');
assert.match(contextCard, /context-inspector-trigger/);
assert.match(contextCard, /pointerover/);
assert.match(contextCard, /focusin/);
assert.match(features, /contextUI\.dispose\(\)/);

for (const theme of manifest.contributes.themes) {
  const css = read(theme.path);
  assert.match(css, new RegExp(`data-plugin-theme=\\"plugin:local\\.claude-studio:${theme.id}\\"`));
  assert.match(css, /Claude Studio Sans/);
  assert.ok(Buffer.byteLength(css) < 256 * 1024, `${theme.id} exceeds host CSS limit`);
}
assert.equal(validateWorkspace({image:'javascript:alert(1)',fold:'yes'}).image,'');
assert.equal(validateWorkspace({fold:'yes'}).fold,false);
const applied = [], prefix = 'plugin:local.claude-studio:';
let appearance = {theme:'plugin:another.theme:forest-dark',base:'dark'};
let settings = {claudeStudioInitialized:true};
const context={module:{exports:{}},console,pi:{plugin:{getSettings:async()=>settings,setSettings:async next=>{settings=next;}},session:{getActive:async()=>({sessionId:'s1',messages:['must not return']})},app:{getAppearance:async()=>appearance,setTheme:async id=>applied.push(id)}}};
vm.runInNewContext(read('main.js'),context);
await context.module.exports.onLoad();
const plugin = context.module.exports;
assert.deepEqual([...plugin.localThemeIds],ids);
assert.deepEqual(applied,[], 'leave a different plugin active');
for (const id of ids) {
  appearance={theme:prefix+id};
  await plugin.onLoad();
  assert.deepEqual(applied,[]);
  await plugin.onRendererCall('studio.setTheme',{themeId:id});
  assert.equal(applied.pop(),prefix+id);
}
for (const preset of ['deepseek','parchment','forest','dusk','rose']) for (const base of ['light','dark']) {
  const themeId = `${preset}-${base}`;
  appearance={theme:prefix+themeId, base};
  await plugin.onLoad();
  assert.equal(applied.pop(),prefix+'claude-'+base);
  await assert.rejects(()=>plugin.onRendererCall('studio.setTheme',{themeId}), /Unknown Claude Studio theme/);
  assert.deepEqual(applied,[]);
}
settings={}; appearance={base:'dark'};
await plugin.onLoad();
assert.equal(applied.pop(),prefix+'claude-dark');
assert.equal(settings.claudeStudioInitialized,true);
assert.equal(JSON.stringify(await context.module.exports.onRendererCall('studio.getActiveSession',{})),JSON.stringify({sessionId:'s1'}));
await assert.rejects(()=>context.module.exports.onRendererCall('unsupported',{}));
await assert.rejects(()=>context.module.exports.onRendererCall('studio.setTheme',{themeId:'foreign-theme'}));
await context.module.exports.onUnload();
await assert.rejects(()=>context.module.exports.onRendererCall('studio.getActiveSession',{}));

console.log(`Smoke checks passed: ${manifest.contributes.themes.length} themes, Inter font, global font selection, native context card and lifecycle.`);
