// Read public rendered PI state only; no React internals, stores or private APIs.
import {visible} from './dom.mjs';
export const IDLE={state:'idle',animation:'idle',priority:1};
const level=(state,animation,priority)=>({state,animation,priority});
const ROW='.message-row.user,.message-row.assistant,.assistant-turn,[data-message-role="user"],[data-message-role="assistant"]';
const ERRORS='.message-error,.turn-outcome-card[data-outcome="failed"],.tool-row.status-error,.tool-row-status.error';
const RUNNING='.tool-row.status-running,.tool-row[data-status="running"],.tool-row[aria-busy="true"]';
export function rendered(node){return visible(node)&&(!node.checkVisibility||node.checkVisibility({checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true}));}
const all=(root,selector)=>root?[...(root.matches?.(selector)?[root]:[]),...root.querySelectorAll(selector)]:[];
const find=(root,selector)=>all(root,selector).find(rendered);
const completed=row=>!!row?.querySelector(':scope > .message-col > .message-actions');
export function createMascotSignals(){
 let identity=null,owner=null,latest=null,run=null,errors=new Map();
 function reset(){identity=null;owner=null;latest=null;run=null;errors=new Map();}
 function read({scope,stand,sessionId}){
  const changed=identity!==sessionId||owner!==scope;
  if(changed){reset();identity=sessionId;owner=scope;}
  if(!scope||find(scope,'[data-transcript-settling="true"],.transcript-settle-veil[aria-busy="true"]')){run=null;return{level:IDLE,moments:[]};}
  const rows=[...scope.querySelectorAll(ROW)].filter(rendered).filter(node=>!node.parentElement?.closest(ROW));
  const tail=rows.at(-1),row=tail&&!tail.matches('.user,[data-message-role="user"]')?tail:null;
  const same=latest===row;
  const stack=stand?.closest('.composer-stack')||stand;
  const roots=[scope,stack].filter(Boolean);
  const complete=completed(row),rowKey=row?.getAttribute('data-minimap-id')||row?.getAttribute('data-message-id')||'';
  const terminal=complete||!!row?.querySelector('.message-error,.turn-outcome-card[data-outcome="failed"],.turn-outcome-card[data-outcome="aborted"],.turn-outcome-card[data-outcome="completed"]');
  const currentNode=node=>!node.closest(ROW)||node.closest(ROW)===row&&!terminal;
  const any=selector=>roots.some(root=>all(root,selector).some(node=>rendered(node)&&currentNode(node)));
  // These status classes are the host's pending-tool contract. A collapsed
  // process still owns running tools; completed and older turns cannot do so.
  const tools=terminal?[]:[...row?.querySelectorAll(RUNNING)||[]];
  // Composer stop is outside [data-session-pane] in PI. Never borrow a
  // sidebar/subagent stop button or a historical row's active process flag.
  const stop=!!find(stack,'.stop-btn')||!!find(scope,'.composer-shell .stop-btn');
  const runtime=all(scope,'.transcript-runtime-status .run-activity-indicator,.transcript-runtime-status .working-indicator,.transcript-runtime-status .planning-state-indicator').find(node=>rendered(node)&&!node.closest(ROW));
  const runtimeLive=!!runtime&&(!terminal||stop);
  const streaming=!!row&&!terminal&&(row.matches('.streaming')||!!find(row,'.is-streaming,[data-streaming="true"],.streaming-text'));
  const active=stop||runtimeLive||streaming||tools.length>0;
  const pending=any('.plan-approval-bar[data-status="pending"],.permission-card,.asktool-card');
  const nowErrors=new Map([...row?.querySelectorAll(ERRORS)||[]].map(node=>[node,(node.textContent||'').trim()]));
  const moments=[];
  // Only a run seen live in this exact DOM row may finish or fail. Loading
  // history, changing session, and replacing a transcript never replay moments.
  const followed=run&&run.row===row&&run.rowKey===rowKey&&run.scope===scope&&run.sessionId===sessionId;
  const freshError=followed&&same&&[...nowErrors].some(([node,text])=>!errors.has(node)||errors.get(node)!==text);
  if(freshError)moments.push('error');
  if(!active&&!pending&&followed){
   if(row&&complete&&!run.complete&&!nowErrors.size&&!row.querySelector('.turn-outcome-card[data-outcome="aborted"]'))moments.push('attention');
   run=null;
  }
  if(active&&!complete){if(!followed)run={row,rowKey,scope,sessionId,complete};}
  latest=row;errors=nowErrors;
  if(pending)return{level:level('notification','notification',7),moments};
  if(!active)return{level:IDLE,moments};
  const phase=runtimeLive?runtime.dataset.phase:'';
  if(phase==='compacting'||any('[data-status="compacting"],.compaction-progress'))return{level:level('sweeping','compacting',6),moments};
  const agents=tools.filter(node=>node.querySelector('.tool-row-icon.is-subagent')||/^(delegate|subagent|子代理)$/i.test((node.dataset.toolName||node.querySelector('.tool-row-name')?.textContent||'').trim())).length;
  if(agents||phase==='waiting-subagents')return{level:level('juggling',agents>=2?'conducting':'music',4),moments};
  const output=!!row&&[...row.querySelectorAll('.prose-chat,.message-content,[data-message-content],.streaming-text')].some(node=>!node.closest('.thinking-prose,.tool-row,.turn-process')&&(node.textContent||'').trim()&&rendered(node));
  if(tools.length||streaming&&output)return{level:level('working',tools.length>=3?'building':tools.length===2?'music':'typing',3),moments};
  return{level:level('thinking','thinking',2),moments};
 }
 return{read,reset,dispose:reset};
}
