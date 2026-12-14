import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {resolvePalette, normalizePalettePrefs, PALETTE_PRESETS, accentInk, linkFromAccent} from '../renderer/palette.mjs';
import doc from '../renderer/palette-data/tokens.mjs';
import * as culori from '../renderer/vendor/culori.mjs';
import {PALETTE_LINK_SHIFT} from '../renderer/prefs-contracts/palette-schemes.mjs';
const record = JSON.stringify;
let checks = 0;
const eq = (one, other) => { assert.deepEqual(one, other); checks++; };
const ink = '--dsw-alias-label-primary';
const canvas = '--dsh-claude-canvas';
const sidebar = '--dsh-claude-sidebar-canvas';
const bubble = '--dsw-specific-bubble';
const link = '--dsh-claude-link';
eq(PALETTE_PRESETS, ['claude']);
eq(doc.palette.cards.map(card => card.id), PALETTE_PRESETS);
// Fixed upstream seeds: these checks catch accidental use of the old PI palette.
const expected = [
 ['claude','#d97757','#ffffff','#191919','#161616','#fdfdfd','#184f95','#8ab4f8'],
];
for (const [id, accent, cl, cd, tl, td, ll, ld] of expected) {
  for (const mode of ['light','dark']) {
    const out = resolvePalette({paletteColors:id}, mode);
    eq(out.tokens[canvas], mode === 'light' ? cl : cd);
    eq(out.tokens[ink], mode === 'light' ? tl : td);
    eq(out.tokens[link], mode === 'light' ? ll : ld);
    eq(out.tokens['--dsw-alias-brand-primary'], accent);
    assert(Object.values(out.tokens).every(value => typeof value === 'string' && !/undefined|NaN/.test(value)));
    assert(Object.keys(out.tones).length >= 36);
  }
}
// Static Claude's tuned plates must not be replaced with derived near-matches.
eq(resolvePalette().tokens[sidebar], '#fafafa');
eq(resolvePalette({}, 'dark').tokens[bubble], 'rgba(255, 255, 255, 0.06)');
const custom = {id:'mine', name:'Mine', base:'claude', accent:'#2255aa', background:{light:'#f0eee7',dark:'#10151a'}, text:{light:'#202020',dark:'#eeeeee'}, code:{dark:'#aabbcc'}, link:{light:'#123456'}, edges:'surface'};
for (const mode of ['light','dark']) {
 const out = resolvePalette({paletteColors:'mine',paletteSchemes:[record(custom)]},mode);
 eq(out.tokens[canvas], custom.background[mode]);
 eq(out.tokens[ink], custom.text[mode]);
 eq(out.tokens[link], custom.link[mode] ?? linkFromAccent(custom.accent, mode));
 eq(out.tokens['--dsw-alias-brand-text'], accentInk(custom.accent));
 eq(out.cssTokens['--dsw-alias-brand-text'], accentInk(custom.accent));
 eq(out.tokens['--dsh-claude-inline-code-fg'], custom.code[mode] ?? (mode === 'light' ? '#161616' : '#fdfdfd'));
 assert(out.cssTokens['--dsh-tone-canvas'].startsWith('oklch('));
 assert(out.cssTokens[sidebar].includes('--dsh-tone-sidebar'));
 assert(out.cssTokens[bubble].includes(mode === 'dark' ? 'bubble-flat' : 'bubble'));
}
const overridden = {paletteColors:'claude',paletteSchemes:[record({id:'claude',accent:'#2255aa',background:{dark:'#10151a'}})]};
eq(resolvePalette(overridden).tokens[sidebar], '#fafafa');
eq(resolvePalette(overridden).tokens[bubble], '#f4f2f3');
assert(resolvePalette(overridden,'dark').tokens[sidebar] !== '#1f1f1f');
eq(resolvePalette(overridden).tokens[link], linkFromAccent('#2255aa','light'));
// A reader record uses only the base card, never its stored override record.
eq(resolvePalette({paletteColors:'mine',paletteSchemes:[record({id:'claude',accent:'#ff0000'}),record({id:'mine',base:'claude'})]}).tokens['--dsw-alias-brand-primary'],'#d97757');
const file = {brand:'deepseek',paletteColors:'mine',paletteSchemes:[record(custom)]};
const replacement = record({id:'mine',base:'forest',accent:'#102030'});
eq(resolvePalette(file,'dark',{paletteSchemeOverrides:[replacement]}).preset,'claude');
eq(resolvePalette(file,'dark',{paletteSchemeOverrides:[replacement]}).tokens['--dsw-alias-brand-primary'],'#102030');
eq(resolvePalette(file,'dark',{paletteSchemeDeleted:['mine']}).selected,'brand');
eq(resolvePalette(file,'dark',{paletteSchemeDeleted:['mine']}).preset,'claude');
eq(resolvePalette(file,'dark',{paletteSchemeDeleted:['mine'],paletteSchemeOverrides:[replacement]}).scheme.base,'claude');
eq(resolvePalette(file,'light',{paletteColorsOverride:'rose'}).preset,'claude');
eq(resolvePalette({paletteColors:'claude',paletteSchemes:overridden.paletteSchemes,paletteSchemeDeleted:['claude']}).scheme,undefined);
const invalid = normalizePalettePrefs({paletteColors:'missing',paletteSchemes:['{','[]',record({id:'bad',base:'none'}),record(custom),record(custom),record({id:'brand',base:'claude'}),record({id:'bad-color',base:'claude',accent:'#abc'})]});
eq(invalid.entries.length,1);
eq(invalid.problems.length,7);
eq(invalid.selected,'brand');
eq(resolvePalette({paletteColors:'custom',customAccent:'#123456'}).tokens['--dsw-alias-brand-primary'],'#123456');
eq(resolvePalette({inlineCodeColor:'classic'}).tokens['--dsh-claude-inline-code-fg'],'#943333');
for (const mode of ['light','dark']) {
  const claude = resolvePalette({},mode);
  for (const id of ['deepseek','parchment','forest','dusk','rose']) {
    const old = resolvePalette({brand:'deepseek',paletteColors:id,paletteSchemeOverrides:[record({id,accent:'#123456'})]},mode);
    eq(old.brand,'claude'); eq(old.preset,'claude'); eq(old.tokens,claude.tokens);
    eq(old.entries,[]); eq(old.problems,[]);
  }
  eq(resolvePalette({brandInk:'text'},mode).tokens['--dsh-claude-logo-ink'],claude.tokens[ink]);
}
assert.throws(() => resolvePalette({},'auto'),/appearance/);
// Optional independent full-token parity against the unmodified upstream source.
// node scripts/palette-test.mjs <upstream checkout>
if (process.argv[2]) {
 const source = fs.readFileSync(new URL('scripts/build/theme-tokens.mjs', new URL('file:///' + process.argv[2].replaceAll('\\','/') + '/')), 'utf8');
 const body = source.slice(source.indexOf('const oklch ='), source.indexOf('/** Read tokens.json')).replaceAll('export ', '');
 const reference = vm.runInNewContext(`(function(parse,converter,formatHex,formatRgb,PALETTE_LINK_SHIFT){ const SCHEMES=['light','dark']; ${body}; return resolvePalette; })`)(culori.parse,culori.converter,culori.formatHex,culori.formatRgb,PALETTE_LINK_SHIFT);
 const upstreamDoc = JSON.parse(fs.readFileSync(new URL('packages/client/src/theme/tokens.json', new URL('file:///' + process.argv[2].replaceAll('\\','/') + '/')), 'utf8'));
 const referenceValues = reference(upstreamDoc);
 for (const mode of ['light','dark']) {
  const actual = resolvePalette({paletteColors:'claude'},mode);
  for (const [token,value] of referenceValues.get('claude').get(mode)) eq(actual.tokens[token],value);
 }
}
console.log(`Palette tests passed: ${checks} assertions covering Claude light/dark, custom colors, overrides, deletion and migration.`);
