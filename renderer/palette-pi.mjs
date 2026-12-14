// Claude's PI surfaces in both appearances.
import {resolvePalette} from './palette.mjs';
import doc from './palette-data/tokens.mjs';
import {contrastRatio} from './palette-data/contrast.mjs';

export const PALETTE_NAMES = Object.freeze({claude:'Claude 经典'});
const jelly = ['#f5a183','#f4a480'];
//       canvas    sidebar   raised    ink       caption   action
const papers = {
  light:['#faf9f5','#f2f0e9','#fffefa','#26231f','#706960','#ad4c30'],
  dark: ['#201f1d','#191917','#2b2926','#f3eee6','#bbb2a7','#f59b77'],
};

const edge = tone => doc.palette.tokens.find(spec => spec.tone === tone)?.token;
export const PI_PALETTE_MAP = Object.freeze({
  canvas:'--dsh-claude-canvas', sidebar:'--dsh-claude-sidebar-canvas', panel:'--dsh-claude-card',
  raised:'--dsw-alias-bg-overlay', editor:'--dsw-specific-input-major', inset:'--dsw-specific-input-major',
  hover:'--dsh-claude-hover-bg', selected:'--dsw-alias-interactive-bg-active', ink:'--dsw-alias-label-primary',
  secondary:'--dsw-alias-label-secondary', muted:'--dsw-alias-label-tertiary', faint:'--dsw-alias-label-caption',
  link:'--dsh-claude-link', line:edge('border-1'), 'line-strong':edge('border-3'), 'line-soft':'--dsh-claude-divider',
  brand:'--dsw-alias-brand-primary', action:'--dsw-alias-brand-primary', 'action-hover':'--dsw-alias-button-primary-hover',
  code:'--dsw-alias-markdown-code-block', bubble:'--dsw-specific-bubble', 'inline-ink':'--dsh-claude-inline-code-fg',
  'action-ink':'--dsw-alias-brand-text',
});

function studioPaper(mode) {
  const [canvas,sidebar,raised,ink,muted,action] = papers[mode];
  return {canvas,sidebar,raised,ink,muted,action};
}

// Native colors skip user overrides. Custom records always build on Claude.
export function effectivePalette(prefs) {
  return prefs.palette === 'host' ? {paletteColors:'claude'} : prefs;
}

export function piPaletteDeclarations(prefs, appearance) {
  const result = resolvePalette(prefs, appearance);
  const tokens = {...result.cssTokens};
  for (const [name,token] of Object.entries(PI_PALETTE_MAP)) {
    if (!token || !Object.hasOwn(tokens,token)) throw Error('Missing palette token: '+name);
    tokens['--cs-'+name] = `var(${token})`;
  }
  const dark = appearance === 'dark';
  const plate = studioPaper(appearance);
  const scheme = result.scheme;
  const editedBackground = scheme?.background?.[appearance];
  const editedAccent = scheme?.accent;
  if (!editedBackground) {
    for (const key of ['canvas','sidebar','raised','muted']) tokens['--cs-'+key] = plate[key];
    if (!scheme?.text?.[appearance]) tokens['--cs-ink'] = plate.ink;
  } else {
    tokens['--cs-muted'] = 'color-mix(in srgb,var(--cs-ink) 70%,var(--cs-canvas))';
  }
  if (!editedAccent) tokens['--cs-action'] = plate.action;
  const fill = editedAccent || plate.action;
  // Keep glossy fills apart from text colors.
  const gel = editedAccent || jelly[Number(dark)];
  const gelInk = contrastRatio(gel,'#281e21') >= 4.5 ? '#281e21' : (contrastRatio(gel,'#000000')>=4.5 ? '#000000' : '#ffffff');
  tokens['--cs-jelly'] = gel;
  tokens['--cs-jelly-ink'] = gelInk;
  tokens['--cs-specular'] = dark ? '#ffffff52' : '#ffffffa6';
  tokens['--cs-glint'] = dark ? '#ffffff12' : '#ffffff87';
  const onDark = contrastRatio(fill,'#ffffff') >= contrastRatio(fill,'#141414');
  tokens['--cs-action-ink'] = onDark ? '#ffffff' : '#141414';
  tokens['--cs-action-hover'] = `color-mix(in srgb,var(--cs-action) 90%,${onDark?'black':'white'})`;
  tokens['--cs-accent-label'] = editedAccent && contrastRatio(fill,editedBackground || plate.canvas) < 5
    ? 'color-mix(in srgb,var(--cs-action) 32%,var(--cs-ink))' : 'var(--cs-action)';
  const wash = (source, weight, base='canvas') => `color-mix(in srgb,var(--cs-${source}) ${weight}%,var(--cs-${base}))`;
  const surfaces = {
    secondary:wash('ink',77), faint:wash('ink',56), panel:wash('sidebar',dark?36:51,'raised'),
    editor:'var(--cs-raised)', inset:wash('ink',dark?6:5), bubble:wash('action',dark?10:7),
    code:wash('ink',dark?3.5:3), hover:`color-mix(in srgb,var(--cs-ink) ${dark?8:5}%,transparent)`,
    selected:wash('action',dark?16:10,'sidebar'), 'context-paper':'var(--cs-raised)', 'context-track':wash('ink',12,'raised'),
  };
  if (!scheme?.code?.[appearance] && prefs.inlineCodeColor !== 'classic') surfaces['inline-ink'] = 'var(--cs-accent-label)';
  if (!scheme?.edges) {
    for (const [role,amount] of [['line-soft',9],['line',15],['line-strong',30]]) {
      surfaces[role] = `color-mix(in srgb,var(--cs-ink) ${amount}%,transparent)`;
    }
  }
  for (const [key,value] of Object.entries(surfaces)) tokens['--cs-'+key] = value;
  return {...result,cssTokens:tokens};
}
