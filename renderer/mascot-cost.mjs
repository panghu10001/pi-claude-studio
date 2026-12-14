// Native context-inspector renders turn cost and session total separately.
// Read only its labelled session row, bound through the visible trigger's aria-controls.
import {rendered} from './mascot-signals.mjs';
const SESSION_LABELS=new Set(['会话累计','会话费用','會話累計','會話費用','對話累計','對話費用','Session total','Session cost','Sitzung gesamt','세션 누계','Total de la sesión','Oturum toplamı','Total da sessão','Total de la session']);
const UNAVAILABLE='会话费用暂不可用';
export function parseSessionMoney(text){
 const raw=String(text||'').trim(),qualifier=raw.match(/^[≥≈]/)?.[0]||'';
 let value=raw.slice(qualifier.length).trim();
 const currencies=[...value.matchAll(/US\$|USD|CNY|RMB|\$|¥|￥/g)].map(match=>/US\$|USD|\$/.test(match[0])?'USD':'CNY');
 if(currencies.length!==1)return null;
 value=value.replace(/US\$|USD|CNY|RMB|\$|¥|￥/g,'').replace(/[\s\u00a0\u202f]/g,'');
 if(!/^\d+(?:[.,]\d+)*$/.test(value))return null;
 // Host amounts use localized decimal marks. Accept unambiguous grouping;
 // a lone comma with three trailing digits is ambiguous and stays unknown.
 if(value.includes(',')&&value.includes('.')){
  const decimal=value.lastIndexOf(',')>value.lastIndexOf('.')?',':'.',group=decimal===','?'.':',';
  const [whole,fraction,...rest]=value.split(decimal);
  if(rest.length||!/^\d{1,3}(?:[.,]\d{3})*$/.test(whole)||!/^\d+$/.test(fraction))return null;
  value=whole.split(group).join('')+'.'+fraction;
 }else if(value.includes(',')){
  if(value.split(',').length!==2||value.split(',')[1].length===3)return null;
  value=value.replace(',','.');
 }
 const amount=Number(value);
 return Number.isFinite(amount)&&amount>=0?{amount,currency:currencies[0],qualifier,raw}:null;
}
function nativeSessionFigure({scope,stand,sessionId}){
 if(!sessionId||!scope)return null;
 const roots=[scope,stand?.closest('.composer-stack')||stand].filter(Boolean);
 const triggers=[...new Set(roots.flatMap(root=>[...root.querySelectorAll('.context-inspector-trigger[aria-expanded="true"][aria-controls]')]))].filter(rendered);
 if(triggers.length!==1)return null;
 const inspector=document.getElementById(triggers[0].getAttribute('aria-controls'));
 const adopted=inspector?.getAttribute('data-cs-context-source')==='true';
 if(!inspector?.matches('.context-inspector-popover')||!inspector.isConnected||inspector.hidden||(!adopted&&!rendered(inspector)))return null;
 const owner=inspector.closest('[data-session-pane]');
 if(owner&&owner!==scope)return null;
 const rows=[...inspector.querySelectorAll('.context-inspector-cost > div, .context-inspector-cost > li, .context-inspector-cost > dl > div, .context-inspector-kpis > div, [class*="cost"] > div')];
 const figures=rows.map(row=>{
  const children=[...row.children];
  const label=children.find(node=>SESSION_LABELS.has(String(node.textContent||'').replace(/\s+/g,' ').trim()));
  if(!label)return null;
  const values=children.filter(node=>node!==label&&(parseSessionMoney(node.textContent)||/^(?:…|—|订阅|subscription)$/i.test(node.textContent.trim())));
  return values.length===1?values[0]:null;
 }).filter(Boolean);
 if(figures.length===1)return figures[0];
 // Native layouts also render the label and value as adjacent elements in KPI grids.
 const labels=[...inspector.querySelectorAll('span,dt,div')].filter(node=>SESSION_LABELS.has(String(node.textContent||'').replace(/\s+/g,' ').trim()));
 const adjacent=labels.map(label=>[label.nextElementSibling,label.parentElement?.nextElementSibling].filter(node=>node&&parseSessionMoney(node.textContent))).flat();
 return adjacent.length===1?adjacent[0]:null;
}
export function readNativeSessionCost(context){return parseSessionMoney(nativeSessionFigure(context)?.textContent);}

