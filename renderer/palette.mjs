// Palette adapter for PI. Upstream algorithms/data: Copyright (c) 2026 Nwflower,
// MIT; see palette-data/dsh-LICENSE.txt.
import {BRAND_DEFAULT_PRESETS, PALETTE_PRESETS, migratePalettePrefs} from './claude-palette.mjs';
import doc from './palette-data/tokens.mjs';
import {toneValues, tokenValue, resolvePalette as resolveStatic} from './palette-data/resolve.mjs';
import {schemeColours, presetCard} from './palette-data/palette-colours.mjs';
import {accentInk} from './palette-data/contrast.mjs';
import {oklchSeed, linkFromAccent} from './palette-data/oklch.mjs';
import {normalizePaletteSchemes, parsePaletteScheme, carryCustomPalette, carryClassicInlineCode, PALETTE_SCHEME_LIMIT, PALETTE_LINK_SHIFT} from './prefs-contracts/palette-schemes.mjs';
import {mergeRecordOverlay} from './prefs-contracts/records.mjs';
export {schemeColours, presetCard, accentInk, oklchSeed, linkFromAccent};
export const PALETTE_CARDS = doc.palette.cards;
export {BRAND_DEFAULT_PRESETS, PALETTE_PRESETS};
const staticPalettes = resolveStatic(doc);
const list = value => Array.isArray(value) ? value : [];

/** Raw preferences plus flat appearance overlay fields, or an explicit overlay.
 * Invalid records are isolated and reported, never thrown. UI overrides replace
 * whole records; deletion suppresses file records, not an explicit UI override.
 */
export function normalizePalettePrefs(prefs = {}, overlay = {}) {
  const input = {...prefs, ...overlay};
  migratePalettePrefs(input);
  const brand = Object.hasOwn(BRAND_DEFAULT_PRESETS, input.brand) ? input.brand : 'claude';
  const base = normalizePaletteSchemes(list(input.paletteSchemes), PALETTE_PRESETS);
  const legacy = Object.fromEntries(['accent','canvasLight','canvasDark','code'].map(key => {
    const value = input['custom' + key[0].toUpperCase() + key.slice(1)];
    return [key, typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : ''];
  }));
  let carried = carryCustomPalette(base.entries, legacy, BRAND_DEFAULT_PRESETS[brand], input.paletteColors === 'custom', PALETTE_PRESETS);
  if (input.inlineCodeColor === 'classic') carried = carryClassicInlineCode(carried, 'claude', PALETTE_PRESETS);
  const overrides = normalizePaletteSchemes(list(input.paletteSchemeOverrides), PALETTE_PRESETS);
  const entries = mergeRecordOverlay(carried, overrides.entries, list(input.paletteSchemeDeleted), text => parsePaletteScheme(text, PALETTE_PRESETS).id).slice(0, PALETTE_SCHEME_LIMIT);
  const schemes = entries.map(text => parsePaletteScheme(text, PALETTE_PRESETS));
  const problems = [...base.problems, ...overrides.problems];
  let selected = input.paletteColorsOverride || input.paletteColors || 'brand';
  if (selected !== 'brand' && !PALETTE_PRESETS.includes(selected) && !schemes.some(record => record.id === selected)) {
    problems.push(`the selected palette scheme "${selected}" is not among the records; following the brand`);
    selected = 'brand';
  }
  const reader = schemes.find(record => record.id === selected && !PALETTE_PRESETS.includes(selected));
  const preset = PALETTE_PRESETS.includes(selected) ? selected : reader?.base ?? BRAND_DEFAULT_PRESETS[brand];
  return {brand, selected, preset, scheme:reader ?? schemes.find(record => record.id === preset), entries, problems};
}

/** Exact relative-colour expressions used by upstream customPaletteBlocks. */
function relative(seed, step) {
  const delta = (key, amount) => !amount ? key : `calc(${key} ${amount > 0 ? '+' : '-'} ${Math.abs(amount)})`;
  const l = step.l !== undefined ? step.l : delta('l', step.dl);
  const c = step.c !== undefined ? step.c : step.m !== undefined ? `calc(c * ${step.m})` : delta('c', step.dc);
  return `oklch(from ${seed} ${l} ${c} ${delta('h', step.h)}${step.a === undefined ? '' : ` / ${step.a}`})`;
}

/** Pure, DOM-free. appearance must be light/dark. Returns concrete build-resolved
 * colors AND exact browser CSS expressions (custom palettes use relative OKLCH).
 * Apply cssTokens for browser parity; tones/tokens are read-outs for previews.
 */
