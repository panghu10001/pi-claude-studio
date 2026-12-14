// Shared by the preference store and the standalone palette resolver.
export const BRAND_CLAUDE = 'claude';
export const BRANDS = Object.freeze([BRAND_CLAUDE]);
export const PALETTE_PRESETS = BRANDS;
export const BRAND_DEFAULT_PRESETS = Object.freeze({claude:'claude'});

// Old preset overrides belong to a removed theme. Keep the user's own records
// and explicit colors, replacing only the inherited base.
const retired = new Set(['deepseek', 'parchment', 'forest', 'dusk', 'rose']);
export function migratePalettePrefs(prefs) {
  for (const key of ['paletteColors','paletteColorsOverride']) {
    if (retired.has(prefs[key])) prefs[key] = 'brand';
  }
  for (const key of ['paletteSchemes','paletteSchemeOverrides']) {
    if (!Array.isArray(prefs[key])) continue;
    prefs[key] = prefs[key].flatMap(text => {
      if (typeof text !== 'string') return [text];
      let record;
      try { record = JSON.parse(text); } catch { return [text]; } // Leave validation to the contract.
      if (retired.has(record?.id)) return [];
      if (!retired.has(record?.base)) return [text];
      return [JSON.stringify({...record, base: BRAND_CLAUDE})];
    });
  }
  if (Array.isArray(prefs.paletteSchemeDeleted)) prefs.paletteSchemeDeleted = prefs.paletteSchemeDeleted.filter(id => !retired.has(id));
}
