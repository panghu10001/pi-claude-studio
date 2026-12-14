// Regression for overlapping renderer generations and partially failed mounts.
// Uses the public host layer shape and existing browser fixture; never automates live PI.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=await fs.readFile(path.join(root,'scripts/browser-test.mjs'),'utf8');
const start=source.indexOf('const fixture=')+'const fixture='.length,end=source.indexOf(';\nconst server=',start);
assert.ok(start>14&&end>start,'existing fixture found');
let fixture=vm.runInNewContext(source.slice(start,end));
fixture=fixture.replace('window.studio.onLoad({dispatch:', 'window.studio.onLoad(window.pi={dispatch:');
fixture=fixture.replace('openLayer:()=>({element:document.body,close(){}})',`openLayer:()=>{let root=document.querySelector('#pi-plugin-layers');if(!root){root=document.createElement('div');root.id='pi-plugin-layers';document.body.append(root);}const element=document.createElement('div');element.dataset.piLayer='';element.style.cssText='position:fixed;top:0;left:0;width:0;height:0;z-index:600';root.append(element);return{element,close(){element.remove();if(!root.children.length)root.remove();}};}`);
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE||path.join(process.env.PI_SCRATCH_DIR,'browser-tests/node_modules/playwright-core/index.mjs')).href);
const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(fixture);}
 const target=path.resolve(root,'.'+decodeURIComponent(url.pathname));
 if(!target.startsWith(root+path.sep))throw Error('outside root');
 res.setHeader('Content-Type',target.endsWith('.mjs')?'text/javascript':target.endsWith('.css')?'text/css':'application/octet-stream');res.end(await fs.readFile(target));
}catch{res.statusCode=404;res.end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;const results=[],errors=[];
const check=(value,label)=>{assert.ok(value,label);results.push(label);};
try{
 browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
 const page=await browser.newPage({viewport:{width:1280,height:900}});page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>window.ready);
 const counts=()=>page.evaluate(()=>({roots:document.querySelectorAll('#claude-studio-root').length,mascots:document.querySelectorAll('.cs-dsh-mascot').length,layers:document.querySelectorAll('[data-pi-layer]').length,sourceStyles:[...document.head.querySelectorAll('style')].filter(n=>n.textContent.includes('data-cs-context-source=')).length}));
 const single=async label=>{assert.deepEqual(await counts(),{roots:1,mascots:1,layers:1,sourceStyles:1});check(true,label);};
 const generation=async name=>page.evaluate(async name=>{const old=window.studio;window.studio=await import('/renderer/studio.mjs?generation='+name);window.studio.onLoad(window.pi);old.onUnload();},name);
 await single('one workbench, mascot, host layer and context listener after initial mount');
 for(let i=0;i<6;i++){
  await generation(String(i));await single('generation '+i+' replaces old instance before delayed host unload');
  await page.locator('.cs-dsh-mascot-hit').click();await page.locator('#panel').waitFor({state:'visible'});
  check(await page.locator('#panel').evaluate(n=>n.getRootNode().host.parentElement.hasAttribute('data-pi-layer')),'pointer click opens current workbench inside actual host layer shape');
  await page.keyboard.press('Escape');await page.locator('#panel').waitFor({state:'hidden'});
  await page.locator('.context-inspector-trigger').hover();await page.locator('.csx-context-ratio').getByText('55.4K / 400K',{exact:true}).waitFor();
  check(await page.locator('#native-context').count()===1,'hover opens exactly one native source after reload');
  await page.locator('.csx-context-card').getByText('133 tok/s',{exact:true}).waitFor();await page.locator('.csx-context-card').getByText('6分21秒',{exact:true}).waitFor();
  check(true,'native context usage, TPS and total time reach the card after reload');
 }
 await page.evaluate(async()=>{
  const old=window.studio;window.studio=await import('/renderer/studio.mjs?generation=optional-failure');
  const create=document.createElement.bind(document);document.createElement=(tag,...args)=>{if(tag==='select'&&document.querySelector('#claude-studio-root')?.shadowRoot.querySelector('.csx-context-card'))throw Error('injected optional mount failure');return create(tag,...args);};
  try{window.studio.onLoad(window.pi);}finally{document.createElement=create;old.onUnload();}
 });
 assert.deepEqual(await counts(),{roots:1,mascots:1,layers:1,sourceStyles:0});
 check(await page.locator('.csx-context-card').count()===0&&await page.locator('#native-context').count()===0,'partially failed optional mount releases context card, source and listeners');
 await page.locator('.cs-dsh-mascot-hit').click();await page.locator('#panel').waitFor({state:'visible'});check(true,'optional mount failure leaves workbench launcher usable');
 await generation('recovery');await single('retry restores exactly one instance after optional mount failure');
 await page.evaluate(async()=>{
  const old=window.studio;window.studio=await import('/renderer/studio.mjs?generation=mascot-failure');
  const animate=Element.prototype.animate;Element.prototype.animate=function(...args){if(this.classList.contains('cs-dsh-mascot-strip'))throw Error('injected mascot mount failure');return animate.apply(this,args);};
  try{window.studio.onLoad(window.pi);throw Error('expected injected failure');}catch(e){if(e.message!=='injected mascot mount failure')throw e;}finally{Element.prototype.animate=animate;old.onUnload();}
 });
 assert.deepEqual(await counts(),{roots:0,mascots:0,layers:0,sourceStyles:0});check(true,'failed initial mascot sync releases partially created element, layer and listeners');
 await generation('final-recovery');await single('successful reload recovers cleanly after fatal mount failure');
 await page.evaluate(()=>window.studio.onUnload());await page.waitForTimeout(150);
 assert.deepEqual(await counts(),{roots:0,mascots:0,layers:0,sourceStyles:0});
 check(errors.length===0,'no runtime errors: '+errors.join('; '));
 console.log(JSON.stringify({checks:results.length,results,errors,environment:'Edge headless fixture with public host layers and overlapping generations'},null,2));
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
