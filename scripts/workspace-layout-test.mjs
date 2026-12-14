// Focused workspace layout regression using the existing browser fixture.
// PLAYWRIGHT_MODULE: installed playwright-core ESM entry; BROWSER_EXE: optional Edge path.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import vm from 'node:vm';
import {fileURLToPath, pathToFileURL} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const scratch=process.env.PI_SCRATCH_DIR;
assert.ok(scratch,'PI_SCRATCH_DIR is required for screenshots and preview files');
const source=await fs.readFile(path.join(root,'scripts/browser-test.mjs'),'utf8');
const start=source.indexOf('const fixture=')+'const fixture='.length;
const end=source.indexOf(';\nconst server=',start);
assert.ok(start>14&&end>start,'existing browser fixture is available');
const fixture=vm.runInNewContext(source.slice(start,end));
const server=http.createServer(async(req,res)=>{
 try{
  if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end(fixture);}
  const target=path.resolve(root,'.'+decodeURIComponent(req.url.split('?')[0]));
  if(!target.startsWith(root+path.sep))throw Error('outside fixture root');
  res.setHeader('Content-Type',target.endsWith('.mjs')?'text/javascript':target.endsWith('.css')?'text/css':'application/octet-stream');
  res.end(await fs.readFile(target));
 }catch{res.statusCode=404;res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url=`http://127.0.0.1:${server.address().port}/`;
if(process.argv.includes('--serve')){
 const preview=path.join(scratch,'workspace-layout-preview.html');
 await fs.writeFile(preview,`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Claude Studio · 布局夹具</title><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}p{position:fixed;left:16px;top:0;font:12px system-ui;color:#766b60}</style><iframe title="Claude Studio 测试夹具" src="${url}"></iframe><p>测试夹具 · 点击输入栏上方的小蟹打开工作台</p></html>`);
 console.log(JSON.stringify({url,preview}));
}else{
 const module=process.env.PLAYWRIGHT_MODULE||path.join(scratch,'browser-tests/node_modules/playwright-core/index.mjs');
 const {chromium}=await import(pathToFileURL(module).href);
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
 const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[],layouts=[],screenshots=[],textScaling=[];
 page.on('pageerror',e=>errors.push(e.message));
 let checks=0;
 const check=(condition,label)=>{assert.ok(condition,label);checks++;};
 const near=(a,b)=>Math.abs(a-b)<=1;
 const measure=()=>page.locator('#panel').evaluate(panel=>{
  const rect=n=>{const r=n.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,right:r.right};};
  const body=panel.querySelector('.panel-body'),view=body.querySelector('[role="tabpanel"]:not([hidden])');
  const style=getComputedStyle(body);
  return{
   panel:rect(panel),header:rect(panel.querySelector('.panel-header')),tabs:rect(panel.querySelector('.tabs')),body:rect(body),view:rect(view),footer:rect(panel.querySelector('.panel-footer')),
   scrollHeight:body.scrollHeight,clientHeight:body.clientHeight,scrollWidth:body.scrollWidth,clientWidth:body.clientWidth,overflow:style.overflowY,minHeight:style.minHeight,
   rows:[...view.querySelectorAll('.row')].map(n=>({margin:getComputedStyle(n).margin,padding:getComputedStyle(n).padding})),
   wide:[...view.querySelectorAll('*')].filter(n=>n.getBoundingClientRect().right>body.getBoundingClientRect().right&&n.getBoundingClientRect().width).slice(0,12).map(n=>({tag:n.tagName,class:n.className,text:n.textContent.slice(0,60),...rect(n)})),
   chromeOverflow:[...panel.querySelectorAll('.panel-header button,.tabs button,.panel-footer>*')].filter(n=>{if(!n.getClientRects().length)return false;const r=n.getBoundingClientRect();return r.x<panel.getBoundingClientRect().x||r.right>panel.getBoundingClientRect().right;}).map(n=>n.textContent),
   tabLabelsFit:[...panel.querySelectorAll('.tabs button')].every(n=>{const range=document.createRange();range.selectNodeContents(n);const text=range.getBoundingClientRect(),box=n.getBoundingClientRect();return text.x>=box.x-1&&text.right<=box.right+1;})
  };
 });
 const shot=async name=>{const target=path.join(scratch,`workspace-${name}.png`);await page.screenshot({path:target});screenshots.push(target);};
 const checkScroll=async(label,before)=>{
  if(before.scrollHeight<=before.clientHeight+1)return;
  check(before.overflow==='auto'&&before.minHeight==='0px',`${label}: internal scroll can shrink`);
  const bottom=await page.locator('.panel-body').evaluate(body=>{
   body.scrollTop=body.scrollHeight;
   const view=body.querySelector('[role="tabpanel"]:not([hidden])');
   return{scrollTop:body.scrollTop,maxScroll:body.scrollHeight-body.clientHeight,viewBottom:view.getBoundingClientRect().bottom,bodyBottom:body.getBoundingClientRect().bottom,padding:parseFloat(getComputedStyle(body).paddingBottom)};
  });
  check(bottom.scrollTop>0&&near(bottom.scrollTop,bottom.maxScroll)&&bottom.viewBottom<=bottom.bodyBottom-bottom.padding+1,`${label}: last content scrolls fully into view`);
  const after=await measure();
  check(['header','tabs','footer'].every(part=>near(before[part].y,after[part].y)&&near(before[part].height,after[part].height)),`${label}: scrolling keeps header, tabs and footer fixed`);
  await page.locator('.panel-body').evaluate(n=>n.scrollTop=0);
 };
 const checkKeyboardEnd=async label=>{
  await page.locator('.panel-body').evaluate(body=>{
   const controls=[...body.querySelectorAll('button,input,select,textarea,a[href],[tabindex]')].filter(n=>!n.disabled&&n.tabIndex>=0&&n.getClientRects().length);
   if(controls.length<2)throw Error('Expected two keyboard controls');
   controls.at(-2).focus();
  });
  await page.keyboard.press('Tab');
  const focus=await page.locator('.panel-body').evaluate(body=>{
   const active=body.getRootNode().activeElement,box=active.getBoundingClientRect(),area=body.getBoundingClientRect();
   const controls=[...body.querySelectorAll('button,input,select,textarea,a[href],[tabindex]')].filter(n=>!n.disabled&&n.tabIndex>=0&&n.getClientRects().length);
   return{last:active===controls.at(-1),visible:box.y>=area.y-1&&box.bottom<=area.bottom+1,outline:getComputedStyle(active).outlineStyle,active:active.outerHTML.slice(0,200),box:{y:box.y,bottom:box.bottom},area:{y:area.y,bottom:area.bottom},expected:controls.at(-1).outerHTML.slice(0,200)};
  });
  check(focus.last&&focus.visible,`${label}: keyboard reaches final control inside scroll area: ${JSON.stringify(focus)}`);
  check(focus.outline==='solid',`${label}: final keyboard control has visible focus`);
  await page.locator('.panel-body').evaluate(n=>n.scrollTop=0);
 };
 const applyTextScale=()=>page.locator('#panel').evaluate(panel=>{
  if(window.workspaceLayoutFonts)throw Error('Restore text sizes before applying another scale');
  const entries=[panel,...panel.querySelectorAll('*')].map(node=>({node,size:parseFloat(getComputedStyle(node).fontSize),value:node.style.getPropertyValue('font-size'),priority:node.style.getPropertyPriority('font-size')}));
  window.workspaceLayoutFonts=entries;
  for(const {node,size}of entries)node.style.setProperty('font-size',`${size*2}px`,'important');
  return{method:'computed fonts doubled independently, including pixel fonts and form controls',before:entries.find(({node})=>node.id==='panel-title').size,after:parseFloat(getComputedStyle(panel.querySelector('#panel-title')).fontSize),count:entries.length,doubled:entries.every(({node,size})=>Math.abs(parseFloat(getComputedStyle(node).fontSize)-size*2)<0.05)};
 });
 const restoreTextScale=()=>page.evaluate(()=>{
  for(const {node,value,priority}of window.workspaceLayoutFonts){if(value)node.style.setProperty('font-size',value,priority);else node.style.removeProperty('font-size');}
  delete window.workspaceLayoutFonts;
 });
 const tabs=['general','appearance','conversation','motion'];
 const runMatrix=async(sizes,textScale=1)=>{
  for(const size of sizes){
   await page.setViewportSize(size);
   if(textScale===2){await restoreTextScale();const scaling=await applyTextScale();textScaling.push({size,...scaling});check(scaling.doubled,`${size.width}x${size.height}: every font doubles with viewport media rules`);}
   let first;
   for(const tab of tabs){
    await page.locator(`#tab-${tab}`).click();
    const m=await measure(),label=`${size.width}x${size.height} ${textScale*100}% ${tab}`;
    layouts.push({size,textScale,tab,...m});first??=m;
    check(m.panel.x>=0&&m.panel.right<=size.width&&m.panel.y>=0&&m.panel.bottom<=size.height,`${label}: within viewport`);
    const expected=Math.min(578,size.height-(size.height<=450?24:80));
    check(near(m.panel.height,expected),`${label}: fixed height bounded by viewport (${m.panel.height}/${expected})`);
    check(['panel','body','header','tabs','footer'].every(part=>['x','y','width','height'].every(key=>near(m[part][key],first[part][key]))),`${label}: all four pages keep the same frame`);
    check(m.scrollWidth<=m.clientWidth+1,`${label}: no horizontal body overflow (${m.scrollWidth}/${m.clientWidth}): ${JSON.stringify(m.wide)}`);
    check(m.chromeOverflow.length===0&&m.tabLabelsFit,`${label}: header, four tab labels and footer fit`);
    check(m.footer.bottom<=m.panel.bottom&&m.body.height>20&&m.header.bottom<=m.tabs.y+1&&m.tabs.bottom<=m.body.y+1&&m.body.bottom<=(m.footer.height?m.footer.y:m.panel.bottom)+1,`${label}: fixed chrome leaves usable content space`);
    check(m.rows.every(row=>row.margin==='0px'&&row.padding==='8px 0px'),`${label}: rows keep compact spacing`);
    await checkScroll(label,m);
   }
   await page.locator('#tab-appearance').click();await shot(`appearance-${size.width}x${size.height}-${textScale*100}`);
   await page.locator('#tab-motion').click();await checkKeyboardEnd(`${size.width}x${size.height} ${textScale*100}% motion`);await shot(`motion-${size.width}x${size.height}-${textScale*100}`);
  }
 };
 try{
  await page.goto(url);await page.waitForFunction(()=>window.ready);
  await page.locator('.cs-dsh-mascot-hit').click();await page.locator('#panel').waitFor({state:'visible'});
  await page.evaluate(()=>document.fonts.ready);
  check((await page.getByRole('tab').allTextContents()).join(',')==='通用,外观,对话,动效','four categories in order');
  await page.locator('#tab-appearance').click();
  const baseline=(await measure()).panel.height;
  check(baseline===578,'standard workbench height');
  check(await page.locator('.theme-card,#theme-grid').count()===0 && await page.locator('.mode-picker button').count()===2,'Claude light/dark controls only');
  check(await page.locator('.essentials').evaluate(n=>n.getBoundingClientRect().bottom<=n.closest('.panel-body').getBoundingClientRect().bottom),'desktop first screen includes mode, font and mascot');
  await runMatrix([{width:1280,height:900},{width:360,height:640},{width:900,height:400},{width:380,height:340},{width:320,height:640},{width:640,height:240}]);
  await page.setViewportSize({width:1280,height:900});await page.locator('#tab-appearance').click();await shot('appearance-desktop');
  // Expanded sections, editor and realistic maximum-length user text must also reflow.
  await page.setViewportSize({width:320,height:640});await page.locator('#tab-general').click();
  const expandedHeight=(await measure()).panel.height;
  await page.locator('#extras details').evaluateAll(nodes=>nodes.forEach(n=>n.open=true));
  let m=await measure();check(m.scrollWidth<=m.clientWidth+1,`expanded general sections reflow: ${JSON.stringify(m.wide)}`);
  check(near(m.panel.height,expandedHeight),'expanding general sections preserves frame height');
  await checkScroll('expanded general',m);await checkKeyboardEnd('expanded general');await shot('general-expanded-narrow');
  await page.locator('#tab-appearance').click();
  await page.locator('.cs-original-palette-settings').getByRole('button',{name:'新建方案',exact:true}).click();
  await page.getByLabel('配色方案名称',{exact:true}).fill('布局检查 Layout Check');
  m=await measure();check(m.scrollWidth<=m.clientWidth+1,'palette editor fits narrow body');
  check(near(m.panel.height,expandedHeight),'palette editor preserves frame height');await checkScroll('palette editor',m);
  await shot('appearance-editor-narrow');await page.getByRole('button',{name:'取消',exact:true}).click();
  const originalTitle=await page.locator('#panel-title').textContent();
  await page.locator('#panel-title').evaluate(n=>n.textContent='超长工作台标题用于检查窄窗口换行'.repeat(3));
  m=await measure();check(m.scrollWidth<=m.clientWidth+1,'long workspace title keeps body width');
  const close=await page.locator('#close-panel').boundingBox();check(close.x>=m.panel.x&&close.x+close.width<=m.panel.right,'long title keeps close button within panel');
  await shot('long-title-narrow');await page.locator('#panel-title').evaluate((n,text)=>n.textContent=text,originalTitle);
  await page.locator('#tab-appearance').focus();await page.keyboard.press('ArrowRight');
  check(await page.locator('#tab-conversation').getAttribute('aria-selected')==='true','keyboard ArrowRight selects conversation');
  check(await page.locator('#tab-conversation').evaluate(n=>n.matches(':focus-visible')&&getComputedStyle(n).outlineStyle==='solid'),'keyboard tab has visible focus');
  await page.keyboard.press('Home');check(await page.locator('#tab-general').getAttribute('aria-selected')==='true','keyboard Home selects first tab');
  await page.keyboard.press('End');check(await page.locator('#tab-motion').getAttribute('aria-selected')==='true','keyboard End selects final tab');
  // Snapshot every computed font before applying text-only 200% scaling: px fonts
  // and controls must really double; deviceScaleFactor/page zoom would not test this.
  // This is a layout stress simulation, not a Windows accessibility setting change.
  await page.locator('#extras details').evaluateAll(nodes=>nodes.forEach(n=>n.open=false));
  await page.setViewportSize({width:360,height:640});
  const scaling=await applyTextScale();
  textScaling.push(scaling);check(scaling.doubled&&near(scaling.after,scaling.before*2),'200% text stress really doubles every font');
  await runMatrix([{width:1280,height:900},{width:360,height:640},{width:900,height:400}],2);
  for(const size of [{width:360,height:640},{width:900,height:400}]){
   await page.setViewportSize(size);
   await restoreTextScale();const scaling=await applyTextScale();textScaling.push({size,...scaling});check(scaling.doubled,'200% expanded content fonts double at current viewport');
   for(const [tab,details]of [['general','#extras details']]){
    await page.locator(`#tab-${tab}`).click();await page.locator(details).evaluateAll(nodes=>nodes.forEach(n=>n.open=true));
    const label=`200% expanded ${tab} ${size.width}x${size.height}`;
    m=await measure();check(m.scrollWidth<=m.clientWidth+1,`${label} reflows: ${JSON.stringify(m.wide)}`);
    check(near(m.panel.height,size.height-(size.height<=450?24:80)),`${label}: expanding preserves frame height`);
    await checkScroll(label,m);await checkKeyboardEnd(label);await shot(`${tab}-expanded-${size.width}x${size.height}-200`);
   }
  }
  await page.setViewportSize({width:360,height:640});await page.locator('#tab-appearance').click();
  await page.locator('.cs-original-palette-settings').getByRole('button',{name:'新建方案',exact:true}).click();
  // Re-snapshot after the editor mounts so its newly created controls also double.
  await restoreTextScale();const editorScaling=await applyTextScale();textScaling.push(editorScaling);check(editorScaling.doubled,'200% palette editor controls really double');
  await page.getByLabel('配色方案名称',{exact:true}).fill('200% 布局检查');
  m=await measure();check(m.scrollWidth<=m.clientWidth+1,`200% palette editor reflows: ${JSON.stringify(m.wide)}`);
  check(near(m.panel.height,560),'200% palette editor preserves frame height');
  await checkScroll('200% palette editor',m);await checkKeyboardEnd('200% palette editor');await shot('appearance-editor-360x640-200');
  await page.getByRole('button',{name:'取消',exact:true}).click();await restoreTextScale();
  const lightBackground=await page.locator('#panel').evaluate(n=>getComputedStyle(n).backgroundColor);
  await page.emulateMedia({reducedMotion:'reduce'});
  check(await page.locator('.switch').first().evaluate(n=>getComputedStyle(n,'::before').transitionDuration==='0s'),'reduced motion keeps switches static');
  await page.evaluate(()=>{document.documentElement.dataset.theme='dark';document.documentElement.dataset.pluginTheme='plugin:local.claude-studio:claude-dark';document.querySelector('#theme-css').href='/themes/claude-dark.css';});
  await page.waitForFunction(previous=>getComputedStyle(document.querySelector('#claude-studio-root').shadowRoot.querySelector('#panel')).backgroundColor!==previous,lightBackground);
  await page.setViewportSize({width:1280,height:900});await page.locator('#tab-motion').click();await shot('motion-dark');
  await page.keyboard.press('Escape');check(await page.locator('#panel').isHidden(),'Escape still closes workspace');
  check(await page.locator('.cs-dsh-mascot-hit').evaluate(n=>n===document.activeElement),'closing restores keyboard focus to crab');
  await page.keyboard.press('Enter');check(await page.locator('#panel').isVisible(),'keyboard crab launcher reopens workspace');
  check(errors.length===0,`no runtime errors: ${errors.join(';')}`);
  const report={checks,errors,baseline,layouts,textScaling,screenshots,environment:`Edge ${browser.version()} headless; existing browser fixture, not live PI host; 200% computed-font stress simulation`};
  await fs.writeFile(path.join(scratch,'workspace-layout-results.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({checks,errors,textScaling,screenshots,summary:layouts.map(({size,textScale,tab,panel,scrollHeight,clientHeight})=>({size,textScale,tab,height:panel.height,scrollHeight,clientHeight}))},null,2));
 }catch(error){await shot('failure');throw error;}
 finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
}
