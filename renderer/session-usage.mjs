const readers=new WeakMap();
const TTL_MS=8000;
function readerFor(pi){let state=readers.get(pi);if(!state){state={sessions:new Map()};readers.set(pi,state);}return state;}
/** Read the currently selected session's cumulative usage through our main-process allowlist. */
export function readSessionUsage(pi,sessionId,{force=false}={}){
 if(!pi||typeof pi.dispatch!=='function'||typeof sessionId!=='string'||!sessionId)return Promise.resolve(null);
 const state=readerFor(pi),now=Date.now(),cached=state.sessions.get(sessionId);
 if(cached?.pending)return cached.pending;
 if(!force&&cached?.value&&now-cached.at<TTL_MS)return Promise.resolve(cached.value);
 const entry=cached||{value:null,at:0,pending:null};
 const request=Promise.resolve().then(()=>pi.dispatch('plugin.call',{method:'studio.getSessionUsage',args:{sessionId}})).then(value=>{
  if(!value||value.sessionId!==sessionId||!Number.isSafeInteger(value.turns)||value.turns<0)return null;
  entry.value=value;entry.at=Date.now();
  if(typeof document!=='undefined')document.dispatchEvent(new CustomEvent('cs:session-usage',{detail:{sessionId,usage:value}}));
  return value;
 }).catch(()=>entry.value).finally(()=>{if(entry.pending===request)entry.pending=null;});
 entry.pending=request;state.sessions.set(sessionId,entry);
 return request;
}
export function forgetSessionUsage(pi,sessionId){const state=pi&&readers.get(pi);if(state&&typeof sessionId==='string')state.sessions.delete(sessionId);}
export function publishSessionCost(pi,sessionId,raw){
 if(typeof sessionId!=='string'||!sessionId||typeof raw!=='string')return;
 const state=pi&&readers.get(pi);if(!state)return;
 const entry=state.sessions.get(sessionId)||{value:{sessionId,turns:0,available:{}},at:0,pending:null};
 entry.value={...(entry.value||{}),sessionId,nativeSessionCost:raw};state.sessions.set(sessionId,entry);
 if(typeof document!=='undefined')document.dispatchEvent(new CustomEvent('cs:session-usage',{detail:{sessionId,usage:entry.value}}));
}
