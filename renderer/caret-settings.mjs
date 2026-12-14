// Adapted from Nwflower/dsh-claude-style caret.settings.ts / caret.css (MIT).
// See renderer/vendor/dsh-LICENSE.txt. Original sample, timing and edge table retained.
export function mountCaretSettings({container,store}) {
  const box=document.createElement('section');box.className='cs-caret-settings';
  const style=document.createElement('style');style.textContent=`
.cs-caret-settings .cards{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.cs-caret-settings button{min-height:64px;padding:14px 12px;border:1px solid var(--line);border-radius:10px;background:var(--paper);color:var(--muted)}
.cs-caret-settings button[aria-pressed="true"]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.cs-caret-settings .sample{position:relative;display:inline-block;font-size:14px;line-height:24px;white-space:nowrap}
.cs-caret-settings .text{padding-left:6px}.cs-caret-settings .piece{visibility:hidden}.cs-caret-settings .piece[data-in]{visibility:visible}
.cs-caret-settings .bar{position:absolute;top:3px;bottom:3px;left:0;width:2px;border-radius:1px;background:currentColor;transform:translateX(var(--cs-preview-caret-x,0px));animation:cs-preview-caret-blink 1000ms step-end infinite}
.cs-caret-settings .bar[data-typing]{animation:none}.cs-caret-settings [data-value="typing"] .bar{transition:transform 80ms ease}
@keyframes cs-preview-caret-blink{0%,49.999%{opacity:1}50%,100%{opacity:0}}
.cs-caret-settings[data-reduced] button{opacity:.72}.cs-caret-settings[data-reduced] .piece{visibility:visible}
.cs-caret-settings[data-reduced] .bar{animation:none;transform:none;transition:none;left:auto;right:0}
.cs-caret-settings[data-reduced] [data-value="typing"] .bar::before{content:"";position:absolute;top:0;bottom:0;right:100%;width:18px;background:linear-gradient(to left,currentColor,transparent);opacity:.35}`;
  const title=document.createElement('h3');title.textContent='光标动画';
  const cards=document.createElement('div');cards.className='cards';cards.setAttribute('role','group');cards.setAttribute('aria-label','光标动画');
  const samples=[],buttons=[],bars=[];const abort=new AbortController();
  for(const [value,label] of [['typing','跟随滑动'],['off','直接跳到']]) {
    const button=document.createElement('button');button.type='button';button.dataset.value=value;
    const caption=document.createElement('div');caption.textContent=label;const sample=document.createElement('span');sample.className='sample';sample.setAttribute('aria-hidden','true');const line=document.createElement('span');line.className='text';
    for(const character of Array.from('Hello World!')){const piece=document.createElement('span');piece.className='piece';piece.textContent=character;line.append(piece);}
    const bar=document.createElement('span');bar.className='bar';samples.push(line);buttons.push(button);bars.push(bar);sample.append(line,bar);button.append(caption,sample);button.addEventListener('click',()=>store.set({caretMotion:value}),{signal:abort.signal});cards.append(button);
  }
  const note=document.createElement('p');note.className='hint';note.textContent='减少动态效果时不生效';note.hidden=true;box.append(style,title,cards,note);container.append(box);
  const media=matchMedia('(prefers-reduced-motion: reduce)');let timer=null,step=0,disposed=false,edges=[0];
  const count=samples[0].children.length,gap=Math.max(1,Math.round(2000/count)),steps=count+Math.max(0,Math.round(2000/gap));
  const draw=()=>{const shown=Math.min(step,count);for(const sample of samples)[...sample.children].forEach((piece,index)=>piece.toggleAttribute('data-in',index<shown));for(const bar of bars)bar.toggleAttribute('data-typing',shown<count);box.style.setProperty('--cs-preview-caret-x',`${edges[shown]??0}px`);};
  const measure=()=>{if(disposed||!box.getClientRects().length)return;const line=samples[0],left=line.getBoundingClientRect().left;edges=[0,...[...line.children].map(piece=>piece.getBoundingClientRect().right-left)];draw();};
  const stop=()=>{if(timer!==null)clearInterval(timer);timer=null;};
  const sync=()=>{
    if(disposed)return;const prefs=store.getSnapshot(),reduced=prefs.motion==='reduced'||(prefs.motion!=='full'&&media.matches);
    box.toggleAttribute('data-reduced',reduced);if(note.hidden!==!reduced)note.hidden=!reduced;for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.value===prefs.caretMotion));
    if(reduced||!box.getClientRects().length||document.hidden){stop();return;}if(timer!==null)return;step=0;measure();timer=setInterval(()=>{if(document.hidden)return;step=step+1>=steps?0:step+1;draw();},gap);
  };
  const observer=new MutationObserver(sync);observer.observe(container.getRootNode(),{subtree:true,attributes:true,attributeFilter:['hidden']});
  const resize=new ResizeObserver(measure);resize.observe(samples[0]);const unsubscribe=store.subscribe(sync);
  media.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);document.fonts?.addEventListener('loadingdone',measure);sync();
  return {sync,dispose(){if(disposed)return;disposed=true;stop();observer.disconnect();resize.disconnect();unsubscribe();abort.abort();media.removeEventListener('change',sync);document.removeEventListener('visibilitychange',sync);document.fonts?.removeEventListener('loadingdone',measure);box.remove();}};
}
