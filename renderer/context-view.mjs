// Display only verified native values; unavailable fields are hidden.
const ICONS = {
  system:'<rect x="4" y="3" width="10" height="13" rx="1.5"/><path d="M7 6h4M7 9h4M7 12h2"/>',
  tools:'<path d="M11 3a4 4 0 0 0-5 5l-3 3a2 2 0 0 0 3 3l3-3a4 4 0 0 0 5-5l-3 3-2-2z"/>',
  conversation:'<path d="M3 3h12v9H8l-4 3v-3H3z"/><path d="M6 6h6M6 9h4"/>'
};
export const CONTEXT_CSS = `
.csx-context-card {
  position:fixed;z-index:2147483600;box-sizing:border-box;display:block;pointer-events:auto;
  width:min(362px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;
  background:var(--cs-context-paper,#fffefa);color:var(--cs-ink,#282520);padding:18px 20px;
  border:1px solid var(--cs-line,#ded9d0);border-radius:16px;box-shadow:var(--cs-shadow-menu,0 10px 32px #19140f1c);
  font:13px/1.5 var(--cs-font-ui,system-ui);font-variant-numeric:tabular-nums;overflow-wrap:anywhere;
  --caption:var(--cs-muted,#706960);--usage:var(--cs-action,#ad4c30)
}
.csx-context-card[hidden],.csx-context-card [hidden],.csx-context-progress[data-unknown=true] {display:none!important}
.csx-context-header,.csx-context-part {display:flex;align-items:baseline;justify-content:space-between;gap:5px 10px;flex-wrap:wrap}
.csx-context-header strong {font-size:15px;font-weight:650;letter-spacing:-.01em}
.csx-context-ratio {font-size:13px;font-weight:510;color:var(--caption)}
.csx-context-progress {height:7px;display:flex;overflow:hidden;border-radius:8px;margin-top:12px;background:var(--cs-context-track,#efede7)}
.csx-context-segment {height:100%;flex:none;background:var(--usage)}
.csx-context-segment[data-part=system] {background:var(--cs-purple,#8264ad)}
.csx-context-segment[data-part=tools] {background:var(--cs-info,#386499)}
.csx-context-segment[data-part=conversation] {background:var(--cs-brand,#d97757)}
.csx-context-parts {display:grid;gap:7px;margin-top:13px}
.csx-context-part-label {display:flex;align-items:center;gap:8px;color:var(--caption)}
.csx-context-part svg {width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round}
.csx-context-stats {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px 16px;margin-top:16px;padding-top:13px;border-top:1px solid var(--cs-line-soft,#ebe7df)}
.csx-context-stat {min-width:0}
.csx-context-stat-label {display:block;color:var(--caption);font-size:12px}
.csx-context-stat-value {display:block;font-size:16px;line-height:1.4;font-weight:600;letter-spacing:-.02em;margin-top:3px}
.csx-context-stat:nth-child(odd of :not([hidden])):nth-last-child(1 of :not([hidden])) {display:flex;grid-column:1/-1;justify-content:space-between;align-items:baseline;gap:8px}
.csx-context-stat:nth-child(odd of :not([hidden])):nth-last-child(1 of :not([hidden])) .csx-context-stat-value {font-size:14px;margin:0}
@media(forced-colors:none) {
  .csx-context-card {
    background-image:var(--gel-sheet,linear-gradient(160deg,#ffffff12,transparent 65%)),radial-gradient(ellipse 86% 55% at 100% 0%,var(--gel-mist,#f5a18316),transparent 90%);
    border-color:var(--gel-edge,color-mix(in srgb,var(--cs-jelly,#f5a183) 34%,var(--cs-line,#ded9d0)));
    border-radius:var(--gel-card-radius,19px);
    box-shadow:var(--gel-rim,inset 0 2px 1px #ffffffc7,inset 1px 0 2px #ffffff61,inset -1px -3px 4px #8b30272b,0 0 0 1px #8b30271b),var(--gel-float,0 8px 26px #43201526);
    --caption:var(--cs-muted,#625b53);
  }
  .csx-context-ratio {color:var(--cs-secondary,var(--caption))}
  .csx-context-progress {
    background-image:var(--gel-well,none);
    box-shadow:var(--gel-inset,inset 0 2px 4px #8b302718,inset 0 1px #ffffff62,0 1px 0 #ffffff40);
  }
  .csx-context-segment {box-shadow:inset 0 1px #ffffffa6,inset 0 -2px 3px #57211628,1px 0 1px #ffffff30}
  .csx-context-part-label,.csx-context-stat-label {color:var(--caption)}
  .csx-context-stats {border-color:var(--gel-edge,color-mix(in srgb,var(--cs-jelly,#f5a183) 26%,var(--cs-line-soft,#ebe7df)))}
  .csx-context-stat-value {color:var(--cs-ink,#282520)}
}
@media(prefers-reduced-motion:no-preference) {
  .csx-context-card:not([hidden]) {animation:context-gel-open var(--gel-spring,220ms cubic-bezier(.2,1.28,.4,1))}
  @keyframes context-gel-open {from{opacity:0;scale:.99} to{opacity:1;scale:1}}
}
@media(prefers-reduced-motion:reduce) {.csx-context-segment{transition:none!important}.csx-context-card{animation:none!important}}
@media(forced-colors:active) {
  .csx-context-card {background:Canvas;color:CanvasText;border:1px solid CanvasText;box-shadow:none}
  .csx-context-stats {border-color:CanvasText}
}
`;
const node=(tag,cls,value)=>{const el=document.createElement(tag);el.className=cls;if(value!==undefined)el.textContent=value;return el;};
export function createContextView(){
  const card=node('section','csx-context-card');card.setAttribute('role','dialog');card.setAttribute('aria-label','上下文用量');card.setAttribute('aria-hidden','true');card.hidden=true;
  const header=node('div','csx-context-header'),title=node('strong','', '上下文用量'),ratio=node('span','csx-context-ratio','');header.append(title,ratio);
  const progress=node('div','csx-context-progress');progress.setAttribute('role','progressbar');progress.setAttribute('aria-label','上下文占用');
  const keys=['system','tools','conversation'];
  const segments=[...keys,'used'].map(key=>{const segment=node('span','csx-context-segment');segment.dataset.part=key;progress.append(segment);return segment;});
  const parts=node('div','csx-context-parts'),partValues={},partRows={};parts.hidden=true;
  for(const [key,label] of [['system','系统提示词'],['tools','工具定义'],['conversation','对话消息']]){
    const row=node('div','csx-context-part'),name=node('span','csx-context-part-label');name.innerHTML=`<svg viewBox="0 0 18 18" aria-hidden="true">${ICONS[key]}</svg>`;name.append(document.createTextNode(label));
    const value=node('span','csx-context-part-value','');row.hidden=true;row.append(name,value);parts.append(row);partValues[key]=value;partRows[key]=row;
  }
  const stats=node('div','csx-context-stats'),statValues={},statRows={};stats.hidden=true;
  for(const [key,label] of [['elapsed','总用时'],['ttft','首 token 平均 (TTFT)'],['tps','输出速度 (TPS)'],['cache','缓存命中'],['totalTokens','Token 总用量']]){
    const row=node('div','csx-context-stat'),name=node('span','csx-context-stat-label',label),value=node('span','csx-context-stat-value','');name.title=label;row.hidden=true;row.append(name,value);stats.append(row);statValues[key]=value;statRows[key]=row;
  }
  card.append(header,progress,parts,stats);
  const render=data=>{
    const display=value=>String(value??'').replaceAll('—','').trim();
    const percent=Number.isFinite(data.percent)?Math.min(100,Math.max(0,data.percent)):null;
    const used=display(data.used),limitText=display(data.limit);
    title.textContent=percent===null?'上下文用量':`上下文已用 ${percent}%`;
    ratio.textContent=used&&limitText?`${used} / ${limitText}`:used||limitText;
    progress.dataset.unknown=String(percent===null);
    if(percent===null)progress.removeAttribute('aria-valuenow');else progress.setAttribute('aria-valuenow',String(percent));
    progress.setAttribute('aria-valuemin','0');progress.setAttribute('aria-valuemax','100');
    const numeric=data.breakdown||{},limit=Number(data.limitTokens);
    const complete=percent!==null&&limit>0&&keys.every(key=>Number.isFinite(numeric[key])&&numeric[key]>=0)&&keys.reduce((sum,key)=>sum+numeric[key]/limit*100,0)<=percent;
    for(const [index,key] of keys.entries()){
      const text=display(data[key]);partValues[key].textContent=text;partRows[key].hidden=!text;
      segments[index].style.width=`${complete?Math.min(percent,numeric[key]/limit*100):0}%`;
    }
    parts.hidden=!Object.values(partRows).some(row=>!row.hidden);
    const coloured=complete?keys.reduce((sum,key)=>sum+numeric[key]/limit*100,0):0;segments[3].style.width=`${percent===null?0:Math.max(0,percent-coloured)}%`;
    const usage=data.usage,available=usage?.available||{};
    for(const key of Object.keys(statValues)){const text=display(data[key]);statValues[key].textContent=text;statRows[key].hidden=!text;}
    const tokenText=value=>{if(!Number.isSafeInteger(value)||value<0)return'';if(value>=1e6)return`${(value/1e6).toFixed(3).replace(/0+$/,'').replace(/\.$/,'')}M`;if(value>=1e3)return`${(value/1e3).toFixed(3).replace(/0+$/,'').replace(/\.$/,'')}k`;return String(value);};
    const apiTotal=available.totalTokens?tokenText(usage?.totalTokens):'';
    const total=apiTotal||display(data.totalTokens);
    statValues.totalTokens.textContent=total;statRows.totalTokens.hidden=!total;
    stats.hidden=!Object.values(statRows).some(row=>!row.hidden);
  };
  const reset=()=>render({});
  const detailButton={focus(){},addEventListener(){}};
  return {card,detailButton,render,reset};
}
