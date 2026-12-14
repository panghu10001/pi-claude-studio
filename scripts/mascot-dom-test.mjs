// Independent mascot integration fixture. Uses public host CSS, never imports studio/context.
// PLAYWRIGHT_MODULE=.../playwright-core/index.mjs; BROWSER_EXE optionally overrides Edge.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const scratch=process.env.PI_SCRATCH_DIR;
if(!scratch)throw Error('PI_SCRATCH_DIR must point to the session scratch directory');
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE||path.join(scratch,'browser-tests/node_modules/playwright-core/index.mjs')).href);
const hostCss=await fs.readFile(process.env.PI_HOST_CSS);
const fixture=`<!doctype html><html data-theme="light"><head><meta charset="utf-8"><link rel="stylesheet" href="/host.css"><link rel="stylesheet" href="/themes/claude-light.css"><style>
html,body{margin:0;width:100%;height:100%;background:#faf9f5}#arena{position:relative;width:100%;height:100%}.chat-surface,.main-pane{position:relative;width:100%;height:100%;min-height:500px}.session-panes{flex:1;min-height:0}.session-pane{min-height:300px}.thread-scroll{padding:36px}.composer-input{min-height:72px}.home-main-content{width:100%;height:100%;padding-top:220px}.home-composer-wrap{padding:24px}.composer-toolbar{height:36px}.css-hidden{visibility:hidden}.opacity-hidden{opacity:0}.cv-hidden{content-visibility:hidden}[hidden]{display:none!important}
</style></head><body><div id="arena"></div><div id="test-plugin"></div><script type="module">
const {mountMascot}=await import('/renderer/mascot.mjs');
window.sheets=(await import('/renderer/mascot-assets.mjs')).default;
window.dom=await import('/renderer/dom.mjs');
window.costModule=await import('/renderer/mascot-cost.mjs');window.signalsModule=await import('/renderer/mascot-signals.mjs');
window.shadow=document.querySelector('#test-plugin').attachShadow({mode:'open'});shadow.innerHTML='<div id="dock" data-state="idle"></div>';
window.prefs={mascot:'crab',mascotScope:'all',motion:'full'};
window.activeObservers=new Set();window.activeIntervals=new Set();
const Observer=window.MutationObserver;window.MutationObserver=class extends Observer{observe(...args){activeObservers.add(this);return super.observe(...args)}disconnect(){activeObservers.delete(this);return super.disconnect()}};
const interval=window.setInterval,clear=window.clearInterval;window.setInterval=(...args)=>{const id=interval(...args);activeIntervals.add(id);return id};window.clearInterval=id=>{activeIntervals.delete(id);clear(id)};
window.entry=false;window.activations=0;window.mount=()=>window.mascot=mountMascot({shadow,readPrefs:()=>prefs,...window.entry?{onActivate:()=>window.activations++}:{}});
window.scene=html=>{window.mascot?.dispose();document.querySelector('#arena').innerHTML=html;mount()};window.ready=true;
</script></body></html>`;
const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost');if(url.pathname==='/'){res.setHeader('Content-Type','text/html');return res.end(fixture)}
 if(url.pathname==='/host.css'){res.setHeader('Content-Type','text/css');return res.end(hostCss)}
 const target=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(!target.startsWith(root+path.sep))throw Error('outside root');
 res.setHeader('Content-Type',target.endsWith('.mjs')?'text/javascript':target.endsWith('.css')?'text/css':'application/octet-stream');res.end(await fs.readFile(target));
}catch{res.statusCode=404;res.end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;const checks=[],errors=[];
const check=(condition,label)=>{assert.ok(condition,label);checks.push(label)};
const shell=(id='actual',extra='')=>`<div id="${id}" class="composer-shell ${extra}"><div class="composer-input" contenteditable="true">Message PI</div><div class="composer-toolbar">Composer</div></div>`;
const dock=(id='actual',variant='docked',extra='')=>`<div class="composer-dock composer-dock-${variant} ${extra}" data-composer-dock="${variant}"><div class="composer-stack">${shell(id)}</div></div>`;
const pane=(id='s1',attrs='',composer='')=>`<div class="session-pane" data-session-pane="${id}" data-visible="true" ${attrs}><div class="thread-scroll"><div class="assistant-turn">Answer ${id}</div></div>${composer}</div>`;
const conversation=(extra='')=>`<div class="chat-surface"><div class="session-panes">${pane()}${extra}</div>${dock()}</div>`;
try{
 browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
 const page=await browser.newPage({viewport:{width:1280,height:900}});page.on('pageerror',error=>errors.push(error.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>window.ready);
 const scene=html=>page.evaluate(html=>window.scene(html),html);
 const parent=async(id,label)=>{await page.waitForFunction(id=>document.querySelector('.cs-dsh-mascot')?.parentElement.id===id,id,{timeout:4000});check(await page.locator('.cs-dsh-mascot').count()===1,label)};
 const absent=async label=>{await page.waitForFunction(()=>!document.querySelector('.cs-dsh-mascot'),null,{timeout:4000});check(true,label)};
 await scene(conversation());await parent('actual','host sibling dock outside selected session pane mounts');
 check(await page.evaluate(()=>!dom.pane().contains(document.querySelector('#actual'))),'fixture reproduces real pane boundary');
 check(await page.evaluate(()=>dom.pane().querySelector('.composer-shell,.permission-card,.asktool-card,.plan-approval-bar')===null),'previous pane-only selector has no stand in the real host shape');
 const geometry=await page.evaluate(()=>{const stand=document.querySelector('#actual'),pet=stand.querySelector('.cs-dsh-mascot'),sprite=pet.querySelector('.cs-dsh-mascot-sprite'),hit=pet.querySelector('.cs-dsh-mascot-hit'),r=sprite.getBoundingClientRect(),h=hit.getBoundingClientRect();return{standPosition:getComputedStyle(stand).position,isolation:getComputedStyle(stand).isolation,overflow:getComputedStyle(stand).overflow,stackPointer:getComputedStyle(stand.parentElement).pointerEvents,rect:{x:r.x,y:r.y,width:r.width,height:r.height},within:r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,hit:document.elementFromPoint(h.x+10,h.y+10)===hit}});
 check(geometry.standPosition==='relative'&&geometry.isolation==='isolate'&&geometry.stackPointer==='auto','public host CSS position, isolation and pointer boundary loaded');
 check(geometry.within&&geometry.rect.width>0&&geometry.rect.height>0&&geometry.hit,'sprite inside viewport and actual hit target unobscured');
 const above=async selector=>page.waitForFunction(s=>{
  const bar=document.querySelector(s).getBoundingClientRect();
  const hit=document.querySelector('.cs-dsh-mascot-hit').getBoundingClientRect();
  return Math.abs(bar.top-hit.bottom-4)<1 && hit.right<bar.right && hit.left>bar.left+bar.width/2 && hit.top>=0;
 },selector,{timeout:3500});
 await above('#actual');
 await page.evaluate(()=>{
  const shell=document.querySelector('#actual');
  shell.insertAdjacentHTML('beforebegin','<button id="test-task" style="height:38px">Task</button>');
  document.querySelector('#test-task').onclick=()=>window.taskClicked=true;
 });
 for(const width of [1280,580,920]){
  await page.setViewportSize({width,height:900});
  await page.evaluate(async()=>{await Promise.allSettled(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished));mascot.sync()});
  const clear=await page.evaluate(()=>{
   const rect=s=>document.querySelector(s).getBoundingClientRect();
   const hit=rect('.cs-dsh-mascot-hit');
   return ['#actual','#test-task','.composer-toolbar'].every(s=>{const r=rect(s);return hit.left>=r.right||hit.right<=r.left||hit.top>=r.bottom||hit.bottom<=r.top})&&hit.left>=0&&hit.right<=innerWidth&&hit.bottom<=innerHeight;
  });
  check(clear,`crab hit target clears editor, toolbar and task at ${width}px`);
  await above('#test-task');
  await page.locator('#test-task').evaluate(e=>e.style.height='140px');
  await above('#test-task');
  await page.locator('#test-task').evaluate(e=>e.insertAdjacentHTML('beforebegin','<button class="plan-approval-bar" id="test-approval">确认计划</button>'));
  await above('#test-approval');
  await page.locator('#test-approval').evaluate(e=>e.remove());
  await page.locator('#test-task').evaluate(e=>e.style.height='38px');
  await above('#test-task');
  check(true,`crab tracks top of expanded, stacked and collapsed rows at ${width}px`);
  await page.locator('#test-task').click({position:{x:(await page.locator('#test-task').boundingBox()).width-18,y:28}});
  check(await page.evaluate(()=>{const ok=window.taskClicked;window.taskClicked=false;return ok}),`task right edge clickable at ${width}px`);
 }
 await page.evaluate(()=>document.querySelector('#test-task').remove());
 await above('#actual');
 await page.setViewportSize({width:1280,height:900});
 const assets=await page.evaluate(async()=>{const result=[];for(const [key,s]of Object.entries(sheets)){for(const kind of ['body','ink']){const image=new Image();image.src=s[kind];await image.decode();if(image.naturalWidth!==s.box[2]*8||image.naturalHeight!==s.box[3]*Math.ceil(s.frames/8))throw Error(key+' '+kind+' sheet size');result.push(key+':'+kind)}}return result});
 check(Object.keys(await page.evaluate(()=>sheets)).length===19&&assets.length===38,'all 19 community sprite sheets and masks decode with exact sheet geometry');
 await page.evaluate(()=>{prefs.motion='reduced';mascot.sync()});
 check(await page.locator('.cs-dsh-mascot-strip').evaluate(n=>n.getAnimations().length===0&&getComputedStyle(n).backgroundImage.startsWith('url("data:image/svg+xml;base64,')),'reduced motion paints the original community SVG without animation');
 const crop=await page.locator('.cs-dsh-mascot').boundingBox();const withPet=await page.screenshot({clip:crop,path:path.join(scratch,'mascot-host-light.png')});
 await page.locator('.cs-dsh-mascot').evaluate(n=>n.style.visibility='hidden');const withoutPet=await page.screenshot({clip:crop});
 const painted=await page.evaluate(async({a,b})=>{const decode=async(src)=>{const image=new Image();image.src='data:image/png;base64,'+src;await image.decode();const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);return ctx.getImageData(0,0,image.width,image.height).data};const x=await decode(a),y=await decode(b);let changed=0;for(let i=0;i<x.length;i+=4)if(Math.abs(x[i]-y[i])+Math.abs(x[i+1]-y[i+1])+Math.abs(x[i+2]-y[i+2])>20)changed++;return changed},{a:withPet.toString('base64'),b:withoutPet.toString('base64')});
 check(painted>100,'screenshot pixel difference proves sprite is painted in host visible region');
 await page.locator('.cs-dsh-mascot').evaluate(n=>n.style.visibility='');
 await page.evaluate(()=>{document.documentElement.dataset.theme='dark';document.querySelector('link[href="/themes/claude-light.css"]').href='/themes/claude-dark.css'});await page.screenshot({clip:crop,path:path.join(scratch,'mascot-host-dark.png')});
 await page.evaluate(()=>{prefs.motion='full';mascot.sync()});
 const hit=page.locator('.cs-dsh-mascot-hit');await hit.click({position:{x:5,y:10}});await page.waitForFunction(()=>document.querySelector('.cs-dsh-mascot').dataset.animation==='poke-left');check(true,'real pointer left poke preserved');
 await page.waitForTimeout(500);await hit.click({clickCount:4,delay:30});await page.waitForFunction(()=>document.querySelector('.cs-dsh-mascot').dataset.animation==='tickle');check(true,'four clicks tickle preserved');
 const h=await hit.boundingBox();await page.mouse.move(h.x+10,h.y+10);await page.mouse.down();await page.mouse.move(h.x+20,h.y+20);await page.waitForFunction(()=>document.querySelector('.cs-dsh-mascot').dataset.animation==='drag');await page.mouse.up();await page.waitForFunction(()=>document.querySelector('.cs-dsh-mascot').dataset.animation!=='drag');check(true,'drag and release preserved');
 await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>{prefs.motion='system';mascot.sync()});check(await page.locator('.cs-dsh-mascot-strip').evaluate(n=>!n.getAnimations().length),'OS reduced-motion preference stops sprite animation');
 await page.emulateMedia({reducedMotion:'no-preference'});await page.evaluate(()=>{prefs.motion='full';mascot.sync()});
 await scene(conversation(pane('cached','',dock('cached-dock')).replace('data-visible="true"','data-visible="false" aria-hidden="true" inert')));await parent('actual','real cached session pane visibility attributes exclude stale dock');
 await scene(conversation(pane('hidden','hidden',dock('stale'))));await parent('actual','hidden session composer excluded');
 for(const attrs of ['style="display:none"','class="css-hidden"','style="visibility:hidden"','style="opacity:0"','style="content-visibility:hidden"','inert','aria-hidden="true"','data-visible="false"']){
  await scene(`<div class="chat-surface"><div class="session-panes">${pane()}<div ${attrs}>${dock('stale')}</div></div>${dock()}</div>`);await parent('actual','hidden dock excluded: '+attrs);
 }
 await scene(conversation());await page.evaluate(()=>document.querySelector('#actual').parentElement.parentElement.insertAdjacentHTML('afterend',`<div class="composer-dock"><div class="composer-stack"><div id="second" class="composer-shell">Second</div></div></div>`));await absent('two visible sibling composers reject ambiguity');
 await page.evaluate(()=>document.querySelector('#second').closest('.composer-dock').hidden=true);await parent('actual','hidden second composer restores unique stand via observer');
 await scene(conversation(pane('s2')));await absent('two visible session panes reject even a unique global dock');
 await scene(`<div class="chat-surface"><div class="session-panes">${pane('s1','',shell('one')+shell('two'))}</div></div>`);await absent('multiple local composers reject ambiguity');
 await scene(conversation()+`<div class="chat-surface">${pane('other')}${dock('other-dock')}</div>`);await absent('multiple visible chat surfaces reject ambiguity');
 await scene(`<div class="chat-surface"><div class="home-main-content"><div class="home-composer-wrap">${dock('home','home')}</div></div></div>`);await parent('home','real host home structure mounts without session pane');
 check(await page.locator('.cs-dsh-mascot-sprite').evaluate(n=>{const r=n.getBoundingClientRect();return r.width>0&&r.height>0&&r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight}),'home sprite lies inside the visible viewport');
 await page.evaluate(()=>{prefs.mascotScope='home';mascot.sync()});await parent('home','home-only preference accepts actual home dock');
 await scene(conversation());await absent('home-only preference excludes docked conversation');
 await page.evaluate(()=>{prefs.mascotScope='all';mascot.sync()});await parent('actual','all scope restores docked conversation');
 await scene(`<div class="scheduled-page">${shell('scheduled','scheduled-instruction-shell')}</div>`);await absent('scheduled instruction editor never used as global stand');
 await scene(conversation()+`<div class="scheduled-page">${shell('scheduled','scheduled-instruction-shell')}</div>`);await parent('actual','scheduled instruction cannot steal unique host dock');
 await scene(`<div class="main-pane" data-session-pane="local" data-visible="true">${shell('local')}</div>`);await parent('local','original in-pane composer layout retained');
 await scene(`<div class="main-pane" data-session-pane="approval" data-visible="true"><div class="permission-card" id="approval">Approve</div></div>`);await parent('approval','pane-scoped approval-only stand retained');
 await scene(conversation());await page.evaluate(()=>document.querySelector('.chat-surface').classList.add('session-switching'));await absent('host session-switching class releases stand');
 await page.evaluate(()=>{document.querySelector('[data-session-pane]').dataset.sessionPane='s2';document.querySelector('.chat-surface').classList.remove('session-switching')});await parent('actual','session switch reattaches once to current dock');
 await page.evaluate(()=>document.querySelector('#actual').style.visibility='hidden');await absent('CSS-hidden composer released by observer');
 await page.evaluate(()=>document.querySelector('#actual').style.visibility='visible');await parent('actual','CSS visibility restoration observed');
 await page.evaluate(()=>document.querySelector('.composer-dock').remove());await absent('closing composer removes mascot');
 await scene(conversation());await parent('actual','reopening composer mounts');
 await page.evaluate(()=>{window.oldController=mascot.controller;prefs.mascot='off';mascot.sync()});await absent('off removes mascot');
 const cleaned=await page.evaluate(()=>({observers:activeObservers.size,intervals:activeIntervals.size,animations:document.getAnimations().map(a=>({name:a.animationName,transition:a.transitionProperty,target:a.effect?.target?.className})),anchor:!!document.querySelector('[data-cs-mascot-anchor]'),style:[...document.querySelectorAll('style')].some(n=>n.textContent.includes('.cs-dsh-mascot{'))}));
 check(cleaned.observers===0&&cleaned.intervals===0&&cleaned.animations.length===0&&!cleaned.anchor&&!cleaned.style,'off cleans observers, interval, animation, anchor and style: '+JSON.stringify(cleaned));
 await page.evaluate(()=>{prefs.mascot='crab';mascot.sync()});await parent('actual','reenable recreates one active mascot');
 await page.evaluate(()=>{prefs.petVisible=false;mascot.sync()});await absent('legacy visibility off disposes mascot');await page.evaluate(()=>{prefs.petVisible=true;mascot.sync()});await parent('actual','visibility restored');
 await page.evaluate(()=>{mascot.dispose();document.querySelector('#actual').style.position='static'});
 check(await page.evaluate(()=>activeObservers.size===0&&activeIntervals.size===0&&!document.querySelector('.cs-dsh-mascot,[data-cs-mascot-anchor]')&&!document.getAnimations().length),'unload cleans all mascot resources');
 await page.evaluate(()=>mount());await parent('actual','static stand marked for positioning');check(await page.locator('#actual').getAttribute('data-cs-mascot-anchor')==='','static anchor ownership recorded');
 await page.evaluate(()=>mascot.dispose());check(await page.locator('#actual').getAttribute('data-cs-mascot-anchor')===null,'unload restores owned positioning marker');
 const {runMascotBehaviorTests}=await import('./mascot-behavior-test.mjs');await runMascotBehaviorTests({page,scene,parent,conversation,check});
 await page.waitForTimeout(250);check(errors.length===0,'no browser runtime errors');
 console.log(JSON.stringify({environment:'Node 24 / Edge headless / public PI host CSS fixture; not live PI main window',checks:checks.length,paintedPixels:painted,geometry,assets:assets.length,errors,passed:checks},null,2));
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
