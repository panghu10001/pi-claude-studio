import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import {PREFS, PREF_DEFAULTS, clampPrefs, migrationWriteBack, rewindStorageLimitBytes} from '../renderer/prefs-schema.mjs';
import {createPrefsStore, PREFS_STORAGE_KEY} from '../renderer/prefs-store.mjs';
import {parseBrandingPreset} from '../renderer/prefs-contracts/branding-presets.mjs';
import {normalizeContextRamp} from '../renderer/prefs-contracts/context-ramp.mjs';

const expectedKeys = `brand brandName brandInk brandingPreset brandingPresets brandingPresetOverrides brandingPresetDeleted brandingPresetOverride sidebarBrand brandAccent paletteColors paletteSchemes paletteSchemeOverrides paletteSchemeDeleted paletteColorsOverride customAccent customCanvasLight customCanvasDark customCode inlineCodeColor motion statusMotion statusDetail collapseFooter autoPopover composerScope questionCard modelPicker effortSlider modelDescriptions effortAccent peakrate quickProviders username pageZoom interfaceFontSize sodium banLocale homeLayout homeSessionScope homeRipple palette backgroundOpacity typeface fontProse fontUi fontCode composerBottomGap mascot mascotScope permissionsControl statsPosition contextDisplay contextRampMode contextRamp contextNumbers statsFooterAlign statsFooterCounts statsFooterSpeed statsFooterTtft statsFooterCache statsFooterCost statsFooterTotal statsFooterTokenFormat billingCurrency billingTable workspaceView sidebarSearch searchStyle sidebarPeek sidebarLayout ongoingIndicator ongoingIndicatorSide messageActions rewindCheckpoints rewindStorageLimit rewindStorageDir viewTabs hideToolbarOutsideConversation headerBand sessionPanel chatAnimations chatWait chatSend chatReveal reasoningDisplay answerAnchor turnNavPosition caretMotion messageEnter processRows soundCues systemNotifications`.split(' ');
const defaults = () => clampPrefs({});
const scheme = (id, accent = '#123456') => ({id, base: 'claude', accent});
const quietly = fn => {
  const saved = console.error, messages = [];
  console.error = message => messages.push(message);
  try { return {value: fn(), messages}; } finally { console.error = saved; }
};

test('all 93 keys and shipped defaults, no unknown fields', () => {
  assert.equal(expectedKeys.length, 93);
  assert.deepEqual(Object.keys(PREFS), expectedKeys);
  for (const input of [null, undefined, false, 42, 'bad', [], {unknown: true}]) {
    assert.deepEqual(clampPrefs(input), PREF_DEFAULTS);
  }
  assert.equal(PREF_DEFAULTS.homeLayout, 'studio');
  assert.equal(PREF_DEFAULTS.systemNotifications, false);
  assert.equal(PREF_DEFAULTS.soundCues, 'off');
  const a = defaults(), b = defaults(); a.quickProviders.push('x');
  assert.deepEqual(b.quickProviders, []);
  assert.deepEqual(PREF_DEFAULTS.quickProviders, []);
});

test('every boolean and choice validates against its declared vocabulary', () => {
  for (const [key, spec] of Object.entries(PREFS)) {
    if (spec.type === 'boolean') {
      for (const value of [true, false]) assert.equal(clampPrefs({[key]: value})[key], value);
      for (const value of [0, 1, 'true', null, {}]) assert.equal(clampPrefs({[key]: value})[key], spec.default);
    }
    if (spec.type === 'choice') {
      for (const value of spec.values) {
        // inlineCodeColor is intentionally consumed by palette migration.
        assert.equal(clampPrefs({[key]: value})[key], key === 'inlineCodeColor' ? 'palette' : value);
      }
      assert.equal(clampPrefs({[key]: 'toString'})[key], spec.default);
    }
  }
});

test('text boundaries and upstream numeric-text semantics remain exact', () => {
  const p = clampPrefs({brandName: ' x'.repeat(60), username: '  Alice  ', rewindStorageDir: 'x'.repeat(600), pageZoom: '999999999', backgroundOpacity: '-20', interfaceFontSize: 'oops'});
  assert.equal(p.brandName.length, 39); // second trim removes the space at cut boundary
  assert.equal(p.username, 'Alice'); assert.equal(p.rewindStorageDir.length, 512);
  // Upstream clampPrefs applies text lengths, not numeric range clamping.
  assert.equal(p.pageZoom, '99999999'); assert.equal(p.backgroundOpacity, '-20'); assert.equal(p.interfaceFontSize, 'oops');
});

test('list caps, deduplication, official provider exclusion and font injection rejection', () => {
  const p = clampPrefs({quickProviders: ['deepseek-official', '', 1, 'a', 'a', 'x'.repeat(129), ...Array.from({length: 80}, (_, i) => 'p' + i)], fontUi: [' "Arial" ', 'arial', 'SYSTEM-UI', 'bad; color:red', 'url(x)', '中文 字体']});
  assert.equal(p.quickProviders.length, 64); assert.equal(p.quickProviders[0], 'a');
  assert.deepEqual(p.fontUi, ['Arial', 'system-ui', '中文 字体']);
  assert.equal(clampPrefs({fontCode: Array.from({length: 20}, (_, i) => 'Font ' + i)}).fontCode.length, 12);
});

