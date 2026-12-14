// Original 20-unit drawings. Keep the host SVG box, labels and event targets.
const drawings = {
  sun: 'M9 2l1 6m5-4-4 5m7-1-6 2m5 4-6-3m2 7-3-6m-3 5 2-6m-7 3 6-4m-6-2 6 1M4 4l6 6',
  thought: 'M9 3Q10 10 16 11Q10 12 9 18Q8 12 2 11Q8 10 9 3ZM15 2v5m-2.5-2.5h5',
  terminal: 'M3 5l5 5-5 5m7 0h7M14 3v5m-2.5-2.5h5',
  'list-checks': 'M2 6l2 2 4-5m3 3h7M2 14l2 2 4-5m3 3h5',
  'file-text': 'M3 4Q6 3 10 5Q14 3 17 4v12Q14 15 10 17Q6 15 3 16ZM10 5v12M6 8l1 .3m6 0 1-.3',
  folder: 'M2 7V5Q2 3 4 3h3l3 3h6q2 0 2 2v6q0 3-3 3H5q-3 0-3-3ZM3 9h10',
  search: 'M14 8.5a5.6 5.6 0 1 1-11.2 0 5.6 5.6 0 1 1 11.2 0ZM13 13l4.5 4.5M6 8q.4-1.5 2-2',
  'pencil-line': 'M3 14l10-11q1-1 2 0l2 2q1 1 0 2L6 17l-4 1ZM11 5l4 4m-5 8h7',
  earth: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM10 2Q3 10 10 18Q17 10 10 2ZM3 9q7 3 14 0',
  'git-fork': 'M5 7v1q0 3 5 3t5-3V7m-5 4v4M3 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M8 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  bot: 'M10 2v4M6 6h8q4 0 4 5t-4 5H9l-4 2v-2q-3-1-3-5t4-5ZM7 10v2m6-2v2',
  wrench: 'M10 2q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8ZM10 9v2',
  pending: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Z',
  in_progress: 'M17 10a7 7 0 1 1-7-7M10 7v3l3 2M15 3v4m-2-2h4',
  completed: 'M17 10a7 7 0 1 1-5-6.7M7 10l3 3 8-9',
  cancelled: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM7 10h6'
};
const mask = name => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path fill="none" stroke="black" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" d="${drawings[name]}"/></svg>`;
  return `url("data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}") center/contain no-repeat`;
};
const tools = ['terminal','list-checks','file-text','folder','search','pencil-line','earth','git-fork','bot','wrench'];
const colors = {pending:'--cs-muted',in_progress:'--cs-emphasis',completed:'--cs-tool',cancelled:'--cs-muted'};
export const activityIcons = `
@media (forced-colors: none) {
  :root[data-plugin-theme^="plugin:local.claude-studio:"][data-theme] {
    & .tool-row.thinking :is(.tool-row-icon,.tool-row-name) { color:var(--cs-thought); }
    & :is(.tool-activity-icon,.tool-row-icon) > svg.lucide-sparkles { --cs-glyph:${mask('sun')}; color:var(--cs-emphasis); }
    & .thinking .tool-row-icon > svg.lucide-sparkles { --cs-glyph:${mask('thought')}; color:var(--cs-thought); }
    ${tools.map(name=>`& .tool-row-icon > svg.lucide-${name} { --cs-glyph:${mask(name)}; }`).join('\n    ')}
    & .tool-row-icon > svg.lucide-terminal { color:var(--cs-emphasis); }
    & .tool-activity-icon > svg.lucide-workflow { --cs-glyph:${mask('git-fork')}; }
    & :is(.tool-activity-icon > svg:is(.lucide-sparkles,.lucide-workflow), .tool-row-icon > svg:is(.lucide-sparkles,${tools.map(n=>'.lucide-'+n).join(',')})) {
      mask:var(--cs-glyph); background-color:currentColor;
      & > * { visibility:hidden; }
    }
    ${Object.entries(colors).map(([state,color])=>`& .todo-dock-row-${state} > .todo-dock-row-symbol { --cs-glyph:${mask(state)}; color:var(${color}); }`).join('\n    ')}
    & :is(${Object.keys(colors).map(s=>'.todo-dock-row-'+s).join(',')}) > .todo-dock-row-symbol {
      font-size:0; height:16px; mask:var(--cs-glyph); background-color:currentColor;
      & > svg { display:none; }
    }
  }
}`;