export function resolvePalette(prefs = {}, appearance = 'light', overlay = {}) {
  if (!['light','dark'].includes(appearance)) throw Error('appearance must be light or dark');
  const state = normalizePalettePrefs(prefs, overlay);
  const card = presetCard(state.preset);
  const scheme = state.scheme;
  const colours = schemeColours(scheme ?? {base:card.id}, !scheme);
  const edges = scheme?.edges ?? card.edges;
  const effective = {...card, accent:colours.accent, canvas:colours.background, text:colours.text, code:colours.code, link:colours.link, edges};
  if (scheme) {
    // Only an override of the actual preset retains its tuned plates, and only
    // in the appearance whose canvas was not overridden (brand.ts:58–60).
    for (const key of ['sidebar','bubble']) effective[key] = Object.fromEntries(['light','dark'].flatMap(mode => scheme.id === scheme.base && scheme.background?.[mode] === undefined && card[key]?.[mode] !== undefined ? [[mode, card[key][mode]]] : []));
  }
  const tones = toneValues(doc, effective, appearance);
  const tokens = {};
  for (const spec of doc.palette.tokens) {
    // Upstream's custom CSS uses flat contours only on dark; static tokenValue
    // already omits nonexistent light flat tones, letting the default cascade win.
    let value = tokenValue(spec, effective, appearance, tones);
    if (value === undefined && (!spec.schemes || spec.schemes.includes(appearance))) value = scheme ? tokenValue(spec, {...effective, edges:'highlight'}, appearance, tones) : staticPalettes.get('claude').get(appearance).get(spec.token);
    if (value !== undefined) tokens[spec.token] = value;
  }
  if (scheme) {
    tokens['--dsw-alias-brand-text'] = accentInk(colours.accent);
    tokens['--dsw-alias-label-primary-foreground'] = accentInk(colours.accent);
  }
  // Logo art always follows brand, independently of the chosen palette.
  const ownInk = staticPalettes.get(BRAND_DEFAULT_PRESETS[state.brand]).get(appearance).get('--dsh-claude-logo-ink');
  tokens['--dsh-claude-logo-ink-own'] = ownInk;
  tokens['--dsh-claude-logo-ink'] = prefs.brandInk === 'accent' ? tokens['--dsw-alias-brand-primary'] : prefs.brandInk === 'text' ? tokens['--dsw-alias-label-primary'] : ownInk;
  const cssTokens = {...tokens};
  if (scheme) {
    const seeds = {canvas:oklchSeed(colours.background[appearance]), text:oklchSeed(colours.text[appearance]), accent:oklchSeed(colours.accent), code:oklchSeed(colours.code[appearance]), link:colours.link[appearance] ? oklchSeed(colours.link[appearance]) : relative(oklchSeed(colours.accent), {dl:PALETTE_LINK_SHIFT[appearance]})};
    for (const tone of doc.palette.tones) {
      const step = tone[appearance];
      if (!step) continue;
      const seed = seeds[step.seed] ?? `var(--dsh-tone-${step.seed})`;
      const plain = step.l === undefined && step.c === undefined && step.a === undefined && !step.dl && !step.dc && (step.m === undefined || step.m === 1) && !step.h;
      cssTokens[`--dsh-tone-${tone.id}`] = plain ? seed : relative(seed, step);
    }
    for (const spec of doc.palette.tokens) {
      if (spec.schemes && !spec.schemes.includes(appearance)) continue;
      if (spec.tone) cssTokens[spec.token] = `var(--dsh-tone-${edges === 'surface' && appearance === 'dark' && spec.flat ? spec.flat : spec.tone})`;
      else if (spec.card === 'code') cssTokens[spec.token] = seeds.code;
      else if (spec.card === 'sidebar' || spec.card === 'bubble') cssTokens[spec.token] = effective[spec.card]?.[appearance] ?? `var(--dsh-tone-${spec.card === 'bubble' && edges === 'surface' && appearance === 'dark' ? 'bubble-flat' : spec.card})`;
    }
    cssTokens['--dsw-alias-brand-text'] = accentInk(colours.accent);
    cssTokens['--dsw-alias-label-primary-foreground'] = accentInk(colours.accent);
    if (prefs.brandInk === 'accent') cssTokens['--dsh-claude-logo-ink'] = 'var(--dsw-alias-brand-primary)';
    if (prefs.brandInk === 'text') cssTokens['--dsh-claude-logo-ink'] = 'var(--dsw-alias-label-primary)';
  }
  for (const spec of doc.apex) cssTokens[spec.token] = spec[appearance];
  return {...state, appearance, edges, colours, tones:Object.fromEntries(tones), tokens, cssTokens};
}