test('all declared legacy mappings write back and become stable', () => {
  for (const [key, spec] of Object.entries(PREFS)) for (const raw of Object.keys(spec.legacy ?? {})) {
    const input = {[key]: raw};
    const patch = migrationWriteBack(input);
    assert.ok(patch && Object.hasOwn(patch, key), key + ':' + raw);
    assert.equal(patch[key], spec.legacy[raw]);
    assert.equal(migrationWriteBack({...input, ...patch}), null);
  }
  assert.equal(clampPrefs({autoPopover: false}).autoPopover, 'off');
  assert.equal(migrationWriteBack({brand: 'toString'}), null);
  assert.equal(migrationWriteBack(null), null);
});

test('legacy accent, custom palette and classic code migrate together without overwriting chosen records', () => {
  const input = {brand: 'off', brandAccent: '#AABBCC', customCanvasDark: '#112233', customCode: '#445566', inlineCodeColor: 'classic'};
  const p = clampPrefs(input), records = p.paletteSchemes.map(JSON.parse);
  assert.deepEqual(records.find(r => r.id === 'custom'), {id: 'custom', base: 'claude', accent: '#aabbcc', background: {dark: '#112233'}, code: {light: '#445566', dark: '#445566'}});
  assert.deepEqual(records.find(r => r.id === 'claude').code, {light: '#943333', dark: '#e8a08a'});
  assert.equal(p.paletteColors, 'custom'); assert.equal(p.brandAccent, ''); assert.equal(p.customCode, '');
  const carried = {...input, ...migrationWriteBack(input)};
  assert.equal(migrationWriteBack(carried), null); assert.deepEqual(clampPrefs(carried), p);
  const chosen = clampPrefs({customAccent: '#ffffff', paletteSchemes: [scheme('custom')]});
  assert.equal(JSON.parse(chosen.paletteSchemes[0]).accent, '#123456');
});

test('retired styles revert to Claude and personal color records keep their edits', () => {
  for (const base of ['deepseek','parchment','forest','dusk','rose']) {
    const old = {brand:'deepseek',paletteColors:base,paletteColorsOverride:base,paletteSchemes:[{id:base,accent:'#445566'},{id:'mine',base,accent:'#123456'}],paletteSchemeOverrides:[{id:base}],paletteSchemeDeleted:[base]};
    const {value:p,messages} = quietly(()=>clampPrefs(old));
    assert.deepEqual(messages,[]);
    assert.equal(p.brand,'claude'); assert.equal(p.paletteColors,'brand'); assert.equal(p.paletteColorsOverride,'brand');
    assert.deepEqual(p.paletteSchemeOverrides,[]); assert.deepEqual(p.paletteSchemeDeleted,[]);
    assert.deepEqual(p.paletteSchemes.map(JSON.parse),[{id:'mine',base:'claude',accent:'#123456'}]);
    assert.deepEqual(clampPrefs(p),p);
  }
});

test('structured records, bad-entry isolation, duplicate ids, overlay precedence and deletion', () => {
  const circular = {}; circular.self = circular;
  const {value: p, messages} = quietly(() => clampPrefs({paletteSchemes: [scheme('a'), scheme('b'), scheme('a', '#ffffff'), '{broken', circular], paletteSchemeOverrides: [scheme('a', '#ABCDEF')], paletteSchemeDeleted: ['b'], paletteColorsOverride: 'a', brandingPresets: [{id: 'logo', mark: '@managed/mark-light'}], brandingPreset: 'logo'}));
  assert.deepEqual(p.paletteSchemes.map(JSON.parse), [{id: 'a', base: 'claude', accent: '#abcdef'}]);
  assert.equal(p.paletteColors, 'a'); assert.equal(p.brandingPreset, 'logo'); assert.ok(messages.length >= 2);
  assert.deepEqual(clampPrefs(p), p);
  const bad = quietly(() => clampPrefs({paletteColors: 'missing', brandingPreset: 'missing'}));
  assert.equal(bad.value.paletteColors, 'brand'); assert.equal(bad.value.brandingPreset, ''); assert.equal(bad.messages.length, 2);
  assert.equal(clampPrefs({brandingPreset: 'vendor-openai'}).brandingPreset, 'vendor-openai');
});

test('branding paths reject traversal and arbitrary URLs', () => {
  for (const mark of ['../x', 'branding/../x', 'branding/evil\\x', 'https://example.org/a.svg', '@managed/unknown']) {
    assert.throws(() => parseBrandingPreset(JSON.stringify({id: 'a', mark})));
  }
  assert.equal(parseBrandingPreset('{"id":"a","mark":"./branding/logo.svg"}').mark, './branding/logo.svg');
});

