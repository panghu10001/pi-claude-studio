import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const modulePath=process.env.PLAYWRIGHT_MODULE||path.join(process.env.PI_SCRATCH_DIR||'','browser-tests/node_modules/playwright-core/index.mjs');
const {chromium}=await import(pathToFileURL(modulePath).href);
const html=`<!doctype html><meta charset="utf-8"><main data-session-pane="s1"><div class="composer-stack"><div class="composer-shell" id="stand"><button class="context-inspector-trigger" aria-expanded="true" aria-controls="panel"></button></div></div></main><div id="panel" class="context-inspector-popover"><div class="context-inspector-cost"><div><span>本轮费用</span><strong>$0.03</strong></div><div><span>会话费用</span><strong>≈$17.26</strong></div></div></div><div id="holder"></div><script type="module">const {createMascotCost}=await import('/renderer/mascot-cost.mjs');const holder=document.querySelector('#holder'),scope=document.querySelector('[data-session-pane]'),stand=document.querySelector('#stand');window.cost=createMascotCost({element:holder,firstDelayMs:60000,readRate:()=>({usdToCny:7.2,source:'fixture reference rate',asOf:'2026-01-01'})});window.context={scope,stand,sessionId:'s1',visible:true};window.cost.sync(window.context);window.ready=true;</script>`;
const server=http.createServer(async(req,res)=>{try{if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end(html);}const target=path.resolve(root,'.'+decodeURIComponent(req.url.split('?')[0]));if(!target.startsWith(root+path.sep)||!target.endsWith('.mjs'))throw Error();res.setHeader('Content-Type','text/javascript');res.end(await fs.readFile(target));}catch{res.statusCode=404;res.end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
try{
 browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
 const page=await browser.newPage();page.setDefaultTimeout(5000);await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>window.ready);
 await page.waitForFunction(()=>document.querySelector('.cs-dsh-mascot-cost').textContent==='会话累计 ≈¥124.2720');
 await page.locator('.context-inspector-trigger').evaluate(n=>n.setAttribute('aria-expanded','false'));await page.evaluate(()=>window.cost.sync(window.context));
 assert.equal(await page.locator('.cs-dsh-mascot-cost').innerText(),'会话累计 ≈¥124.2720','closing native usage dialog retains the last actual value for that session');
 await page.evaluate(()=>document.dispatchEvent(new CustomEvent('cs:session-usage',{detail:{sessionId:'s1',usage:{nativeSessionCost:'≈$20.00'}}})));
 assert.equal(await page.locator('.cs-dsh-mascot-cost').innerText(),'会话累计 ≈¥144.0000','shared session cache cost updates the mascot bubble');
 await page.evaluate(()=>window.cost.sync({...window.context,sessionId:'s2'}));
 assert.equal(await page.locator('.cs-dsh-mascot-cost').innerText(),'','session switch clears the previous session amount');
 await page.evaluate(()=>window.cost.dispose());
 console.log('Mascot session cost: native read, close persistence, shared update and session isolation passed.');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
