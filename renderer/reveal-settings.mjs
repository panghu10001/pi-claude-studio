// Adapted from Nwflower/dsh-claude-style chat-reveal.settings.ts,
// use-preview-step.ts and settings-cards.css (MIT; renderer/reveal/LICENSE.txt).
export function mountRevealSettings({container,store}) {
  const box=document.createElement('section');box.className='cs-reveal-settings';
  const style=document.createElement('style');style.textContent=`
.cs-reveal-settings .cards{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.cs-reveal-settings button{min-height:64px;padding:14px 12px;border:1px solid var(--line);border-radius:10px;background:var(--paper);color:var(--muted)}
.cs-reveal-settings button[aria-pressed="true"]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.cs-reveal-settings .sample{display:block;font-size:14px;line-height:24px;white-space:nowrap}
.cs-reveal-settings .piece{opacity:0}.cs-reveal-settings .piece[data-in]{opacity:1}
.cs-reveal-settings [data-fade] .piece[data-in]{animation:cs-reveal-preview-in 240ms ease-out both}
@keyframes cs-reveal-preview-in{from{opacity:0}to{opacity:1}}
.cs-reveal-settings[data-reduced] button{opacity:.72}
.cs-reveal-settings[data-reduced] .piece{opacity:1;animation:none!important}
.cs-reveal-settings[data-reduced] [data-fade] .piece:nth-last-child(1){opacity:.2}
.cs-reveal-settings[data-reduced] [data-fade] .piece:nth-last-child(2){opacity:.4}
.cs-reveal-settings[data-reduced] [data-fade] .piece:nth-last-child(3){opacity:.6}
.cs-reveal-settings[data-reduced] [data-fade] .piece:nth-last-child(4){opacity:.8}`;
  const title=document.createElement('h3');title.textContent='新文字淡入';
  const cards=document.createElement('div');cards.className='cards';cards.setAttribute('role','group');cards.setAttribute('aria-label','新文字淡入');
  const pieces=[],buttons=[];const abort=new AbortController();
  for(const [value,label] of [['on','淡入'],['off','直接出现']]) {
    const button=document.createElement('button');button.type='button';button.dataset.value=value;if(value==='on')button.dataset.fade='';
    const caption=document.createElement('span');caption.textContent=label;const sample=document.createElement('span');sample.className='sample';sample.setAttribute('aria-hidden','true');
    for(const character of Array.from('新到的字先淡后实')){const piece=document.createElement('span');piece.className='piece';piece.textContent=character;sample.append(piece);}
    pieces.push([...sample.children]);buttons.push(button);button.append(caption,sample);button.addEventListener('click',()=>store.set({chatReveal:value}),{signal:abort.signal});cards.append(button);
  }
  const note=document.createElement('p');note.className='hint';note.textContent='减少动态效果时不生效';note.hidden=true;box.append(style,title,cards,note);container.append(box);
  const media=matchMedia('(prefers-reduced-motion: reduce)');let timer=null,step=0,disposed=false;
  const count=pieces[0].length,gap=Math.max(1,Math.round(Math.round(4000*.45)/count)),steps=count+Math.max(0,Math.round((4000-Math.round(4000*.45))/gap));
  const draw=()=>{for(const sample of pieces)sample.forEach((piece,index)=>piece.toggleAttribute('data-in',index<Math.min(step,count)));};
  const stop=()=>{if(timer!==null)clearInterval(timer);timer=null;};
  const sync=()=>{
    if(disposed)return;const prefs=store.getSnapshot(),reduced=prefs.motion==='reduced'||(prefs.motion!=='full'&&media.matches);
    box.toggleAttribute('data-reduced',reduced);if(note.hidden!==!reduced)note.hidden=!reduced;for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.value===prefs.chatReveal));
    const visible=box.getClientRects().length>0&&!document.hidden;
    if(reduced||!visible){stop();return;}if(timer!==null)return;step=0;draw();timer=setInterval(()=>{if(document.hidden)return;step=step+1>=steps?0:step+1;draw();},gap);
  };
  const observer=new MutationObserver(sync);observer.observe(container.getRootNode(),{subtree:true,attributes:true,attributeFilter:['hidden']});
  const unsubscribe=store.subscribe(sync);media.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);sync();
  return {sync,dispose(){if(disposed)return;disposed=true;stop();observer.disconnect();unsubscribe();abort.abort();media.removeEventListener('change',sync);document.removeEventListener('visibilitychange',sync);box.remove();}};
}
