// Isolated Edge fixture: no PI host, shared profile, screenshots or report files.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const entry = process.env.PLAYWRIGHT_MODULE || path.join(root, 'Temp/tests/studio-ui/node_modules/playwright-core/index.mjs');
const {chromium} = await import(pathToFileURL(entry).href);
const source = await fs.readFile(path.join(root, 'scripts/browser-test.mjs'), 'utf8');
const match = source.match(/const fixture=([\s\S]*?);\r?\nconst server=/);
assert.ok(match, 'browser-test fixture not found');
const html = vm.runInNewContext(match[1]);
const dispatch = 'window.calls.push([action,payload]);';
assert.ok(html.includes(dispatch), 'fixture dispatch not found');
const fixture = html.replace(dispatch, dispatch + `
  if (action === 'plugin.call' && payload?.method === 'studio.setTheme') {
    if (window.rejectTheme) return {ok:false};
    const id = payload.args.themeId, root = document.documentElement;
    root.dataset.theme = id.split('-').at(-1);
    root.dataset.pluginTheme = 'plugin:local.claude-studio:' + id;
    const link = document.querySelector('#theme-css');
    if (new URL(link.href).pathname !== '/themes/' + id + '.css') await new Promise((resolve, reject) => {
      link.onload = resolve;
      link.onerror = reject;
      link.href = '/themes/' + id + '.css';
    });
    return {ok:true};
  }
`);
const server = http.createServer(async (req, res) => {
  try {
    if (req.url === '/') return res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'}).end(fixture);
    const name = new URL(req.url, 'http://localhost').pathname;
    if (!/^\/(renderer\/[\w/-]+\.mjs|themes\/[\w-]+\.css)$/.test(name)) throw Error('Not a fixture asset');
    res.setHeader('Content-Type', name.endsWith('.css') ? 'text/css' : 'text/javascript');
    res.end(await fs.readFile(path.join(root, name)));
  } catch { res.writeHead(404).end(); }
});