export function formatSessionCost(reading,rate){
 if(!reading)return{text:'',title:''};
 if(reading.currency==='CNY')return{text:`会话累计 ${reading.qualifier}¥${reading.amount.toFixed(4)}`,title:`来源：PI 原生上下文统计 · ${reading.raw}`};
 const converted=reading.amount*rate?.usdToCny;
 if(!validRate(rate)||!Number.isFinite(converted))return{text:`会话累计 ${reading.qualifier}${reading.currency==='USD'?'$':'¥'}${reading.amount.toFixed(4)}`,title:`PI 原生会话费用 ${reading.raw}；未执行人民币换算。`};
 const amount=reading.qualifier==='≥'?Math.floor(converted*10000)/10000:converted;
 return{text:`会话累计 ${reading.qualifier==='≥'?'≥':'≈'}¥${amount.toFixed(4)}`,title:`来源：PI 原生会话累计 ${reading.raw}；汇率 1 USD = ${rate.usdToCny} CNY，${rate.source}，${rate.asOf}。人民币金额为换算值。`};
}
const validRate=rate=>Number.isFinite(rate?.usdToCny)&&rate.usdToCny>0&&typeof rate.source==='string'&&!!rate.source.trim()&&typeof rate.asOf==='string'&&/^\d{4}-\d{2}-\d{2}/.test(rate.asOf);
const stepDelay=(value,fallback)=>Number.isFinite(value)&&value>=0?Math.max(1,value):fallback;
export function createMascotCost({element,readRate=null,clock=()=>Date.now(),setTimer=setTimeout,clearTimer=clearTimeout,firstDelayMs=1800,showMs=5000,intervalMs=15000}){
 firstDelayMs=Number.isFinite(firstDelayMs)&&firstDelayMs>=0?firstDelayMs:1800;
 showMs=stepDelay(showMs,5000);intervalMs=stepDelay(intervalMs,15000);
 const bubble=document.createElement('span');bubble.className='cs-dsh-mascot-cost';bubble.hidden=true;bubble.setAttribute('aria-hidden','true');element.append(bubble);
 const abort=new AbortController(),listenerSignal=abort.signal,sources=new WeakMap();
 let stopped=false,timer=null,session='',scope=null,enabled=false,open=false,hovering=false,reading=null,rate=null,request=null,sharedSeen=false;
 function paint(){
  const next=formatSessionCost(reading,rate);
  if(bubble.textContent!==next.text)bubble.textContent=next.text;
  bubble.title=next.title;
  bubble.hidden=!next.text||!open;
 }
 function clearCycle(){if(timer!==null){clearTimer(timer);timer=null;}}function closeBubble(){open=false;bubble.hidden=true;}
 function cancel(){request?.abort();request=null;rate=null;hovering=false;clearCycle();closeBubble();reading=null;sharedSeen=false;bubble.textContent='';bubble.removeAttribute('title');}
 function tick(){timer=null;if(stopped||!enabled)return;if(open){if(hovering)return;closeBubble();schedule(intervalMs);}else{paint();if(!reading){schedule(intervalMs);return;}open=true;bubble.hidden=false;if(!hovering)schedule(showMs);}}
 function schedule(delay){clearCycle();timer=setTimer(tick,Math.max(0,delay));}function ensureScheduled(delay){if(!stopped&&enabled&&!(open&&hovering)&&timer===null)schedule(delay);}
 element.addEventListener?.('pointerenter',()=>{if(!stopped&&enabled){hovering=true;if(open)clearCycle();}},{signal:listenerSignal});
 const onLeave=()=>{if(hovering){hovering=false;if(!stopped&&enabled&&open)schedule(showMs);}};element.addEventListener?.('pointerleave',onLeave,{signal:listenerSignal});element.addEventListener?.('pointercancel',onLeave,{signal:listenerSignal});
 function setReading(value){
  reading=value;
  if(value?.currency==='USD'&&typeof readRate==='function'&&!request&&!rate){
   const controller=new AbortController();
   let direct;
   try{direct=readRate({sessionId:session,observedAt:clock(),signal:controller.signal});}catch{}
   if(direct&&typeof direct.then==='function'){
    request=controller;
    const settle=answer=>{if(stopped||request!==controller)return;request=null;rate=validRate(answer)?answer:null;paint();};
    Promise.resolve(direct).then(settle,()=>settle(null));
   }else rate=validRate(direct)?direct:null;
  }
  paint();
 }
 function sync(context){if(stopped)return;const next=context.sessionId||'',nextEnabled=!!context.visible&&!!next;if(session!==next||scope!==context.scope){cancel();session=next;scope=context.scope;enabled=false;}if(!nextEnabled){if(enabled)cancel();enabled=false;return;}if(!enabled){enabled=true;schedule(firstDelayMs);}else ensureScheduled(open?showMs:intervalMs);
  const figure=nativeSessionFigure(context);
  if(!figure)return;
  const raw=figure.textContent.trim(),previous=sources.get(figure);
  if(previous&&previous.raw===raw)return;
  sources.set(figure,{raw});
  if(!sharedSeen)setReading(parseSessionMoney(raw));
 }
 const acceptSharedCost=(detail,raw)=>{if(!enabled||!session||detail?.sessionId!==session||typeof raw!=='string')return;const value=parseSessionMoney(raw);if(value){sharedSeen=true;setReading(value);}};
 const onUsage=event=>{const detail=event.detail||{};acceptSharedCost(detail,detail.usage?.nativeSessionCost);};
 const onNativeCost=event=>{const detail=event.detail||{};acceptSharedCost(detail,detail.value);};
 document.addEventListener('cs:session-usage',onUsage,{signal:listenerSignal});
 document.addEventListener('cs:native-session-cost',onNativeCost,{signal:listenerSignal});
 return{element:bubble,sync,hide(){clearCycle();closeBubble();if(enabled)schedule(intervalMs);},dispose(){stopped=true;abort.abort();cancel();bubble.remove();}};
}
