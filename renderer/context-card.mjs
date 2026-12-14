import { visible, pane, domSessionId } from './dom.mjs';
import { createContextView, CONTEXT_CSS } from './context-view.mjs';
import { parseSessionMoney } from './mascot-cost.mjs';
import { publishSessionCost } from './session-usage.mjs';
import { trackSession } from './session.mjs';
import { readSessionUsage } from './session-usage.mjs';
const EMPTY={source:'等待上下文数据',scope:'总用时按会话；TPS 按本次回复。'}
const compact=value=>String(value||'').replace(/\s+/g,' ').trim();
export function tokenNumber(value) { const match=/([\d,.]+)\s*([kKmM]?)/.exec(value||'');return match?Number(match[1].replaceAll(',',''))*({k:1000,m:1000000}[match[2].toLowerCase()]||1):null; }
export function nativePanel(trigger) {
  if(!trigger)return null;
  const id=trigger.getAttribute('aria-controls'),controlled=id&&document.getElementById(id);
  if(controlled?.matches('.context-inspector-popover'))return controlled;
  // The host portals before positioning (.is-open) and may publish ARIA in a
  // later render. Only an unambiguous public context panel may be adopted.
  const others=[...document.querySelectorAll('.context-inspector-trigger')].filter(node=>node!==trigger);
  const panels=[...document.querySelectorAll('.context-inspector-popover')].filter(panel=>!panel.hidden&&!others.some(node=>panel.id&&node.getAttribute('aria-controls')===panel.id));
  return panels.length===1?panels[0]:null;
}
export function readNativeContext(trigger) {
  const panel=nativePanel(trigger),data={...EMPTY};
  const label=compact(trigger?.getAttribute('aria-label'));
  const usage= /^(?:上下文(剩余|剩餘|已用)\s*([\d.]+)%|([\d.]+)% context (remaining|used))(?:[,，]|$)/i.exec(label);
  const reported=Number(usage?.[2]??usage?.[3]);
  if(reported>=0&&reported<=100)data.percent=/^(?:剩余|剩餘|remaining)$/i.test(usage[1]??usage[4])?100-reported:reported;
  if(!panel)return data;
  data.source='PI 原生上下文';
  const windowLine=compact(panel.querySelector('.context-inspector-window > strong')?.textContent);
  const pair=/([\d,.]+\s*[KM]?)\s*\/\s*((?:≈\s*)?[\d,.]+\s*[KM]?)/i.exec(windowLine);
  if(pair){data.used=pair[1];data.limit=pair[2];if(!pair[2].includes('≈'))data.limitTokens=tokenNumber(pair[2]);}
  const percent=/(\d+(?:\.\d+)?)\s*%/.exec(compact(panel.querySelector('.context-inspector-window-percent')?.textContent));
  if(percent)data.percent=Number(percent[1]);
  else if(pair&&data.limitTokens>0)data.percent=Math.round(tokenNumber(pair[1])/data.limitTokens*100);
  const nativeDetails=[],seenDetails=new Set();
  const addDetail=(label,value)=>{label=compact(label);value=compact(value);if(!label||!value||/^(?:—|…)$/.test(value))return;const key=`${label}\0${value}`;if(seenDetails.has(key)||nativeDetails.length>=12)return;seenDetails.add(key);nativeDetails.push({label,value});};
  for(const row of panel.querySelectorAll('.context-inspector-summary-row')){
    if(!/^(?:模型用量|provider usage)$/i.test(compact(row.querySelector('strong')?.textContent)))continue;
    for(const item of row.querySelectorAll('.context-inspector-summary-values span')){
      const text=compact(item.textContent),match=/^(缓存命中率|cache hit(?: rate)?)\s*([\d.]+\s*%)$/i.exec(text);if(match)data.cache=match[2];
      const detail=/^(.+?)\s+([\d,.]+\s*[KM]?(?:\s+tokens?)?)$/i.exec(text);if(detail&&!/^(?:缓存命中率|cache hit(?: rate)?)$/i.test(detail[1]))addDetail(detail[1],detail[2]);
    }
  }
  if(nativeDetails.length)data.nativeDetails=nativeDetails;
  const fields=[
    ['elapsed',/(?:会话总耗时|总用时|总耗时|会话时长|total session time|session time)/i],
    ['tps',/(?:生成速度|generation speed|TPS|输出速度|每秒输出)/i],
    ['ttft',/(?:TTFT|首\s*token\s*(?:平均|耗时|延迟)|平均首\s*token|average\s+(?:time to first token|TTFT))/i],
    ['turnCost',/^(?:本轮费用|turn cost)$/i],['sessionCost',/^(?:会话累计|会话费用|會話累計|會話費用|對話累計|對話費用|session total|session cost)$/i]
  ];
  const readMetric=(label,value)=>{
    if(!label||!value||/^(?:—|…|暂不可用|unavailable)$/i.test(value))return;
    for(const [key,pattern] of fields)if(data[key]===undefined&&pattern.test(label)){
      data[key]=key==='tps'?value.replace(/tokens?\s*\/\s*s/i,'tok/s'):value;
      return;
    }
  };
  for(const row of panel.querySelectorAll('.context-inspector-kpis > div,.context-inspector-kpis .kpi')){
    readMetric(compact(row.querySelector('.label,span')?.textContent),compact(row.querySelector('.value,strong')?.textContent));
  }
  for(const row of panel.querySelectorAll('.context-inspector-summary-row')){
    const label=compact(row.querySelector('strong')?.textContent),value=compact(row.querySelector('.context-inspector-summary-values')?.textContent);
    readMetric(label,value);
    if(/^(?:Token\s*(?:总用量|总量)|总\s*Token\s*(?:用量|数)|total tokens)$/i.test(label)&&/^[\d,.]+\s*[KM]?(?:\s+tokens?)?$/i.test(value))data.totalTokens=value;
    if(/^(?:模型用量|provider usage)$/i.test(label)){
      for(const item of row.querySelectorAll('.context-inspector-summary-values span')){
        const match=/^(缓存命中率|cache hit(?: rate)?)\s*([\d.]+\s*%)$/i.exec(compact(item.textContent));if(match)data.cache=match[2];
      }
    }
    for(const [key,pattern] of [['networkTime',/^(?:网络请求耗时|network request)$/i],['responseTime',/^(?:模型响应耗时|model response)$/i],['toolTime',/^(?:工具调用耗时|tool calls)$/i]])if(value&&pattern.test(label))data[key]=value;
    for(const [key,pattern] of [['system',/^(?:系统提示词|system prompt)$/i],['tools',/^(?:工具定义|tool definitions)$/i],['conversation',/^(?:对话消息|conversation messages)$/i]]){
      if(pattern.test(label)&&value){data[key]=value;if(/^[\d,.]+\s*[KM]?\s*(?:tokens?)?$/i.test(value)){data.breakdown||={};data.breakdown[key]=tokenNumber(value);}}
    }
  }
  const costRows=[...panel.querySelectorAll('.context-inspector-cost > div,.context-inspector-cost > li,.context-inspector-cost > dl > div,.context-inspector-kpis > div,.context-inspector-kpis .context-inspector-cost-row')];
  for(const row of costRows){const children=[...row.children],label=children.find(node=>/^(?:会话累计|会话费用|對話累計|對話費用|Session total|Session cost)$/i.test(compact(node.textContent)));if(!label)continue;const value=children.find(node=>node!==label&&parseSessionMoney(node.textContent));if(value){data.sessionCost=compact(value.textContent);break;}}
  data.scope='总用时按会话；TPS 按本次回复。';
  return data;
}
export function mountContextCard({shadow,pi}) {
  const abort=new AbortController(),signal=abort.signal;
  let anchor=null,sourcePanel=null,panelState=null,hideTimer=null,refreshTimer=null,opening=false,disposed=false,session='',currentPane=null,signature='',modality='pointer',pointerInside=false,awaitingSource=false;
  let activeSessionId=domSessionId(),usageData=null,usageSession='',usageRefreshTimer=null,lastUsageRefresh=0;
  const pendingClose=new Map();
  const css=document.createElement('style');css.textContent=CONTEXT_CSS;shadow.append(css);
  // Preserve the host's inline positioning/opacity; inert and pointer-events
  // keep its measuring surface out of both focus and hit testing.
  const nativeStyle=document.createElement('style');nativeStyle.textContent='.context-inspector-popover[data-cs-context-source="true"]{opacity:0!important;pointer-events:none!important}';document.head.append(nativeStyle);
  const view=createContextView(),{card,detailButton}=view;shadow.append(card);
  const clearHide=()=>{cancelAnimationFrame(hideTimer);hideTimer=null;};
  function applyUsage(data){const usage=usageSession===activeSessionId?usageData:null;if(usage){data.usage=usage;if(Number.isFinite(usage.cacheHitRatio))data.cache=`${Math.round(usage.cacheHitRatio)}%`;}return data;}
  async function refreshUsage(id=activeSessionId,force=false){
    if(disposed||!id||document.hidden||Date.now()-lastUsageRefresh<2500)return;
    lastUsageRefresh=Date.now();
    const value=await readSessionUsage(pi,id,{force});
    if(disposed||!value||id!==activeSessionId||domSessionId()&&domSessionId()!==id)return;
    usageData=value;usageSession=id;
    if(anchor)refresh();else view.render(applyUsage({...EMPTY}));
  }
  const stopSession=trackSession(pi,id=>{activeSessionId=id;usageData=null;usageSession=id;if(id)void refreshUsage(id,true);});
  const usageObserver=new MutationObserver(records=>{
    if(!activeSessionId||document.hidden||Date.now()-lastUsageRefresh<2500)return;
    const ended=records.some(record=>record.type==='attributes'&&(record.target.matches?.('.assistant-turn,.message-row,.tool-row')||record.attributeName==='data-status')||record.type==='childList'&&[...record.addedNodes].some(node=>node.nodeType===1&&(node.matches?.('.message-actions,.turn-outcome-card[data-outcome],.message-error')||node.querySelector?.('.message-actions,.turn-outcome-card[data-outcome],.message-error'))));
    if(ended){clearTimeout(usageRefreshTimer);usageRefreshTimer=setTimeout(()=>void refreshUsage(activeSessionId,true),900);}
  });
  usageObserver.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','data-status','data-streaming']});
  const usageHeartbeat=setInterval(()=>{if(!document.hidden)void refreshUsage(activeSessionId,false);},15000);
  if(activeSessionId)void refreshUsage(activeSessionId,true);
  const nativeClick=target=>{opening=true;try{target.click();}finally{opening=false;}};
  function restorePanel(){
    if(sourcePanel){
      sourcePanel.inert=panelState.inert;
      for(const [name,value] of Object.entries(panelState.attributes)){if(value===null)sourcePanel.removeAttribute(name);else sourcePanel.setAttribute(name,value);}
    }
    sourcePanel=null;panelState=null;
  }
  function closePending(){
    for(const [target] of pendingClose){
      if(target===anchor||!target.isConnected){pendingClose.delete(target);continue;}
      if(target.getAttribute('aria-expanded')==='true'||nativePanel(target)){pendingClose.delete(target);nativeClick(target);}
    }
    if(disposed&&!pendingClose.size)observer.disconnect();
  }
  function hide(){
    const focused=shadow.activeElement||document.activeElement,target=anchor,waiting=awaitingSource;
    clearHide();clearTimeout(refreshTimer);refreshTimer=null;signature='';pointerInside=false;awaitingSource=false;
    card.hidden=true;card.setAttribute('aria-hidden','true');view.reset();
    anchor=null;target?.removeAttribute('data-cs-context-hover');
    const hasPanel=!!sourcePanel?.isConnected||!!nativePanel(target);restorePanel();
    if(target?.isConnected&&(target.getAttribute('aria-expanded')==='true'||hasPanel)){
      nativeClick(target);
      // A host click may focus its button. Preserve the next Tab destination.
      if(focused?.isConnected&&!card.contains(focused)&&focused!==target)focused.focus({preventScroll:true});
    }else if(target?.isConnected&&waiting)pendingClose.set(target,{session,pane:currentPane});
  }
  function position(){
    if(card.hidden)return;
    if(!visible(anchor)){hide();return;}
    const a=anchor.getBoundingClientRect(),pad=12,gap=10;
    if(a.bottom<=0||a.top>=window.innerHeight){hide();return;}
    const above=Math.max(0,a.top-pad-gap),below=Math.max(0,window.innerHeight-a.bottom-pad-gap);
    card.style.maxHeight=`${Math.max(above,below)}px`;
    const b=card.getBoundingClientRect();
    card.style.left=`${Math.max(pad,Math.min(a.right-b.width,window.innerWidth-b.width-pad))}px`;
    card.style.top=`${Math.max(pad,above>=below?a.top-b.height-gap:a.bottom+gap)}px`;
  }
  function requestSource(){
    if(!anchor||awaitingSource||nativePanel(anchor)||anchor.getAttribute('aria-expanded')==='true')return;
    awaitingSource=true;nativeClick(anchor);
  }
  function refresh(){
    clearTimeout(refreshTimer);refreshTimer=null;if(disposed||!anchor)return;
    if(!visible(anchor)||domSessionId()!==session||pane()!==currentPane){hide();return;}
    let panel=nativePanel(anchor);
    if(sourcePanel!==panel){restorePanel();awaitingSource=false;}
    // A host outside-capture handler installed before us can close the portal
    // on a shadow-card click. Reopen its source without dismissing the card.
    if(!panel){requestSource();panel=nativePanel(anchor);}
    if(panel&&sourcePanel!==panel){
      sourcePanel=panel;awaitingSource=false;
      panelState={inert:panel.inert,attributes:Object.fromEntries(['aria-hidden','inert','data-cs-context-source'].map(name=>[name,panel.getAttribute(name)]))};
      const focused=document.activeElement;
      if(panel.contains(focused)){opening=true;try{anchor.focus({preventScroll:true});}finally{opening=false;}}
      panel.setAttribute('data-cs-context-source','true');panel.setAttribute('aria-hidden','true');panel.inert=true;
    }
    const data=applyUsage(readNativeContext(anchor)),next=JSON.stringify(data);
    if(signature!==next){
      signature=next;view.render(data);
      // Public DOM readings only. Absent measurements remain absent, including
      // costs; consumers must match sessionId before using an event.
      document.dispatchEvent(new CustomEvent('cs:context-metrics',{detail:{sessionId:domSessionId(),...data}}));
      if(data.sessionCost){publishSessionCost(pi,domSessionId(),data.sessionCost);document.dispatchEvent(new CustomEvent('cs:native-session-cost',{detail:{sessionId:domSessionId(),value:data.sessionCost}}));}
    }
    position();
  }
  function show(target){
    if(!visible(target)||disposed)return;
    if(target!==anchor){
      hide();anchor=target;session=domSessionId();currentPane=pane();
      if(session&&session!==activeSessionId){activeSessionId=session;usageData=null;usageSession=session;lastUsageRefresh=0;void refreshUsage(session,true);}
      const pending=pendingClose.get(target);pendingClose.delete(target);
      if(pending){
        // Reentry resumes the same pending request; a new session cancels it
        // through the public toggle before requesting fresh source data.
        if(pending.session===session&&pending.pane===currentPane)awaitingSource=true;
        else nativeClick(target);
      }
    }
    clearHide();target.setAttribute('data-cs-context-hover','true');
    // Every entry takes ownership, including already-open / already-focused
    // native dialogs. Ownership is independent of how the host was opened.
    requestSource();card.hidden=false;card.setAttribute('aria-hidden','false');refresh();
    if(anchor&&!refreshTimer)refreshTimer=setTimeout(refresh,50);
  }
  const trigger=target=>target instanceof Element?target.closest('.context-inspector-trigger[aria-haspopup="dialog"]'):null;
  const focusInside=()=>card.contains(shadow.activeElement)||document.activeElement===anchor;
  const containsPointer=event=>{
    if(event.composedPath().includes(card)||anchor?.contains(event.target))return true;
    if(!anchor||card.hidden)return false;
    // Keep the positioning gap traversable without delaying exits elsewhere.
    // Shadow DOM retargets card events, so use the composed path above and
    // geometry only for the narrow bridge between the two surfaces.
    const a=anchor.getBoundingClientRect(),b=card.getBoundingClientRect();
    const top=a.bottom<=b.top?a.bottom:b.bottom,bottom=a.bottom<=b.top?b.top:a.top;
    return event.clientX>=Math.max(a.left,b.left)&&event.clientX<=Math.min(a.right,b.right)&&event.clientY>=top&&event.clientY<=bottom;
  };
  const scheduleHide=()=>{
    // Wait only until the next frame so focus transfers and pointer entry into
    // the shadow card can settle before deciding whether to close.
    if(hideTimer!==null)return;
    hideTimer=requestAnimationFrame(()=>{hideTimer=null;if(modality==='keyboard'?!focusInside():!pointerInside)hide();});
  };
  const leaveWindow=()=>{if(!anchor)return;modality='pointer';pointerInside=false;hide();};
  document.addEventListener('pointerover',event=>{const target=trigger(event.target);if(target){modality='pointer';show(target);pointerInside=anchor===target;}},{signal});
  document.addEventListener('pointerout',event=>{
    if(anchor&&anchor.contains(event.target)&&!anchor.contains(event.relatedTarget)){pointerInside=false;scheduleHide();}
  },{signal});
  document.addEventListener('focusin',event=>{const target=trigger(event.target);if(target&&!opening&&modality==='keyboard')show(target);},{signal});
  document.addEventListener('focusout',event=>{if(anchor&&anchor.contains(event.target))scheduleHide();},{signal});
  window.addEventListener('pointerdown',event=>{
    modality='pointer';if(!anchor)return;
    pointerInside=containsPointer(event);
    if(event.composedPath().includes(card)){event.stopImmediatePropagation();refresh();return;}
    if(!pointerInside)hide();
  },{capture:true,signal});
  window.addEventListener('pointermove',event=>{
    modality='pointer';if(!anchor||card.hidden)return;
    pointerInside=containsPointer(event);
    if(pointerInside)clearHide();else scheduleHide();
  },{capture:true,passive:true,signal});
  window.addEventListener('pointerleave',leaveWindow,{signal});
  document.addEventListener('pointerleave',leaveWindow,{signal});
  window.addEventListener('pointerout',event=>{if(event.relatedTarget===null)leaveWindow();},{signal});
  window.addEventListener('blur',leaveWindow,{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)leaveWindow();},{signal});
  window.addEventListener('click',event=>{
    if(opening)return;
    const target=trigger(event.target);if(!target)return;
    event.preventDefault();event.stopImmediatePropagation();show(target);
  },{capture:true,signal});
  window.addEventListener('keydown',event=>{
    modality='keyboard';if(card.hidden)return;
    if(event.key==='Escape'){
      event.preventDefault();event.stopImmediatePropagation();const target=anchor;hide();
      opening=true;try{target?.focus({preventScroll:true});}finally{opening=false;}
    }else if(event.key==='Tab'&&!event.shiftKey&&event.target===anchor){event.preventDefault();detailButton.focus();}
    else if(event.key==='Tab'&&event.shiftKey&&shadow.activeElement===detailButton){
      event.preventDefault();opening=true;try{anchor?.focus({preventScroll:true});}finally{opening=false;}
    }
  },{capture:true,signal});
  card.addEventListener('pointerenter',()=>{modality='pointer';pointerInside=true;clearHide();},{signal});
  card.addEventListener('pointerleave',()=>{pointerInside=false;scheduleHide();},{signal});
  card.addEventListener('focusin',()=>{if(modality==='keyboard')clearHide();},{signal});
  card.addEventListener('focusout',scheduleHide,{signal});
  detailButton.addEventListener('click',()=>{position();if(modality==='pointer'&&!pointerInside)scheduleHide();},{signal});
  window.addEventListener('resize',position,{signal});window.addEventListener('scroll',position,{capture:true,passive:true,signal});
  const observer=new MutationObserver(()=>{
    closePending();
    if(anchor){
      // Adopt/restore a replaced portal in the mutation microtask, before paint.
      const panel=nativePanel(anchor);
      if(panel!==sourcePanel||domSessionId()!==session||pane()!==currentPane)refresh();
      else if(!refreshTimer)refreshTimer=setTimeout(refresh,50);
    }
  });
  observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','inert','aria-hidden','aria-expanded','aria-controls','data-visible','data-session-pane','data-session-switching','class','style']});
  return {hide,dispose(){
    if(disposed)return;hide();disposed=true;abort.abort();stopSession();usageObserver.disconnect();clearInterval(usageHeartbeat);clearTimeout(usageRefreshTimer);if(!pendingClose.size)observer.disconnect();
    // An in-flight portal may appear after teardown; the observer closes it
    // once using the same public trigger, with no hidden source left behind.
    if(pendingClose.size)setTimeout(()=>{closePending();pendingClose.clear();observer.disconnect();},1500);
    card.remove();css.remove();nativeStyle.remove();
  }};
}