function luminance(rgb) {
  const [r,g,b] = rgb.map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126*r + 0.7152*g + 0.0722*b;
}
const modes = ['dark','light'];
const pairs = [['muted','raised'], ['accent-label','canvas'], ['emphasis','canvas'], ['emphasis','raised'], ['jelly-ink','jelly']];
const errors = [], contrasts = [];
const browser = await chromium.launch({headless:true, executablePath:process.env.BROWSER_EXE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'});
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const page = await browser.newPage({viewport:{width:1280,height:900}, reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => window.ready);
  await page.locator('.cs-dsh-mascot-hit').click();
  await page.locator('#tab-appearance').click();
  const picker = page.locator('.mode-picker [data-mode]');
  const status = page.locator('#theme-current');
  assert.equal(await page.locator('.theme-card,#theme-grid').count(), 0, 'retired theme cards removed');
  const pick = async button => {
    await button.click();
    await page.locator('.mode-picker button:enabled').first().waitFor();
  };
  const switchMode = mode => pick(page.locator(`.mode-picker [data-mode="${mode}"]`));
  async function checkSelection(mode) {
    const actual = await picker.evaluateAll(nodes => nodes.map(n =>
      `${n.dataset.mode}:${n.getAttribute('aria-pressed')}`).sort());
    assert.deepEqual(actual, modes.map(id => `${id}:${id === mode}`).sort(), `${mode} aria-pressed`);
    const theme = `claude-${mode}`;
    const host = await page.evaluate(() => {
      const {theme,pluginTheme} = document.documentElement.dataset;
      return [theme,pluginTheme,new URL(document.querySelector('#theme-css').sheet.href).pathname];
    });
    assert.deepEqual(host, [mode,`plugin:local.claude-studio:${theme}`,`/themes/${theme}.css`]);
    assert.match(await status.textContent(), /全局果冻已启用/, `${mode}: CSS loaded`);
  }

  // Resolve CSS variables in Edge, then sample sRGB pixels (including OKLCH and color-mix).
  const colors = () => page.evaluate(names => {
    const css = getComputedStyle(document.documentElement);
    const ctx = document.createElement('canvas').getContext('2d', {willReadFrequently:true});
    const rgb = value => {
      if (!CSS.supports('color', value)) return null;
      ctx.clearRect(0,0,1,1);
      ctx.fillStyle = value;
      ctx.fillRect(0,0,1,1);
      const [r,g,b,a] = ctx.getImageData(0,0,1,1).data;
      return a === 255 ? [r,g,b] : null;
    };
    return Object.fromEntries(names.map(key => [key,rgb(css.getPropertyValue('--cs-' + key).trim())]));
  }, [...pairs.flat(), 'action']);

  let original;
  for (const mode of modes) {
    await switchMode(mode);
    await checkSelection(mode);
    const id = `claude-${mode}`;
    const palette = await colors();
    assert.ok(palette.canvas, `${id}: invalid --cs-canvas`);
    if (mode === 'light') original = palette;
    for (const [fg,bg] of pairs) {
      const label = `${id}: --cs-${fg} / --cs-${bg}`;
      if (!palette[fg] || !palette[bg]) { errors.push(`${label} missing or invalid`); continue; }
      const a = luminance(palette[fg]), b = luminance(palette[bg]);
      const ratio = (Math.max(a,b)+0.05) / (Math.min(a,b)+0.05);
      contrasts.push(ratio);
      if (ratio < 4.5) errors.push(`${label} ${ratio.toFixed(3)} < 4.5`);
    }
  }
  await page.evaluate(()=>{document.documentElement.dataset.pluginTheme='plugin:other:dark';});
  await status.filter({hasText:'选择浅色或深色'}).waitFor();
  await page.evaluate(()=>{
    document.getElementById('theme-css').disabled=true;
    document.documentElement.dataset.theme='dark';
    document.documentElement.dataset.pluginTheme='plugin:local.claude-studio:claude-dark';
  });
  await status.filter({hasText:'样式未加载'}).waitFor();
  await page.evaluate(()=>{document.getElementById('theme-css').disabled=false;});
  await switchMode('dark');
  await checkSelection('dark');
  await page.emulateMedia({forcedColors:'active'});
  await status.filter({hasText:'系统强制颜色已开启'}).waitFor();
  await page.emulateMedia({forcedColors:'none'});
  await status.filter({hasText:'全局果冻已启用'}).waitFor();

  const settings = page.locator('.cs-original-palette-settings');
  const sourcePicker = settings.locator('[aria-label="颜色令牌来源"]');
  const custom = '画廊测试';
  await settings.getByRole('button',{name:'新建方案',exact:true}).click();
  for (const [key,value] of Object.entries({'配色方案名称':custom, accent:'#468ace', 'background.dark':'#102034', 'background.light':'#e0f0ff'})) {
    await settings.locator(`[aria-label="${key}"]`).fill(value);
  }
  await settings.getByRole('button',{name:'保存配色',exact:true}).click();
  async function checkCustom(mode) {
    await checkSelection(mode);
    assert.ok((await status.textContent()).includes(custom), `${mode}: custom name retained`);
    const {canvas,action} = await colors();
    assert.deepEqual(canvas, mode === 'dark' ? [16,32,52] : [224,240,255], `${mode}: custom canvas`);
    assert.deepEqual(action, [70,138,206], `${mode}: custom accent`);
  }
  for (const mode of modes) { await switchMode(mode); await checkCustom(mode); }
  await sourcePicker.selectOption('host');
  await checkSelection('light');
  const native = await colors();
  assert.deepEqual(native.canvas, original.canvas, 'host restores PI paper');
  assert.deepEqual(native.action, original.action, 'host restores PI accent');
  await sourcePicker.selectOption('claude');
  await checkCustom('light');

  await page.evaluate(() => { window.rejectTheme = true; });
  await switchMode('dark');
  await page.locator('#notice[data-kind=error]').waitFor();
  assert.equal(await page.evaluate(() => window.calls.findLast(([,p]) => p?.method === 'studio.setTheme')[1].args.themeId), 'claude-dark');
  await checkCustom('light');
  await page.evaluate(() => { window.rejectTheme = false; });
  await pick(page.locator('#claude-default'));
  const resetMode = await page.evaluate(() => document.documentElement.dataset.theme);
  await checkSelection(resetMode);
  assert.equal(await settings.locator('[aria-label="配色方案"]').inputValue(), 'claude', 'restore selects Claude');
  assert.equal(await settings.locator('[aria-label="配色方案"] option').count(), 2, 'restore keeps personal scheme');

  await page.evaluate(async () => {
    const {createPrefsStore} = await import('/renderer/prefs-store.mjs');
    const store = createPrefsStore();
    store.replace({brand:'deepseek',paletteColorsOverride:'mine',paletteSchemes:[{id:'mine',name:'旧个人配色',base:'forest',accent:'#468ace',background:{light:'#e0f0ff',dark:'#102034'}}]});
    store.destroy();
  });
  for (const mode of modes) {
    await switchMode(mode);
    assert.ok((await status.textContent()).includes('旧个人配色'), `${mode}: migrated personal name retained`);
    const {canvas,action} = await colors();
    assert.deepEqual(canvas, mode === 'dark' ? [16,32,52] : [224,240,255], `${mode}: migrated canvas`);
    assert.deepEqual(action, [70,138,206], `${mode}: migrated accent`);
  }
  assert.equal(errors.length, 0, errors.join('\n'));
  console.log(`Gallery OK: 2 Claude themes, ${contrasts.length} contrast pairs (min ${Math.min(...contrasts).toFixed(2)}), custom modes, migration, PI colors and rejected switch.`);
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
