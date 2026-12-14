// PI lifecycle adapter for DSH caret measurement (MIT, Nwflower 2026).
import {caretMeasurePlain,caretMeasureRich,caretClipToField,noteMeasuredFamily,noteFacesLoaded} from './caret-measure.mjs';
export function mountCaret(options={}) {
 let active=null,disposed=false;
 function sync(){if(disposed)return;if(options.readPrefs?.().caretMotion==='off'){active?.dispose();active=null;}else{active??=mountActiveCaret(options);active.sync();}}
 sync();return{sync,dispose(){disposed=true;active?.dispose();active=null;}};
}
function mountActiveCaret({readPrefs=()=>({})}={}) {
 const abort=new AbortController(),signal=abort.signal;
 const home=document.createElement('div');home.dataset.csCaretHome='';home.setAttribute('aria-hidden','true');
 const bar=document.createElement('span');bar.dataset.csCaretLayer='';bar.hidden=true;home.append(bar);document.body.append(home);
 const style=document.createElement('style');style.textContent=`
 [data-cs-caret-owned]{caret-color:transparent!important}
 [data-cs-caret-layer]{position:fixed;left:0;top:0;width:2px;pointer-events:none;z-index:1000;transform-origin:0 0}
 [data-cs-caret-layer][hidden]{display:none!important}
 `;document.head.append(style);
 let surface=null,frame=null,stopped=false,endKeyed=false,last=null,blink=null,contextObservers=new Map();
 const media=matchMedia('(prefers-reduced-motion: reduce)');
 function hide(){surface?.removeAttribute('data-cs-caret-owned');surface=null;bar.hidden=true;last=null;blink?.cancel();blink=null;}
 function contextCardVisible(){
  const visit=root=>{
   for(const card of root.querySelectorAll?.('.csx-context-card')??[]){
    if(card.hidden||card.getAttribute('aria-hidden')==='true'||!card.getClientRects().length)continue;
    const style=getComputedStyle(card);if(style.display!=='none'&&style.visibility!=='hidden')return true;
   }
   for(const node of root.querySelectorAll?.('*')??[])if(node.shadowRoot&&visit(node.shadowRoot))return true;
   return false;
  };
  return visit(document);
 }
 function watchContextRoot(root){
  if(contextObservers.has(root))return;
  const contextObserver=new MutationObserver(()=>{watchContextRoots();sync();});contextObservers.set(root,contextObserver);
  contextObserver.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','aria-hidden','style','class']});
 }
 function watchContextRoots(){
  const visit=root=>{watchContextRoot(root);for(const node of root.querySelectorAll?.('*')??[])if(node.shadowRoot)visit(node.shadowRoot);};
  visit(document);
 }
 function find(){
  const node=document.activeElement;
  if(!(node instanceof HTMLElement)||!node.closest('.composer-shell')||node.closest('.monaco-editor,.cm-editor'))return null;
  if(node instanceof HTMLTextAreaElement)return node.disabled||node.readOnly?null:node;
  return node.isContentEditable?node:null;
 }
 function draw(){
  frame=null;if(stopped)return;
  const prefs=readPrefs(),input=find();
  if(prefs.caretMotion==='off'||contextCardVisible()||document.hidden||!document.hasFocus()||!input||!input.getClientRects().length||input.closest('[hidden],[inert],[aria-hidden="true"]')){hide();return;}
  if(surface!==input){hide();surface=input;endKeyed=false;}
  let measured;
  try {
   noteMeasuredFamily(input);
   if(input instanceof HTMLTextAreaElement){if(input.selectionStart!==input.selectionEnd){hide();return;}measured=caretMeasurePlain(input,endKeyed,home);}
   else {const selection=getSelection();if(!selection?.isCollapsed||!selection.rangeCount||!input.contains(selection.anchorNode)){hide();return;}measured=caretMeasureRich(input,selection.getRangeAt(0),home);}
   if(!measured){hide();return;}
   const field=measured.field||input.getBoundingClientRect();
   const box=caretClipToField(input,field,measured.box);
   if(!box||box.left<field.left||box.left>field.right||![box.left,box.top,box.height].every(Number.isFinite)){hide();return;}
   const computed=getComputedStyle(input),native=computed.caretColor;
   if(!input.hasAttribute('data-cs-caret-owned'))bar.style.backgroundColor=native==='auto'||native==='rgba(0, 0, 0, 0)'?computed.color:native;
   const reduced=prefs.motion==='reduced'||prefs.motion!=='full'&&media.matches;
   const spot=`${box.left},${box.top},${box.height}`;
   bar.style.transition=last===null||reduced?'none':'transform 80ms ease';
   bar.style.height=`${box.height}px`;bar.style.transform=`translate(${box.left}px,${box.top}px)`;
   bar.hidden=false;
   if(reduced){blink?.cancel();blink=null;}
   else if(last!==spot||!blink){blink?.cancel();blink=bar.animate([{opacity:1,offset:0},{opacity:0,offset:.5},{opacity:0,offset:1}],{duration:1000,iterations:Infinity,easing:'step-end'});}
   last=spot;input.setAttribute('data-cs-caret-owned','');
  }catch {hide();}
 }
 function sync(){if(!stopped&&frame===null)frame=requestAnimationFrame(draw);}
 for(const type of ['input','selectionchange','compositionupdate','compositionend','focusin','focusout','pointerup','pointerover','pointerout','click','keyup','scroll'])document.addEventListener(type,sync,{signal,capture:true,passive:true});
 document.addEventListener('keydown',event=>{endKeyed=event.key==='End';sync();},{signal,capture:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();else sync();},{signal});
 window.addEventListener('blur',hide,{signal});window.addEventListener('focus',sync,{signal});window.addEventListener('resize',sync,{signal});media.addEventListener('change',sync,{signal});
 document.fonts?.addEventListener('loadingdone',event=>{if(noteFacesLoaded(event.fontfaces))sync();},{signal});
 const observer=new MutationObserver(records=>{watchContextRoots();if(records.some(record=>!home.contains(record.target)&&record.target!==bar&&record.attributeName!=='data-cs-caret-owned'))sync();});
 observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden','data-session-pane','data-visible']});
 const resize=new ResizeObserver(sync);resize.observe(document.documentElement);
 watchContextRoots();sync();return {sync,dispose(){stopped=true;abort.abort();observer.disconnect();resize.disconnect();for(const contextObserver of contextObservers.values())contextObserver.disconnect();contextObservers.clear();if(frame!==null)cancelAnimationFrame(frame);hide();home.remove();style.remove();}};
}
