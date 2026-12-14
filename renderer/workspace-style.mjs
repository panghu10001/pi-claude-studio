// Studio is a non-modal, keyboard-accessible shadow surface. Only its body scrolls.
export const WORKSPACE_CSS = `
:host {
  all:initial; color-scheme:inherit;
  --ink:var(--cs-ink,#26231f); --muted:var(--cs-muted,#706960);
  --paper:var(--cs-raised,#fffefa); --paper-2:var(--cs-canvas,#faf9f5);
  --line:var(--cs-line,#ded9d0); --hair:var(--cs-line-soft,#eee9de);
  --accent:var(--cs-action,#ad4c30); --accent-ink:var(--cs-action-ink,#fff);
  --accent-label:var(--cs-accent-label,var(--accent)); --wash:var(--cs-tint,#ad4c3014);
  --hover:var(--cs-hover,#21180f0d); --ease:160ms cubic-bezier(.22,.7,.25,1);
  --jelly:var(--cs-jelly,#f5a183);--jelly-ink:var(--cs-jelly-ink,#281e21);
  --specular:var(--cs-specular,#ffffffa6);--glint:var(--cs-glint,#ffffff87);
  --studio-edge:var(--gel-edge,color-mix(in srgb,var(--jelly) 58%,var(--line)));
  --shadow:var(--cs-shadow-menu,0 12px 32px #21180f1c);
  font:13px/1.55 var(--cs-font-ui,system-ui,'Microsoft YaHei',sans-serif);color:var(--ink);
}
*,*::before,*::after {box-sizing:border-box}
[hidden],#dock {display:none!important}
button,input,select,textarea,summary {font:inherit;color:inherit;-webkit-app-region:no-drag;accent-color:var(--accent)}
button,summary,select,input:is([type=checkbox],[type=range],[type=color]) {cursor:pointer;touch-action:manipulation}
button {border:0;padding:0;background:transparent;transition:background-color var(--ease),color var(--ease),border-color var(--ease),box-shadow var(--ease)}
button:disabled,select:disabled,input:disabled {opacity:.6;cursor:default}
:focus-visible,#panel :focus-visible {outline:2px solid var(--cs-focus,var(--accent));outline-offset:2px}
#panel [role=tabpanel]:focus-visible {outline-offset:-2px}
.glyph {height:16px;width:16px;display:block;flex:none;pointer-events:none}
h1,h2,h3,p {margin:0}
h2 {font-size:15px;font-weight:660;letter-spacing:.015em}
h3 {font-size:14px;line-height:1.5;font-weight:640;margin-bottom:6px}
.hint,.muted,.row-label>span {font-size:12px;line-height:1.6;color:var(--muted)}
.hint {margin:6px 0 10px}
#panel {
  position:fixed;z-index:2;right:18px;bottom:18px;width:min(446px,calc(100vw - 24px));
  height:min(578px,calc(100dvh - 80px));min-height:0;display:flex;flex-direction:column;
  pointer-events:auto;overflow:hidden;color:var(--ink);background:linear-gradient(136deg,color-mix(in srgb,var(--jelly) 3%,transparent),transparent 37%),var(--paper);border:1px solid var(--line);
  border-radius:21px;box-shadow:inset 0 1px var(--specular),var(--cs-shadow-dialog,0 18px 65px #21180f2b);--gutter:21px;
}
.panel-header,.tabs,.panel-footer {display:flex;align-items:center;flex:none}
.panel-header {justify-content:space-between;gap:12px;padding:16px var(--gutter) 9px}
.brand {display:flex;align-items:center;gap:10px;min-width:0}
.brand-icon {background:var(--cs-mark,none) no-repeat center/contain;width:28px;height:28px;flex:none}
.csw-brand-image + .brand-icon {display:none}
h1 {font-family:Georgia,'Claude Studio CJK Serif','Noto Serif SC',serif;font-size:21px;font-weight:600;line-height:1.28;letter-spacing:-.035em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.icon-button {display:grid;place-items:center;flex:none;width:31px;height:31px;border-radius:9px;color:var(--muted)}
.icon-button .glyph {width:19px;height:19px}
.icon-button:hover {background:var(--hover);color:var(--ink)}
.tabs {border-bottom:1px solid var(--line);padding-inline:var(--gutter);gap:6px}
.tabs button {position:relative;flex:1;min-width:0;display:flex;align-items:center;justify-content:center;gap:7px;white-space:nowrap;min-height:42px;padding:6px 0 9px;color:var(--muted);font-weight:520}
.tabs button::after {content:'';position:absolute;height:2px;inset:auto 9px -1px;border-radius:3px;background:transparent}
.tabs button:hover {color:var(--ink)}
.tabs button[aria-selected=true] {color:var(--accent-label);font-weight:660}
.tabs button[aria-selected=true]::after {background:var(--accent-label)}
.tabs button:focus-visible {outline-offset:-4px!important;border-radius:9px}
.panel-body {
  flex:1;min-height:0;min-width:0;overflow:auto;overscroll-behavior:contain;scroll-padding-block:10px;
  padding:17px var(--gutter) 22px;scrollbar-width:thin;scrollbar-color:var(--cs-line-strong,#c5beb3) transparent;
}
.panel-body>[role=tabpanel] {min-width:0;overflow-wrap:anywhere}
.section {margin-top:14px;padding-top:15px;border-top:1px solid var(--hair)}
.row {display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;min-height:40px;margin:0;font-weight:510}
.row>span,.row-label {min-width:0}
.row-label {flex:1}
.row-label>span {display:block;margin-top:2px;font-weight:400}
.row>.glyph {color:var(--muted);height:18px;width:18px}
.panel-footer {justify-content:space-between;gap:8px;padding:6px var(--gutter);border-top:1px solid var(--hair);background:var(--paper-2);color:var(--muted);font-size:12px}
.panel-footer>span,.panel-footer button,.gallery-foot button,.preview-head button {display:flex;align-items:center;gap:6px;min-width:0;overflow-wrap:anywhere}
.panel-footer button,.gallery-foot button,.preview-head button {padding:4px 0;min-height:27px;color:var(--muted);border-radius:5px;font-size:12px}
.panel-footer button:hover,.gallery-foot button:hover,.preview-head button:hover {color:var(--accent-label)}
.panel-footer .glyph,.gallery-foot .glyph,.preview-head .glyph {width:14px;height:14px}
#notice {position:fixed;z-index:3;right:28px;bottom:27px;max-width:min(390px,calc(100vw - 56px));padding:10px 15px;background:var(--ink);color:var(--paper);border-radius:11px;pointer-events:none;box-shadow:var(--shadow);font-size:13px;overflow-wrap:anywhere}
#notice[data-kind=error] {border-inline-start:4px solid var(--cs-error,#ad4c30)}

.gallery-head,.gallery-foot,.preview-head {display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.mode-picker {display:flex;gap:2px;padding:3px;background:var(--cs-inset,#f1ede5);border:1px solid var(--hair);border-radius:11px;box-shadow:inset 0 1px 3px #1710060b}
.mode-picker button {display:flex;align-items:center;justify-content:center;gap:5px;padding:5px 11px;font-size:12px;font-weight:530;line-height:1.5;border-radius:7px;color:var(--muted)}
.mode-picker .glyph {width:15px;height:15px}
.mode-picker button:hover {color:var(--ink)}
.mode-picker button[aria-pressed=true] {background:linear-gradient(170deg,var(--glint),transparent 55%),var(--paper);box-shadow:inset 0 1px var(--specular),0 0 0 1px var(--hair),0 2px 4px #160e061a;color:var(--ink);font-weight:620}
.gallery-foot {margin:8px 0 10px;color:var(--muted);font-size:12px}
#theme-current {display:flex;align-items:center;gap:7px;min-width:0}
#theme-current::before {content:'';flex:none;width:7px;height:7px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 3px var(--wash);margin-left:3px}
.essentials {padding:6px 0;border-block:1px solid var(--hair)}
.essentials .row+.row {border-top:1px solid var(--hair)}
.essentials .row {min-height:50px}
.essentials .row-label>span {display:inline;margin-left:9px}
.essentials~.section:first-of-type {border-top:0;margin-top:0}

/* Shared controls. Keep selects and ranges native for keyboard and AT. */
#panel :is(select,textarea,input:not([type=range],[type=checkbox],[type=color],[type=file])) {min-width:0;max-width:100%;background:var(--paper-2);color:var(--ink);font:inherit;border:1px solid var(--line);border-radius:8px;min-height:32px;padding:5px 9px}
#panel .row>select {max-width:59%;text-overflow:ellipsis}
#panel select {padding-right:5px}
#panel :is(select,input:not([type=range],[type=checkbox]),textarea):hover:not(:disabled) {border-color:var(--cs-line-strong,#ada69b)}
#panel input::placeholder,#panel textarea::placeholder {color:var(--muted);opacity:1}
#panel input[type=file] {width:100%;min-width:0}
#panel input::file-selector-button {font:inherit;color:var(--ink);background:var(--paper-2);padding:5px 9px;border:1px solid var(--line);border-radius:8px;cursor:pointer}
.switch {appearance:none;position:relative;flex:none;margin:0;width:36px;height:21px;padding:0;border:1px solid var(--line);border-radius:20px;background:var(--cs-inset,#e7e2d9);box-shadow:inset 0 1px 3px #160b0917;transition:background-color var(--ease)}
.switch::before {content:'';position:absolute;top:2px;left:2px;width:15px;height:15px;border-radius:50%;background:linear-gradient(160deg,var(--paper),color-mix(in srgb,var(--paper) 84%,var(--jelly)));box-shadow:inset 0 1px #ffffff87,0 1px 3px #19120c3b;transition:transform 220ms cubic-bezier(.2,.9,.3,1.2)}
.switch:checked {background:linear-gradient(165deg,var(--glint),transparent 60%),var(--jelly);border-color:var(--studio-edge);box-shadow:inset 0 1px var(--specular),inset 0 -2px 3px #2110080d,0 1px 2px #28150c0d}
.switch:checked::before {transform:translateX(15px)}
.actions {display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin-top:7px}
.button,.actions button,#extras button {min-height:32px;padding:6px 10px;background:var(--paper);border:1px solid var(--line);border-radius:8px;line-height:1.45;font-size:12px;font-weight:510;max-width:100%;white-space:normal}
.button:hover,.actions button:hover,#extras button:hover {background:var(--hover);border-color:var(--cs-line-strong,#cbb9a0)}
#extras button.primary,.cs-original-palette-settings fieldset button:first-of-type {background:linear-gradient(165deg,var(--glint),transparent 55%),var(--jelly);color:var(--jelly-ink);border-color:var(--studio-edge);box-shadow:inset 0 1px var(--specular),0 2px 5px #22110612}
.cs-original-palette-settings .actions button:last-child {color:var(--cs-error,#a34636)}
#panel fieldset {min-inline-size:0;max-width:100%;margin:16px 0 0;padding:12px;border:1px solid var(--line);border-radius:11px}
#panel fieldset>input,#panel fieldset>select {width:100%;margin-bottom:6px}
#panel fieldset>button {margin:6px 6px 0 0}
.colour-input {display:flex;align-items:center;max-width:58%;gap:7px}
.colour-input input[type=color] {appearance:none;background:none;padding:0;border:none;width:28px;height:28px;flex:none}
.colour-input input[type=color]::-webkit-color-swatch-wrapper {padding:0}
.colour-input input[type=color]::-webkit-color-swatch {border:1px solid var(--line);border-radius:7px}
.colour-input input:not([type=color]) {width:8.4em;font-variant-numeric:tabular-nums}

/* Typesetting specimen, scaled controls and motion samples. */
.preview {padding:10px 15px 15px;background:var(--paper-2);border-radius:12px;border:1px solid var(--hair);margin-bottom:8px}
.preview small {font-size:12px;color:var(--muted);font-weight:570}
.preview p {margin:7px auto 0;overflow-wrap:anywhere;text-wrap:pretty}
.preview p strong {color:var(--cs-emphasis,var(--accent-label));font-weight:600}
.type-scales {padding:4px 0 10px;margin-bottom:6px;border-bottom:1px solid var(--hair)}
.scale {display:grid;align-items:center;grid-template-columns:4.5em minmax(44px,1fr) 5em;gap:10px;min-height:40px}
.scale output {text-align:right;color:var(--accent-label);font-size:12px;font-weight:590;font-variant-numeric:tabular-nums}
input[type=range] {width:100%;max-width:100%;min-width:0;accent-color:var(--accent);margin:0}
.scale input {appearance:none;height:25px;background:transparent}
.scale input::-webkit-slider-runnable-track {height:5px;border-radius:6px;background:linear-gradient(to bottom,#ffffff1f,#10050809),linear-gradient(to right,var(--jelly) var(--progress),var(--line) var(--progress));box-shadow:inset 0 1px 2px #12090610}
.scale input::-webkit-slider-thumb {appearance:none;height:16px;width:16px;margin-top:-5.5px;border-radius:50%;background:radial-gradient(circle at 35% 20%,var(--paper),var(--jelly));border:1px solid var(--studio-edge);box-shadow:inset 0 1px var(--specular),0 1px 3px #25120630}
#view-motion .section {margin-top:9px;padding-top:18px}
#view-motion .section+.section {margin-top:22px}
#view-motion h3 {margin-bottom:10px}
#view-motion .cards {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,10.4em),1fr));gap:10px}
#view-motion .cards button {position:relative;display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:16px;min-height:102px;min-width:0;border-radius:12px;padding:13px;border:1px solid var(--line);color:var(--ink);font-weight:560;text-align:left;background:var(--paper-2);opacity:1}
#view-motion .cards button:hover {border-color:var(--accent)}
#view-motion .cards button[aria-pressed=true] {background:linear-gradient(150deg,var(--glint),transparent 60%),var(--wash);border-color:var(--studio-edge);box-shadow:inset 0 1px var(--specular),0 2px 5px #19100b09;color:var(--accent-label)}
#view-motion .cards button[aria-pressed=true]::after {content:'';position:absolute;top:16px;right:14px;width:6px;height:10px;transform:rotate(45deg);border:solid currentColor;border-width:0 2px 2px 0}
#view-motion .sample {font-weight:400;font-size:14px;line-height:1.55;color:var(--ink);max-width:100%;white-space:normal;overflow-wrap:anywhere}
#view-motion .cs-caret-settings .sample {font-family:var(--cs-font-code,monospace);font-size:13px}
#view-motion .bar {color:var(--accent)}

/* General: one list of expandable sections, no nested canvas of cards. */
#extras .csx {min-width:0;gap:0;grid-template-columns:minmax(0,1fr);color:var(--ink)}
#extras details {min-width:0;border:0;border-bottom:1px solid var(--hair);padding:0;border-radius:0;background:transparent}
#extras summary {display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;list-style:none;line-height:1.45;font-size:13px;padding:13px 5px;font-weight:560;border-radius:7px}
#extras summary::-webkit-details-marker {display:none}
#extras summary::after {content:'';flex:none;width:7px;height:7px;border:solid var(--muted);border-width:0 1.5px 1.5px 0;transform:rotate(-45deg);margin-right:4px}
#extras details[open]>summary {color:var(--accent-label)}
#extras details[open]>summary::after {transform:rotate(45deg);border-color:currentColor}
#extras summary:hover {background:var(--hover)}
#extras .body {min-width:0;max-width:100%;grid-template-columns:minmax(0,1fr);margin:0;padding:2px 5px 15px;gap:8px}
#extras .body>*,#extras .row>*,#extras .sticker,#extras .mapping>* {min-width:0;max-width:100%}
#extras .row {gap:8px;justify-content:flex-start}
#extras .row>input[type=checkbox] {flex:none;width:16px;height:16px;margin:0}
#extras .row:has(>input[type=checkbox]) {flex-wrap:nowrap;cursor:pointer}
#extras .mapping {grid-template-columns:minmax(0,1fr) minmax(0,2fr)}
#extras :is(small,.muted,.stat span,.sticker span) {font-size:12px;color:var(--muted)}
#extras :is(.list,.bookmark-list,.nav-item) {min-width:0}
#extras :is(.list,.bookmark-list) {grid-template-columns:minmax(0,1fr)}
#extras .nav-item button {white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#extras :is(.message-copy,.bookmark-toggle) {padding-inline:2px}
#extras .sticker {padding:5px}
#extras .stat {background:var(--paper-2);border:1px solid var(--hair)}
#extras .stat strong {color:var(--accent-label)}
#extras .feature-card {padding:8px 0;border-bottom:1px solid var(--hair)}
#panel:not([hidden])~.csw-turn-nav {visibility:hidden}
/* Peach/amber jelly is paint-only inside the shadow surface: preserve the native controls, layout and content contrast. */
@media (forced-colors:none) {
  #panel {
    background:var(--gel-sheet,linear-gradient(160deg,#ffffffa1,transparent 57%,#ef9a7517)),radial-gradient(ellipse 80% 30% at 12% 0%,var(--gel-mist,#f5a18325),transparent 90%),var(--gel-base,color-mix(in srgb,var(--jelly) 13%,var(--paper)));
    border-color:var(--gel-edge,color-mix(in srgb,var(--jelly) 22%,var(--line)));
    box-shadow:var(--gel-rim,inset 0 1.5px 1px var(--specular),inset -1px -3px 4px #8b30271b,0 0 0 1px #8b30271b),var(--gel-float,0 8px 26px #43201524);
  }
  .panel-header {background:transparent}
  .panel-footer {background:var(--paper);box-shadow:inset 0 1px var(--hair)}
  .section,.essentials,.type-scales {border-color:var(--gel-edge,color-mix(in srgb,var(--jelly) 19%,var(--hair)))}
  .preview,#view-motion .cards button,#extras .stat,#panel fieldset {
    background:var(--gel-sheet,linear-gradient(155deg,#ffffff91,transparent 65%)),var(--gel-base,color-mix(in srgb,var(--jelly) 8%,var(--paper-2)));
    border-color:var(--gel-edge,color-mix(in srgb,var(--jelly) 23%,var(--line)));
    box-shadow:var(--gel-rim,inset 0 1px #ffffffb8,inset -1px -2px 3px #8b302714,0 0 0 1px #8b302710);
  }
  .mode-picker {background:var(--gel-well,none),var(--gel-faint,#8b30270d);border-color:var(--studio-edge);box-shadow:var(--gel-inset,inset 0 2px 5px #28130c12)}
  .mode-picker button[aria-pressed=true] {
    background:var(--gel-capsule,radial-gradient(ellipse 24% 14% at 30% 15%,#fff,transparent 90%),linear-gradient(175deg,#ffffff48,transparent 57%,#9d233826)),var(--gel-solid,color-mix(in srgb,var(--jelly) 87%,#ff612d));
    color:var(--jelly-ink);border-color:var(--gel-edge,color-mix(in srgb,var(--jelly) 32%,var(--line)));
    box-shadow:var(--gel-plump,inset 0 2px 1px #ffffffc9,inset -1px -3px 4px #8b302738,0 2px 5px #8b30271c);
  }
  .button,.actions button,#extras button,#view-motion .cards button {
    border-color:var(--gel-edge,color-mix(in srgb,var(--jelly) 30%,var(--line)));
    background:var(--gel-lens,linear-gradient(160deg,#ffffff96,transparent 58%,#ed9c7620)),var(--gel-base,color-mix(in srgb,var(--jelly) 8%,var(--paper)));
    box-shadow:var(--gel-quiet,none);
  }
  #extras details[open]>summary {color:var(--accent-label)}
  #extras button.primary,.cs-original-palette-settings fieldset button:first-of-type {
    color:var(--jelly-ink);border-color:var(--gel-edge,color-mix(in srgb,var(--jelly) 38%,var(--line)));
    background:var(--gel-capsule,linear-gradient(175deg,#ffffff50,transparent 54%,#9d233836 86%)),var(--gel-solid,var(--jelly));
    box-shadow:var(--gel-plump,inset 0 2px 1px #ffffffdc,inset -2px -3px 3px #8b302753,0 3px 6px #8b302722);
    border-radius:999px;
  }
  #panel :is(select,textarea,input:not([type=range],[type=checkbox],[type=color],[type=file])) {
    background:var(--gel-well,linear-gradient(180deg,#ffffff75,transparent 65%)),var(--paper);
    border-color:var(--gel-edge,color-mix(in srgb,var(--jelly) 25%,var(--line)));
    box-shadow:var(--gel-inset,inset 0 2px 4px #8b302710,inset 0 1px #ffffff80,0 1px 1px #ffffff40);
  }
  #panel input::file-selector-button {background:var(--gel-lens,linear-gradient(160deg,#ffffffa0,transparent)),var(--gel-base,color-mix(in srgb,var(--jelly) 8%,var(--paper)))}
  .switch {border-color:var(--gel-edge,color-mix(in srgb,var(--jelly) 30%,var(--line)));box-shadow:inset 0 2px 5px var(--gel-depth,#8b302718)}
  .switch::before {background:var(--gel-pearl,linear-gradient(160deg,#fff,#ede6dd));box-shadow:var(--gel-pearl-shadow,inset 0 2px 1px #ffffffdc,inset -1px -2px 2px #8b30272e,0 2px 3px #28130c32);transition:transform var(--gel-spring,220ms ease-out)}
  .switch:checked {background:var(--gel-capsule,linear-gradient(175deg,#ffffff50,transparent 56%,#9d233833)),var(--gel-solid,color-mix(in srgb,var(--jelly) 87%,#ff612d));box-shadow:var(--gel-rim,inset 0 1px #ffffffb8,inset 0 -3px 4px #8b30271b)}
  .scale input::-webkit-slider-thumb {background:radial-gradient(ellipse 35% 23% at 32% 20%,#fff,transparent 100%),var(--gel-capsule,linear-gradient(160deg,#ffffff5c,transparent)),var(--gel-solid,color-mix(in srgb,var(--jelly) 87%,#ff612d));box-shadow:inset 0 2px 1px #ffffffdc,inset -1px -2px 2px #8b302748,0 2px 4px #28130c30}
  #theme-current::before {background:var(--gel-honey,#c47a32);box-shadow:0 0 0 3px var(--gel-halo,#d99a3933)}
}
@media (prefers-reduced-motion:no-preference) {
  #panel:not([data-motion=reduced]) :is(.mode-picker button,.button,.actions button,#extras button,#view-motion .cards button) {
    transition:transform var(--gel-spring,300ms cubic-bezier(.2,1.32,.36,1)),box-shadow 150ms ease,background-color var(--ease),color var(--ease),border-color var(--ease);
  }
  #panel:not([data-motion=reduced]) :is(.mode-picker button,.button,.actions button,#extras button,#view-motion .cards button):hover:not(:disabled) {transform:translateY(-1px)}
  #panel:not([data-motion=reduced]) :is(.mode-picker button,.button,.actions button,#extras button,#view-motion .cards button):active:not(:disabled) {transform:translateY(1px) scale(.985,.955);box-shadow:var(--gel-press,inset 0 2px 4px #28130c20);transition:transform 85ms ease-out,box-shadow 85ms ease-out}
}
@media (max-width:470px) {
  #panel {left:10px;right:10px;width:auto;--gutter:16px;border-radius:18px}
  .tabs {gap:2px}.tabs button{gap:5px}
}
@media (max-width:395px) {
  .tabs .glyph,.panel-footer .glyph {display:none}
  .scale {grid-template-columns:minmax(0,1fr) auto;gap:2px 8px;padding-block:4px}
  .scale input {grid-column:1/-1;grid-row:2}
  .row {gap:7px}
  #extras .stat-grid,#extras .sticker-grid {grid-template-columns:repeat(2,minmax(0,1fr))}
  .essentials .row-label>span {display:block;margin-left:0}
}
@media (max-height:450px) {
  #panel {height:calc(100dvh - 24px);bottom:8px;border-radius:15px}
  .panel-header {padding-block:6px 2px}.brand-icon{width:22px;height:22px}h1{font-size:16px}
  .tabs button {min-height:32px;padding-block:4px}.panel-body{padding-block:8px}.panel-footer{padding-block:2px}
}
@media (max-height:300px) {.panel-footer{display:none}.panel-header{padding-block:3px 0}}
@media (prefers-reduced-motion:no-preference) {
  #panel:not([hidden],[data-motion=reduced]) {animation:studio-open .17s ease-out}
  @keyframes studio-open {from{opacity:0;transform:translateY(5px)} to{opacity:1;transform:none}}
}
#panel[data-motion=reduced] *,#panel[data-motion=reduced] *::before {transition:none!important}
@media (prefers-reduced-motion:reduce) {*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
@media (forced-colors:active) {
  .switch,.scale input {appearance:auto}
  .switch::before {display:none}
  .mode-picker button[aria-pressed=true],.tabs button[aria-selected=true],#view-motion button[aria-pressed=true] {outline:2px solid Highlight;outline-offset:-3px}
}
`;