test('context ramp sorting, bad boundaries and ring-band migration', () => {
  assert.equal(normalizeContextRamp('100:#ABCDEF, 0:#123456'), '0:#123456,100:#abcdef');
  for (const raw of ['101:#abcdef,0:#123456', '0:#abc,50:#123456', '50:#123456', null]) assert.equal(normalizeContextRamp(raw), '');
  const legacy = {contextDisplay: 'ring-band'};
  assert.equal(clampPrefs(legacy).contextRampMode, 'classic');
  assert.deepEqual(migrationWriteBack(legacy), {contextDisplay: 'ring', contextRampMode: 'classic'});
  assert.equal(clampPrefs({...legacy, contextRampMode: 'default'}).contextRampMode, 'default');
  assert.equal(clampPrefs({contextRamp: '0:#ffffff,100:#000000'}).contextRampMode, 'custom');
  assert.equal(rewindStorageLimitBytes('2gb'), 2 * 1024 ** 3);
});

class MemoryStorage {
  data = new Map();
  getItem(key) { return this.data.get(key) ?? null; }
  setItem(key, value) { this.data.set(key, String(value)); }
  removeItem(key) { this.data.delete(key); }
}
const emit = (target, values) => target.dispatchEvent(Object.assign(new Event('storage'), values));

test('store reads malformed JSON, normalizes writes, stable frozen snapshots, same-window subscriptions', () => {
  const storage = new MemoryStorage(), target = new EventTarget(); storage.setItem(PREFS_STORAGE_KEY, '{bad');
  const a = createPrefsStore({storage, eventTarget: target}), b = createPrefsStore({storage, eventTarget: target});
  assert.deepEqual(a.getSnapshot(), PREF_DEFAULTS);
  let an = 0, bn = 0; const unsub = a.subscribe(() => an++); b.subscribe(() => bn++);
  a.set({brand: 'off', username: ' Alice ', unknown: true});
  assert.equal(a.getSnapshot().brand, 'claude'); assert.equal(b.getSnapshot().username, 'Alice');
  assert.deepEqual([an, bn], [1, 1]); assert.equal(Object.keys(JSON.parse(storage.getItem(PREFS_STORAGE_KEY))).length, 93);
  const snap = a.getSnapshot(); a.set({username: 'Alice'}); assert.equal(a.getSnapshot(), snap);
  assert.throws(() => snap.fontUi.push('Arial')); assert.throws(() => { snap.username = 'x'; });
  unsub(); a.reset(); assert.deepEqual([an, bn], [1, 2]);
  a.destroy(); b.destroy(); assert.throws(() => a.set({}));
});

test('storage events: other windows, unrelated keys/areas, stale events, deletion and clear', () => {
  const storage = new MemoryStorage(), target = new EventTarget(), a = createPrefsStore({storage, eventTarget: target});
  let n = 0; a.subscribe(() => n++);
  storage.setItem(PREFS_STORAGE_KEY, '{"username":"Remote","brand":"off"}');
  emit(target, {key: 'other', storageArea: storage}); assert.equal(n, 0);
  emit(target, {key: PREFS_STORAGE_KEY, storageArea: new MemoryStorage()}); assert.equal(n, 0);
  emit(target, {key: PREFS_STORAGE_KEY, storageArea: storage, newValue: '{"username":"stale"}'});
  assert.equal(a.getSnapshot().username, 'Remote'); assert.equal(a.getSnapshot().brand, 'claude'); assert.equal(n, 1);
  storage.removeItem(PREFS_STORAGE_KEY); emit(target, {key: PREFS_STORAGE_KEY, storageArea: storage, newValue: null});
  assert.deepEqual(a.getSnapshot(), PREF_DEFAULTS);
  a.set({username: 'x'}); storage.data.clear(); emit(target, {key: null, storageArea: storage}); assert.equal(a.getSnapshot().username, '');
  a.destroy(); emit(target, {key: null, storageArea: storage});
});

test('storage exceptions and absent browser retain usable in-memory state', () => {
  const errors = [], denied = {getItem() { throw Error('denied'); }, setItem() { throw Error('quota'); }};
  const store = createPrefsStore({storage: denied, eventTarget: new EventTarget(), onError: error => errors.push(error.message)});
  store.set({username: 'Memory'}); store.set({motion: 'reduced'});
  assert.equal(store.getSnapshot().username, 'Memory'); assert.equal(store.getSnapshot().motion, 'reduced');
  assert.ok(errors.includes('denied') && errors.includes('quota')); assert.equal(store.lastError.message, 'quota'); store.destroy();
  const memory = createPrefsStore({storage: null}); memory.set({username: 'Offline'}); assert.equal(memory.getSnapshot().username, 'Offline'); memory.destroy();
});

test('provenance identifies every imported module and upstream MIT author', () => {
  const provenance = JSON.parse(fs.readFileSync(new URL('../renderer/prefs-contracts/provenance.json', import.meta.url)));
  assert.equal(Object.keys(provenance.sha256).length, 11); assert.equal(provenance.license, 'MIT');
  assert.match(fs.readFileSync(new URL('../renderer/vendor/dsh-LICENSE.txt', import.meta.url), 'utf8'), /Copyright \(c\) 2026 Nwflower/);
});
