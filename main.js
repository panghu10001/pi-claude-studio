"use strict";
const THEME_PREFIX='plugin:local.claude-studio:';
const LOCAL_THEME_IDS=Object.freeze(['claude-light','claude-dark']);
const LOCAL_THEMES=new Set(LOCAL_THEME_IDS);
const RENDERER_CALL_METHODS=Object.freeze(['studio.setTheme','studio.getActiveSession','studio.getSessionUsage']);
const DAY_MS=86400000;
let loaded=false;
async function onLoad(){
 loaded=true;
 try{
  const settings=await pi.plugin.getSettings();
  const appearance=await pi.app.getAppearance();
  const active=[appearance?.theme,appearance?.themeId,appearance?.pluginTheme].find(id=>typeof id==='string'&&id.startsWith(THEME_PREFIX));
  const previous=active?.slice(THEME_PREFIX.length);
  const first=settings?.claudeStudioInitialized!==true;
  // On upgrade only replace a retired theme owned by this plugin.
  if(first || (previous && !LOCAL_THEMES.has(previous))){
   const dark=previous ? previous.endsWith('-dark') : appearance?.base==='dark';
   await pi.app.setTheme(THEME_PREFIX+(dark?'claude-dark':'claude-light'));
   if(first)await pi.plugin.setSettings({...settings,claudeStudioInitialized:true});
  }
 }catch(error){console.warn('[Claude Studio] Initial theme could not be applied:',String(error));}
}
function activeSessionId(snapshot){const id=snapshot?.sessionId??snapshot?.id??snapshot?.session?.id;return typeof id==='string'&&id.length<=256?id:'';}
function safeCount(value,name){if(value===undefined||value===null)return 0;if(typeof value!=='number'||!Number.isSafeInteger(value)||value<0)throw new Error('Invalid usage '+name);return value;}
async function getSessionUsage(args){
 const sessionId=args?.sessionId;
 if(typeof sessionId!=='string'||!sessionId||sessionId.length>256)throw new Error('Invalid sessionId');
 const verify=async()=>{if(!loaded)throw new Error('Plugin is unloaded');if(activeSessionId(await pi.session.getActive())!==sessionId)throw new Error('Session changed or does not match');};
 await verify();
 const now=Date.now(),windowMs=365*DAY_MS,turns=new Map();let pageCount=0,rowCount=0;
 // usage.listTurns accepts at most a 365-day inclusive window; walk backwards by windows and cursor pages.
 for(let toMs=now;toMs>0;){
  const fromMs=Math.max(0,toMs-windowMs),seenCursors=new Set();let cursor;
  do{
   await verify();if(++pageCount>100)throw new Error('Usage page limit exceeded');
   const response=await pi.usage.listTurns({sessionId,fromMs,toMs,cursor,limit:500});await verify();
   const rows=Array.isArray(response)?response:response?.turns??response?.items;
   if(!Array.isArray(rows))throw new Error('Invalid usage response');
   for(const row of rows){
    if(++rowCount>10000)throw new Error('Usage turn limit exceeded');
    const rawId=row?.id??row?.turnId;if((typeof rawId!=='string'&&typeof rawId!=='number')||String(rawId)==='')throw new Error('Usage turn has no stable id');
    const id=String(rawId);if(!turns.has(id))turns.set(id,row);
   }
   const next=response?.nextCursor??response?.cursorNext;
   if(next==null||next==='')break;
   if(typeof next!=='string'||seenCursors.has(next))throw new Error('Repeated or invalid usage cursor');
   seenCursors.add(next);cursor=next;
  }while(true);
  if(fromMs===0)break;
  toMs=fromMs; // Adjacent inclusive windows may repeat the boundary turn; stable IDs deduplicate it.
 }
 await verify();
 const available={inputTokens:true,outputTokens:true,cacheReadTokens:true,cacheWriteTokens:true,reasoningTokens:true,totalTokens:true};
 let inputTokens=0,outputTokens=0,cacheReadTokens=0,cacheWriteTokens=0,reasoningTokens=0,totalTokens=0;
 const sums={inputTokens:0,outputTokens:0,cacheReadTokens:0,cacheWriteTokens:0,reasoningTokens:0,totalTokens:0};
 let costTotal=0,costCurrency=null,costStatus='reported',costComplete=turns.size>0;
 for(const row of turns.values()){
  const usage=row?.usage??row?.tokenUsage??row;
  const field=(...names)=>{for(const name of names)if(Object.hasOwn(usage,name))return{present:true,value:safeCount(usage[name],name)};return{present:false,value:0};};
  const input=field('inputTokens','input'),output=field('outputTokens','output'),read=field('cacheReadTokens','cacheRead'),write=field('cacheWriteTokens','cacheWrite'),reasoning=field('reasoningTokens','reasoning'),total=field('totalTokens');
  const values={inputTokens:input,outputTokens:output,cacheReadTokens:read,cacheWriteTokens:write,reasoningTokens:reasoning,totalTokens:total.present?total:{present:input.present&&output.present&&read.present&&write.present,value:input.value+output.value+read.value+write.value+(reasoning.present?reasoning.value:0)}};
  for(const key of Object.keys(sums)){const item=values[key];available[key]&&=item.present;const sum=sums[key]+item.value;if(!Number.isSafeInteger(sum))throw new Error('Usage total exceeds safe integer');sums[key]=sum;}
  const cost=usage.cost??row.cost,currency=cost?.currency??usage.currency??row.currency,status=usage.costStatus??row.costStatus;
  if(!cost||typeof cost.total!=='number'||!Number.isFinite(cost.total)||cost.total<0||!['USD','CNY'].includes(currency)||!['reported','estimated'].includes(status))costComplete=false;
  else if(costCurrency&&costCurrency!==currency)costComplete=false;
  else{costCurrency=currency;costTotal+=cost.total;if(!Number.isFinite(costTotal))throw new Error('Usage cost exceeds numeric range');if(status==='estimated')costStatus='estimated';}
 }
 ({inputTokens,outputTokens,cacheReadTokens,cacheWriteTokens,reasoningTokens,totalTokens}=sums);
 const billedInputTokens=inputTokens+cacheReadTokens+cacheWriteTokens,cacheKnown=available.inputTokens&&available.cacheReadTokens&&available.cacheWriteTokens;
 if(turns.size===0)for(const key of Object.keys(available))available[key]=false;
 return{sessionId,turns:turns.size,inputTokens,outputTokens,cacheReadTokens,cacheWriteTokens,reasoningTokens,totalTokens,billedInputTokens,cacheHitRatio:cacheKnown&&billedInputTokens?cacheReadTokens/billedInputTokens*100:null,available,cost:costComplete?{total:costTotal,currency:costCurrency,status:costStatus}:null};
}
async function onRendererCall(method,args){
 if(!loaded)throw new Error('Plugin is unloaded');
 if(method==='studio.getActiveSession'){const snapshot=await pi.session.getActive();if(!loaded)throw new Error('Plugin is unloaded');return{sessionId:activeSessionId(snapshot)};}
 if(method==='studio.getSessionUsage')return getSessionUsage(args);
 if(method!=='studio.setTheme')throw new Error('Unsupported renderer call');
 const themeId=args?.themeId;if(!LOCAL_THEMES.has(themeId))throw new Error('Unknown Claude Studio theme');
 await pi.app.setTheme(THEME_PREFIX+themeId);return{ok:true,themeId};
}
async function onUnload(){loaded=false;}
module.exports={onLoad,onUnload,onRendererCall,rendererCallMethods:RENDERER_CALL_METHODS,localThemeIds:LOCAL_THEME_IDS};
