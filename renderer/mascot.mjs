// DSH crab player adapted for PI. Copyright (c) 2026 Nwflower (stage rules, MIT).
// Character artwork has separate terms; see NOTICE.md and vendor/dsh-LICENSE.txt.
import sheets from './mascot-assets.mjs';
import {freshStage,decideStage,finishStage,takeMoment,switchSettles,nextDecisionAt} from './mascot-stage.mjs';
import {pane,visible,domSessionId} from './dom.mjs';
import {createMascotSignals,IDLE} from './mascot-signals.mjs';
import {createMascotCost} from './mascot-cost.mjs';
const EXTRAS=['idle-look','idle-wave','idle-laptop'];
export function createMascotController({readLevel,render,playMs,allowed=()=>true,clock=()=>Date.now(),random=Math.random,setTimer=setTimeout,clearTimer=clearTimeout}){
 let stage=freshStage(clock()),timer=null,disposed=false,paused=false;
 function step(){
  if(disposed||paused)return;
  const now=clock();stage.level=readLevel();
  if(stage.current?.mode==='once'&&!stage.current.done&&now-stage.current.start>=playMs(stage.current.key)){stage.current.done=true;finishStage(stage,stage.current.key,now,random);}
  const pick=decideStage(stage,now,stage.level,{extras:EXTRAS,extrasAllowed:allowed(),random});
  const switching=!stage.current||pick.key!==stage.current.key||stage.reaction?.fresh;
  const settled=switchSettles(stage,pick,now);
  if(switching&&settled){stage.current={...pick,start:now};if(stage.reaction?.key===pick.key)stage.reaction.fresh=false;render(pick);}
  clearTimer(timer);timer=null;
  const next=nextDecisionAt(stage,now,switching&&!settled,playMs);
  if(next!==Infinity)timer=setTimer(step,Math.max(1,next-now));
 }
 return {step,get stage(){return stage;},activity(){stage.quietSince=clock();if(stage.asleep){stage.asleep=false;stage.waking=allowed();step();}},moment(name){takeMoment(stage,name,clock());step();},react(key,mode='once'){stage.reaction={key,mode,fresh:true};step();},releaseReaction(){stage.reaction=null;step();},pause(){paused=true;clearTimer(timer);timer=null;},resume(){if(paused){paused=false;step();}},reset(){clearTimer(timer);stage=freshStage(clock());step();},dispose(){disposed=true;clearTimer(timer);}};
}
export function mountMascot(options){
 let active=null,disposed=false;
 function sync(){if(disposed)return;const p=options.readPrefs();if(!options.onActivate&&(p.petVisible===false||p.mascot==='off')){active?.dispose();active=null;}else{active??=mountActiveMascot(options);active.sync();}}
 sync();return{sync,get controller(){return active?.controller;},dispose(){disposed=true;active?.dispose();active=null;}};
}
function mountActiveMascot({readPrefs,onActivate,readCostRate}){
 const abort=new AbortController(),signal=abort.signal,signals=createMascotSignals();
 let stopped=false,anchor=null,marked=false,lastSession=null,lastPane=null,hostLevel=IDLE,animation=null,current=null,refreshTimer=null,press=null,clicks=[];
 const element=document.createElement('span');element.className='cs-dsh-mascot';if(!onActivate)element.setAttribute('aria-hidden','true');
 const sprite=document.createElement('span'),strip=document.createElement('span'),hit=document.createElement('span');sprite.className='cs-dsh-mascot-sprite';strip.className='cs-dsh-mascot-strip';hit.className='cs-dsh-mascot-hit';sprite.setAttribute('aria-hidden','true');sprite.append(strip);element.append(sprite,hit);
 if(onActivate){hit.setAttribute('role','button');hit.tabIndex=0;hit.setAttribute('aria-label','打开 Claude 工作台');hit.title='打开 Claude 工作台';hit.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();if(!event.repeat)onActivate();}},{signal});}
 const style=document.createElement('style');style.textContent=`
 [data-cs-mascot-anchor]{position:relative}.cs-dsh-mascot{position:absolute;left:100%;top:50%;width:104px;height:72px;pointer-events:none;z-index:1;transform-origin:72px 56px;transform:translate(calc(var(--cs-pet-center) - 72px),-56px) scale(var(--cs-pet-scale))}.cs-dsh-mascot[hidden]{display:none!important}
 .cs-dsh-mascot[data-side="left"]{left:0}
 .cs-dsh-mascot[data-side="below"]{left:50%;top:calc(100% + 17px)}
 [data-cs-pet-space]{margin-bottom:34px}
 .cs-dsh-mascot[data-side="left"] .cs-dsh-mascot-cost{left:48px;right:auto}
 .cs-dsh-mascot[data-side="below"] .cs-dsh-mascot-cost{left:72px;right:auto;transform:translateX(-50%)}
 .cs-dsh-mascot:not(:hover,:focus-within) .cs-dsh-mascot-cost{visibility:hidden}
 .cs-dsh-mascot:is(:hover,:focus-within) .cs-dsh-mascot-cost[hidden]:not(:empty){display:block!important}
 .cs-dsh-mascot-sprite{position:absolute;left:calc(var(--x)*2px);top:calc(var(--y)*2px);width:calc(var(--w)*2px);height:calc(var(--h)*2px);overflow:hidden}
 .cs-dsh-mascot-strip{position:relative;display:block;width:calc(var(--w)*16px);height:calc(var(--sheet-h)*2px);background:var(--sheet) no-repeat 0 0/100% 100%;image-rendering:pixelated}
 .cs-dsh-mascot-strip::after{content:'';position:absolute;inset:0;background:var(--cs-muted,#91888a);mask:var(--mask) no-repeat 0 0/100% 100%;image-rendering:pixelated}
 .cs-dsh-mascot-hit{position:absolute;left:48px;top:40px;width:48px;height:32px;pointer-events:auto;touch-action:none}
 .cs-dsh-mascot-hit[role="button"]{cursor:pointer;border-radius:4px}.cs-dsh-mascot-hit:focus-visible{outline:2px solid var(--cs-action,#c66140);outline-offset:3px}
 .cs-dsh-mascot-cost{position:absolute;right:0;bottom:76px;max-width:min(280px,70vw);width:max-content;padding:6px 11px;border:1px solid var(--cs-line,#ded6cf);border-radius:11px 11px 3px 11px;background:var(--cs-raised,#faf9f5);color:var(--cs-ink,#302b29);font:500 12px/1.5 var(--cs-font-ui,system-ui,sans-serif);font-variant-numeric:tabular-nums;box-shadow:var(--cs-shadow-menu,0 2px 8px #0002);pointer-events:none}.cs-dsh-mascot-cost[hidden]{display:none!important}
 `;document.head.append(style);
 // Visibility settings belonged to the retired dock. A mascot that is the
 // workbench entrance stays animated; explicit motion choices still apply.
 const reduced=()=>{const prefs=readPrefs();return prefs.petMotion===false||prefs.motion==='reduced'||prefs.motion!=='full'&&matchMedia('(prefers-reduced-motion: reduce)').matches;};
 const offset=(s,index)=>`translate(${-index%8*s.box[2]*2}px,${-Math.floor(index/8)*s.box[3]*2}px)`;
 function play(pick){
  current=pick;animation?.cancel();animation=null;
  const s=sheets[pick.key];if(!s)return;
  const [x,y,w,h]=s.box;
  for(const [key,value]of Object.entries({x,y,w,h,'sheet-h':h*Math.ceil(s.frames/8),sheet:`url("${s.body}")`,mask:`url("${s.ink}")`}))element.style.setProperty('--'+key,String(value));
  element.dataset.animation=pick.key;
  if(reduced()){strip.style.transform=offset(s,s.still);return;}
  strip.style.transform='';
  const frames=Array.from({length:s.frames},(_,i)=>({offset:i/s.frames,transform:offset(s,i),easing:'steps(1)'}));
  frames.push({offset:1,transform:offset(s,pick.mode==='loop'?0:s.frames-1)});
  animation=strip.animate(frames,{duration:s.frames*80,iterations:pick.mode==='loop'?Infinity:1,fill:'forwards'});
  if(document.hidden)animation.pause();
 }
 const controller=createMascotController({readLevel:()=>hostLevel,render:play,playMs:key=>sheets[key].frames*80,allowed:()=>!reduced()&&!document.hidden&&!element.hidden});
 const cost=createMascotCost({element,readRate:readCostRate});
 // Center the actual click target in the free gutter, not above the editor.
 // Keep the sprite's transparent animation canvas out of hit testing.
 function place(){
  if(!anchor||stopped)return;
  const box=anchor.getBoundingClientRect();
  const bounds=anchor.closest('.chat-surface,.main-pane')?.getBoundingClientRect();
  const right=Math.min(innerWidth,bounds?.right??innerWidth)-box.right;
  const left=box.left-Math.max(0,bounds?.left??0);
  const gap=Math.max(left,right);
  const side=gap<31?'below':right>=left-.5?'right':'left';
  const scale=side==='below' ? .6 : Math.min(.86,(gap-6)/48);
  const center=side==='below'?0:(side==='right'?1:-1)*Math.min(36,gap/2);
  if(element.dataset.side!==side)element.dataset.side=side;
  element.style.setProperty('--cs-pet-center',center+'px');
  element.style.setProperty('--cs-pet-scale',String(scale));
  anchor.toggleAttribute('data-cs-pet-space',side==='below');
 }
 const resize=new ResizeObserver(place);
 function release(){
  resize.disconnect();anchor?.removeAttribute('data-cs-pet-space');
  element.remove();if(marked)anchor?.removeAttribute('data-cs-mascot-anchor');anchor=null;marked=false;animation?.cancel();animation=null;current=null;
 }
 // PI keeps the dock beside .session-panes, outside [data-session-pane].
 // Only the unique visible host dock may bridge that boundary; scheduled editors
 // also use .composer-shell and must never become the conversation's stand.
 function standVisible(node){
  if(!visible(node)||!node.checkVisibility({checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true}))return false;
  const rect=node.getBoundingClientRect();return rect.width>0&&rect.height>0;
 }
 function findStand(){
  const prefs=readPrefs(),scope=pane();
  if(!onActivate&&(prefs.petVisible===false||prefs.mascot==='off'))return null;
  if([...document.querySelectorAll('.session-switching,[data-session-switching="true"]')].some(standVisible))return null;
  const panes=[...document.querySelectorAll('[data-session-pane]')].filter(standVisible);
  const surfaces=[...document.querySelectorAll('.chat-surface,.main-pane')].filter(standVisible);
  const outer=surfaces.filter(node=>!surfaces.some(other=>other!==node&&other.contains(node)));
  if(panes.length>1||outer.length>1)return null;
  const candidates=root=>[...root.querySelectorAll('.composer-shell')].filter(node=>!node.matches('.scheduled-instruction-shell')&&standVisible(node));
  const local=scope?candidates(scope):[];
  if(local.length>1)return null;
  let stand=local[0];
  if(!stand){
   const surface=scope?.closest('.chat-surface,.main-pane');
   const docks=[...document.querySelectorAll('.composer-dock > .composer-stack > .composer-shell')].filter(node=>{
    const owner=node.closest('[data-session-pane]');
    return !node.matches('.scheduled-instruction-shell')&&standVisible(node)&&(!owner||owner===scope||scope?.contains(owner))&&(!surface||surface.contains(node));
   });
   if(docks.length>1)return null;
   stand=docks[0];
  }
  // Approval-only layouts remain scoped to the selected pane.
  stand??=scope?[...scope.querySelectorAll('.permission-card,.asktool-card,.plan-approval-bar')].find(standVisible):null;
  if(!stand)return null;
  const dock=stand.closest('.composer-dock');
  const home=dock?dock.matches('[data-composer-dock="home"],.composer-dock-home'):!scope?.querySelector('.assistant-turn,.message-row,[data-message-role]');
  return !onActivate&&prefs.mascotScope==='home'&&!home?null:stand;
 }
 function sync(){
  if(stopped)return;
  const next=findStand(),session=domSessionId(),scope=pane(),moved=next!==anchor;
  if(moved){release();anchor=next;if(anchor){marked=getComputedStyle(anchor).position==='static';if(marked)anchor.setAttribute('data-cs-mascot-anchor','');anchor.append(element);}}
  element.hidden=!anchor;
  if(anchor){if(moved){resize.observe(anchor);const surface=anchor.closest('.chat-surface,.main-pane');if(surface)resize.observe(surface);}place();}
  cost.sync({scope,stand:anchor,sessionId:session,visible:!!anchor&&!document.hidden});
  if(!anchor||document.hidden){signals.reset();hostLevel=IDLE;lastSession=null;lastPane=null;press=null;controller.pause();animation?.pause();return;}
  const reading=signals.read({scope,stand:anchor,sessionId:session});hostLevel=reading.level;
  if(moved||session!==lastSession||scope!==lastPane){lastSession=session;lastPane=scope;clicks=[];press=null;controller.reset();}
  controller.resume();
  for(const moment of reading.moments)controller.moment(moment);
  controller.step();
  if(current&&!!animation===reduced())play(current);
  if(animation?.playState==='paused')animation.play();
 }
 const queue=()=>{if(!stopped&&!refreshTimer)refreshTimer=setTimeout(()=>{refreshTimer=null;sync();},100);};
 const observer=new MutationObserver(records=>{if(records.some(r=>!element.contains(r.target)))queue();});
 observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['data-status','data-phase','data-streaming','aria-expanded','aria-controls','aria-busy','data-visible','data-session-pane','data-session-switching','data-transcript-settling','hidden','inert','aria-hidden','class','style']});
 const activity=()=>controller.activity();for(const name of ['pointermove','keydown','pointerdown'])document.addEventListener(name,activity,{signal,passive:true});
 document.addEventListener('visibilitychange',queue,{signal});window.addEventListener('resize',queue,{signal});
 const media=matchMedia('(prefers-reduced-motion: reduce)');media.addEventListener('change',queue,{signal});
 hit.addEventListener('pointerdown',event=>{if(event.button!==0||event.isPrimary===false)return;event.preventDefault();event.stopPropagation();cost.hide();press={id:event.pointerId,x:event.clientX,y:event.clientY,lifted:false};hit.setPointerCapture(event.pointerId);},{signal});
 hit.addEventListener('pointermove',event=>{if(press&&press.id===event.pointerId&&!press.lifted&&Math.hypot(event.clientX-press.x,event.clientY-press.y)>=4){press.lifted=true;controller.react('drag','loop');}},{signal});
 const finish=event=>{if(!press||press.id!==event.pointerId)return;event.stopPropagation();const lifted=press.lifted||Math.hypot(event.clientX-press.x,event.clientY-press.y)>=4;press=null;if(hit.hasPointerCapture(event.pointerId))hit.releasePointerCapture(event.pointerId);if(lifted||event.type!=='pointerup'){controller.releaseReaction();return;}const now=Date.now();if(clicks.length&&now-clicks.at(-1)>450)clicks=[];clicks.push(now);const rect=hit.getBoundingClientRect();if(clicks.length>=4){clicks=[];controller.react('tickle');}else controller.react(event.clientX-rect.left<rect.width/2?'poke-left':'poke-right');onActivate?.();};
 hit.addEventListener('pointerup',finish,{signal});hit.addEventListener('pointercancel',finish,{signal});hit.addEventListener('lostpointercapture',()=>{if(press){press=null;controller.releaseReaction();}},{signal});hit.addEventListener('click',event=>{event.stopPropagation();if(event.detail===0)onActivate?.();},{signal});
 const heartbeat=setInterval(queue,2000);
 const api={sync,controller,dispose(){if(stopped)return;stopped=true;abort.abort();observer.disconnect();clearTimeout(refreshTimer);clearInterval(heartbeat);signals.dispose();cost.dispose();controller.dispose();release();style.remove();}};
 try{sync();return api;}catch(error){api.dispose();throw error;}
}
