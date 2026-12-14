// Run against PI's renderer stylesheet, without loading host JS or a user profile.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const localFonts=process.argv.includes('--local-fonts');
const {FONT_CSS}=await import(localFonts?'../dist/claude-studio/renderer/font-faces.mjs':'../renderer/font-faces.mjs');
const scratch = process.env.PI_SCRATCH_DIR;
const assets = process.env.PI_HOST_ASSETS || path.join(scratch, 'host-assets');
const entry = process.env.PLAYWRIGHT_MODULE || path.join(root,'Temp/tests/studio-ui/node_modules/playwright-core/index.mjs');
const {chromium} = await import(pathToFileURL(entry).href);
let css;
for (const name of await fs.readdir(assets)) {
  if (!/^index-.*\.css$/.test(name)) continue;
  const text = await fs.readFile(path.join(assets,name),'utf8');
  if (text.includes('.composer-shell{') && text.includes('.main-pane{')) { css=text; break; }
}
assert.ok(css,'Set PI_HOST_ASSETS to the directory containing the PI renderer stylesheet');
const glyph = d => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${d}"/></svg>`;
const plus=glyph('M12 4v16M4 12h16'), folder=glyph('M2 5h7l2 3h11v12H2Z');
const rows = names => names.map((n,i)=>`<div class="thread-item ${i===0?'active':''}"><button class="thread-item-main"><span class="thread-item-title">${n}</span></button><span class="thread-item-meta">${i?i+' 天':'现在'}</span></div>`).join('');
const fixture=`<!doctype html><html lang="zh-CN" data-platform="win32"><meta charset="utf-8"><style>${css}</style>
<style>html,body,#root{height:100%;margin:0}.demo-name{font-weight:650;padding-left:9px}.demo-group{margin:16px 10px 8px;display:flex;align-items:center;gap:8px}.demo-actions{display:flex;gap:8px;align-items:center}.demo-tools{position:absolute;left:-3000px;width:240px}.demo-tools>*{position:static}.demo-send{display:grid;place-items:center}.demo-copy{padding:12px 16px}.demo-head{padding:9px 16px;display:flex;align-items:center;justify-content:space-between}.demo-code{padding:15px 16px;margin:0}.demo-project{margin:22px 10px 7px}.demo-panel{padding:16px}.demo-actions button{padding:5px 10px}</style>
<style>.demo-group.sidebar-session-group-title{flex:0 0 auto}.demo-actions .icon-btn{min-width:32px}.work-panel[hidden]{display:none}</style>
<body><div id="root"><div class="app-shell" style="--ds-sidebar-width:258px;--work-panel-width:290px;--composer-dock-height:158px">
<aside class="sidebar sidebar-surface"><header class="sidebar-header"><b class="demo-name">PI Desktop</b><button class="icon-btn icon-btn-square">${glyph('M3 4h18v16H3zM9 4v16')}</button></header>
<div class="sidebar-body"><nav class="sidebar-primary-nav"><button class="sidebar-primary-item" data-nav="new-task">${plus}新建任务</button><button class="sidebar-primary-item">${glyph('M12 3a9 9 0 1 0 .1 0M12 7v5l3 2')}定时任务</button><button class="sidebar-primary-item">${glyph('M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z')}插件</button></nav>
<div class="demo-project sidebar-list-label">项目</div><div class="demo-group sidebar-session-group-title">${folder} Claude Studio</div>${rows(['全局果冻主题','工作台布局','深色模式配色','测试侧栏交互'])}<div class="demo-group sidebar-session-group-title">${folder} Morning Notes</div>${rows(['整理本周笔记','更新首页插画','导出阅读清单']).replace(' active','')}<footer class="sidebar-footer"><button class="footer-settings">${glyph('M12 3a9 9 0 1 0 .1 0M12 9a3 3 0 1 0 .1 0')} 设置</button></footer></div></aside>
<main class="main-pane"><header class="main-titlebar work-panel-open"><div class="main-titlebar-left demo-name">Claude Studio　 /　 全局果冻主题</div><div class="demo-actions"><button class="btn">分享</button><button class="icon-btn">•••</button></div></header>
<div class="chat-surface"><div class="session-panes"><div class="session-pane"><div class="thread-wrap"><div class="thread-scroll"><div class="thread-content">
<div class="message-row user"><div class="message-col"><div class="message-bubble"><div class="message-user-text">把这次的配色整理一下，发我一份预览。</div></div></div></div>
<div class="turn-process"><button class="tool-activity-header"><span class="tool-activity-label">已调用工具</span><span class="tool-activity-count">2 次</span></button>
<div class="thinking-prose"><p>先对比两种背景下的文字，再检查重点是否清晰。</p></div>
<div class="tool-row"><button class="tool-row-header"><span class="tool-row-name">读取文件</span><span class="tool-row-summary">src/components.css</span></button></div>
<div class="review-change-card is-tool-row"><button class="review-change-card-header"><span class="review-change-card-mark">M</span><span class="review-change-card-path">src/jelly.css</span></button></div></div>
<div class="message-row assistant assistant-turn"><div class="message-col"><div class="message-bubble assistant-turn-fragment"><div class="prose-chat"><h2>Claude Jelly 的阅读配色</h2><p>正文用温暖的墨色，<strong>重要结论</strong>用橙棕色标出。<em>Good ideas need a little room.</em></p><div class="code-block"><div class="code-block-head demo-head"><span class="code-block-lang">CSS</span><button class="code-copy-btn">复制</button></div><pre class="demo-code"><code>--paper: #faf9f5;\n--ink: #26231f;</code></pre></div><p>切换明暗模式时，<strong>Claude Jelly</strong> 会保留你的个人配色。</p></div></div></div></div>
<div class="message-row user"><div class="message-col"><div class="message-bubble"><div class="message-user-text">好，看看按钮按下去的效果。</div></div></div></div>
<div class="message-row assistant assistant-turn"><div class="message-col"><div class="message-bubble assistant-turn-fragment"><div class="prose-chat"><p>按住时按钮会稍微压扁，松开后回弹。开启系统的「减少动态效果」后，按压只改变阴影。</p></div></div></div></div>
</div></div></div></div></div>
<div class="composer-dock composer-dock-docked"><div class="composer-stack"><div class="composer-shell"><div class="composer-input-wrap"><textarea class="composer-input" placeholder="输入消息…">再试试另一种外观</textarea></div><div class="composer-toolbar"><div class="composer-left"><button class="icon-btn icon-btn-square">${plus}</button><button class="icon-btn mode-chip">Agent ⌄</button></div><div class="composer-right"><button class="icon-btn composer-model-thinking-chip"><span class="composer-model-thinking-model">Claude</span><span class="composer-model-thinking-level">标准</span>⌄</button><button class="send-btn demo-send">${glyph('M12 20V4m-7 7 7-7 7 7')}</button></div></div></div></div></div></div></main>
<aside class="work-panel" hidden><div class="work-panel-main"><div class="work-panel-header"><button class="work-panel-tab active">　文件</button></div><div class="work-panel-body demo-panel"><div class="settings-panel demo-copy">工作区</div></div></div></aside></div></div>
<div class="demo-tools"><div class="context-menu"><button class="context-menu-item danger">删除</button></div>
<div class="composer-model-menu"></div><div class="plugins-modal"></div><div class="plugins-card"></div><div class="tool-row"></div>
<input class="field-input"><button class="btn-primary">应用</button><div class="settings-panel"><div class="settings-row">
<button class="settings-toggle on"><span class="settings-toggle-thumb"></span></button><input class="ds-checkbox" type="checkbox" checked></div></div>
<nav class="settings-nav"><button class="settings-nav-item active">外观</button></nav><div class="notification-popover"></div>
<div class="provider-dialog"></div><div class="search-dialog"></div><div class="conversation-topbar"><div class="ct-actions"></div></div>
<button class="asktool-option selected"></button><button class="settings-font-item kb-active"></button><div class="review-toolbar"></div>
<button class="settings-menu-select-option" disabled></button><div class="plan-approval-bar"></div></div></body></html>`;
const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true});
const surfaces=['.main-pane','.sidebar-surface','.message-row.user .message-bubble','.composer-shell','.send-btn','.work-panel',
  '.settings-panel','.context-menu','.composer-model-menu','.plugins-modal','.plugins-card','.btn-primary','.settings-toggle.on',
  '.settings-toggle-thumb','.ds-checkbox','.settings-nav','.notification-popover','.provider-dialog','.search-dialog','.plan-approval-bar'];
const quiet=['.main-titlebar','.sidebar-primary-item','.thread-item.active','.message-row.assistant .message-col','.code-block',
  '.composer-model-thinking-chip','.work-panel-header','.work-panel-tab','.tool-row','.settings-row','.settings-nav-item.active',
  '.conversation-topbar','.ct-actions','.asktool-option.selected','.settings-font-item.kb-active','.review-toolbar'];
try {
  for (const mode of ['light','dark']) {
    const page=await browser.newPage({viewport:{width:1230,height:835},reducedMotion:'reduce'});
    await page.setContent(fixture);
    if(FONT_CSS) await page.addStyleTag({content:FONT_CSS});
    await page.addStyleTag({path:path.join(root,`themes/claude-${mode}.css`)});
    const activate=other=>page.evaluate(({mode,other})=>{
      const root=document.documentElement;
      root.dataset.theme=mode;
      root.dataset.pluginTheme=other?'plugin:other:test':`plugin:local.claude-studio:claude-${mode}`;
    },{mode,other});
    await activate(false);
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await Promise.allSettled(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished));
    });
    const style=selector=>page.locator(selector).first().evaluate(el=>{
      const s=getComputedStyle(el,el.matches('.assistant .message-col')?'::before':null);
      return {image:s.backgroundImage,shadow:s.boxShadow,scale:s.scale,transform:s.transform,outline:s.outlineStyle,color:s.color};
    });
    await page.screenshot({path:path.join(scratch,`${localFonts?'type':'jelly'}-${mode}.png`)});
    const accent=(await style('.prose-chat strong')).color;
    const inks=await Promise.all(['.prose-chat p','.thinking-prose p','.tool-row-name','.tool-row-summary'].map(async s=>(await style(s)).color));
    assert.equal(new Set([...inks,accent]).size,5,`${mode}: distinct reading roles ${inks}`);
    assert.equal((await style('.tool-activity-label')).color,inks[2]);
    const record=page.locator('.review-change-card').first();
    for(const [status,mark,state,token] of [
      ['added','A','active','--ds-success'], ['deleted','D','active','--ds-error'],
      ['modified','M','rolledBack','--ds-text-faint'], ['modified','M','active','--ds-text-muted']
    ]) {
      const result=await record.evaluate((card,[status,mark,state,token])=>{
        card.dataset.status=status; card.dataset.state=state;
        const label=card.querySelector('.review-change-card-mark'); label.textContent=mark;
        const probe=document.createElement('span'); probe.style.color=`var(${token})`; card.append(probe);
        const expected=getComputedStyle(probe).color; probe.remove();
        return {expected,actual:getComputedStyle(label).color};
      },[status,mark,state,token]);
      assert.equal(result.actual,result.expected,`${mode} ${status} ${state} ink`);
      for(const s of ['.review-change-card','.review-change-card-header','.review-change-card-mark']) {
        const surface=await style(s);
        assert.doesNotMatch(surface.image,/radial-gradient/);
        assert.doesNotMatch(surface.shadow,/inset/);
      }
    }
    assert.notEqual(accent,(await style('.prose-chat p')).color,`${mode} strong emphasis`);
    const nested=await page.locator('.prose-chat').first().evaluate(el=>{
      const link=document.createElement('a');link.href='#';link.innerHTML='<strong>Link</strong>';el.append(link);
      const result=[getComputedStyle(link).color,getComputedStyle(link.firstChild).color]; link.remove();return result;
    });
    assert.equal(nested[0],nested[1],`${mode} bold links retain their own color`);
    await page.evaluate(()=>{
      const stack=document.querySelector('.composer-stack');
      stack.querySelector('.composer-input-wrap').innerHTML='<div class="composer-input-stage"><div class="composer-input" role="textbox" contenteditable="true">再试试另一种外观</div></div>';
      document.querySelector('.session-pane').dataset.visible='true';
      document.querySelector('.session-panes').insertAdjacentHTML('beforeend','<div class="session-pane" data-visible="false" aria-hidden="true" inert><div class="thread-content" style="width:540px"></div></div>');
      stack.insertAdjacentHTML('afterbegin','<div class="todo-dock"><button class="todo-dock-header">已完成 2 个任务（共 3 个）　检查预览</button></div>');
      const thread=document.querySelector('.thread-content');
      thread.style.cssText='max-width:var(--cs-chat-width);width:100%;margin-inline:auto';
    });
    const layouts=[[1000,835,false,'auto'],[1230,1600,false,'auto'],[1600,835,false,'auto'],
      [1200,650,true,'thin'],[940,650,true,'auto'],[1000,650,false,'none'],[750,535,false,'auto'],
      [1140,400,false,'auto'],[1490,875,false,'auto',680],[1550,800,true,'none',1000],[1230,835,false,'auto']];
    let maxOffset=0,maxEdge=0;
    for(const [width,height,panel,bar,reading=820] of layouts) {
      await page.setViewportSize({width,height});
      const metrics=await page.evaluate(async ({panel,bar,reading})=>{
        const find=s=>document.querySelector('.'+s), rect=s=>find(s).getBoundingClientRect();
        find('work-panel').hidden=!panel;
        const chat=find('chat-surface'),scroll=find('thread-scroll');
        chat.style.setProperty('--cs-chat-width',`${reading}px`);
        chat.style.setProperty('--chat-composer-max-width','760px');
        scroll.style.scrollbarWidth=bar;
        chat.style.setProperty('--composer-dock-height',`${rect('composer-dock').height}px`);
        await Promise.allSettled(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished));
        const top=rect('composer-shell').top;
        scroll.scrollTop=scroll.scrollHeight;
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const center=s=>rect(s).left+rect(s).width/2;
        const offset=Math.max(...['prose-chat','composer-shell','composer-input','todo-dock'].map(s=>Math.abs(center(s)-center('chat-surface'))));
        const overflow=['thread-scroll','composer-shell','composer-toolbar'].map(s=>find(s).scrollWidth-find(s).clientWidth);
        const edges=['composer-shell','todo-dock'].flatMap(s=>['left','right'].map(k=>rect(s)[k]-rect('prose-chat')[k]));
        const prints=['::before','::after'].map(p=>getComputedStyle(chat,p));
        const gap=rect('prose-chat').left-rect('chat-surface').left;
        for(const p of prints){
          const size=p.content==='none'?0:parseFloat(p.width);
          if(size>gap-20 || ((chat.clientWidth>reading+80 && innerHeight>480)!==(size>0))) throw Error(`print ${size}, gutter ${gap}, chat ${chat.clientWidth}`);
          if(size && (!p.maskImage.startsWith('url(') || p.pointerEvents!=='none' || parseFloat(p.bottom)<rect('composer-dock').height)) throw Error('invalid print bounds');
        }
        return {offset,edges,overflow,chat:chat.clientWidth,drift:Math.abs(top-rect('composer-shell').top),
          scrolled:scroll.scrollTop,art:getComputedStyle(chat).backgroundImage.includes('url(')};
      },{panel,bar,reading});
      maxOffset=Math.max(maxOffset,metrics.offset);
      maxEdge=Math.max(maxEdge,...metrics.edges.map(Math.abs));
      assert.ok(metrics.chat>0 && metrics.offset<=.5 && maxEdge<=.5 && Math.max(...metrics.overflow)<=1 && metrics.drift<=.5 && !metrics.art,`${mode} ${width} panel=${panel} ${JSON.stringify(metrics)}`);
      if(height===400) assert.ok(metrics.scrolled>0);
      if(width===1600) {
        await page.evaluate(()=>document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
        const capture=name=>page.screenshot({animations:'disabled',path:path.join(scratch,`${name}-${mode}.png`)});
        await capture('baseline');
        await capture('aligned');
        const hide=await page.addStyleTag({content:'.chat-surface::before,.chat-surface::after {visibility:hidden !important}'});
        await capture('plain');
        await hide.evaluate(s=>s.remove());
      }
    }
    await page.locator('.thread-scroll').evaluate(el=>el.scrollTop=0);
    console.log(`${mode}: ${layouts.length} layouts, max center offset ${maxOffset}px, max edge delta ${maxEdge}px`);
    for (const selector of surfaces) {
      const {image,shadow}=await style(selector);
      assert.ok((image.match(/radial-gradient/g)||[]).length>=2,`${mode} ${selector}: ${image}`);
      if(selector!=='.main-pane') assert.match(shadow,/inset/,`${mode} ${selector}: ${shadow}`);
    }
    for (const selector of quiet) {
      const {image,shadow}=await style(selector);
      assert.doesNotMatch(image,/radial-gradient/,`${mode} ${selector} should stay flat`);
      assert.ok(shadow==='none'||shadow.split(/, (?=[a-z]+\()/).every(layer=>layer.includes('inset')),`${mode} ${selector}: ${shadow}`);
    }
    assert.equal(await page.locator('.assistant .message-col').first().evaluate(el=>getComputedStyle(el,'::before').content),'none');
    assert.match((await style('.field-input')).shadow,/inset/);
    for (const selector of ['.chat-surface','.composer-toolbar']) assert.match((await style(selector)).image,/radial-gradient/);
    for (const selector of ['.danger','.settings-menu-select-option:disabled']) assert.doesNotMatch((await style(selector)).image,/radial-gradient/);
    for (const selector of ['.composer-left .icon-btn','.mode-chip']) {
      assert.equal((await style(selector)).color,(await style('.prose-chat')).color,`${mode} ${selector} ink`);
    }
    const thumb=await style('.settings-toggle-thumb');
    await page.locator('.settings-toggle').evaluate(el=>el.classList.remove('on'));
    assert.notEqual((await style('.settings-toggle-thumb')).transform,thumb.transform);
    assert.equal((await style('.settings-toggle-thumb')).image,thumb.image);
    const send=page.locator('.send-btn');
    await send.hover({timeout:3000}); await page.mouse.down();
    assert.equal((await style('.send-btn')).scale,'none');
    assert.equal((await style('.send-btn')).transform,'none'); await page.mouse.up();
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.mouse.down(); await page.waitForFunction(()=>getComputedStyle(document.querySelector('.send-btn')).scale==='1.055 0.87',null,{timeout:2000});
    assert.equal((await style('.send-btn')).transform,'none'); await page.mouse.up();
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.send-btn')).scale==='none',null,{timeout:2000});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.locator('.sidebar-primary-item').first().focus();
    const before=await style('.composer-shell'); await page.locator('.composer-input').focus();
    assert.notEqual((await style('.composer-shell')).shadow,before.shadow);
    await page.keyboard.press('Tab'); assert.equal((await style('.composer-left button')).outline,'solid');
    const normal=await style('.send-btn'); await send.evaluate(el=>el.disabled=true);
    assert.notEqual((await style('.send-btn')).image,normal.image);
    await page.evaluate(()=>{
      const panel=document.createElement('div'); panel.id='highlight-check';
      panel.style.cssText='position:fixed;top:0;left:0;width:420px;padding:32px;display:grid;gap:20px;background:var(--cs-canvas);color:var(--cs-ink);z-index:9999';
      panel.innerHTML=`<div class="subagent-topology-node outcome-completed"><div class="subagent-topology-node-actions">
        <button class="subagent-topology-node-header"><span class="subagent-topology-avatar">A<span class="subagent-topology-status-icon"></span></span>
        <span class="subagent-topology-node-copy"><strong>子 Agent</strong><span>检查主题配色</span></span></button></div></div>
        <div class="settings-segment agent-capability-segment"><button class="settings-segment-item agent-capability-segment-btn active">子 Agent</button><button class="settings-segment-item">工具</button></div>
        <div class="plugins-segment"><button class="plugins-segment-btn active">已安装</button><button class="plugins-segment-btn">插件市场</button></div>
        <div class="plugins-card active"><button class="plugins-card-hit" style="padding:12px">Claude Studio</button></div>`;
      document.body.append(panel);
    });
    const check=page.locator('#highlight-check'),node=check.locator('.subagent-topology-node'),head=node.locator('button');
    const bg=el=>el.evaluate(e=>getComputedStyle(e).backgroundColor);
    const shadow=el=>el.evaluate(e=>getComputedStyle(e).boxShadow);
    await page.mouse.move(600,500);
    const idle=await bg(head), badge=await bg(node.locator('.subagent-topology-status-icon'));
    await check.screenshot({path:path.join(scratch,`idle-${mode}.png`)});
    await head.hover(); assert.notEqual(await bg(head),idle);
    await check.screenshot({path:path.join(scratch,`highlight-${mode}.png`)});
    for(const selector of ['.subagent-topology-node-actions','.subagent-topology-node-header','.agent-capability-segment-btn','.plugins-segment-btn.active']) {
      assert.ok(await check.locator(selector).evaluate(e=>{const r=getComputedStyle(e).borderTopLeftRadius;return parseFloat(r)>0 && r===getComputedStyle(e.parentElement).borderTopLeftRadius}),`${mode} ${selector} corners`);
    }
    const closed=await shadow(node); await node.evaluate(e=>e.classList.add('open'));
    assert.notEqual(await shadow(node),closed); assert.equal(await bg(node.locator('.subagent-topology-status-icon')),badge);
    await head.evaluate(e=>e.disabled=true); assert.equal(await bg(head),idle);
    const selected=check.locator('.plugins-card'),ring=await shadow(selected); await selected.hover(); assert.equal(await shadow(selected),ring);
    await check.evaluate(e=>e.remove());
    console.log(`${mode}: subagent hover, disabled, open, badge, segments and selected plugin OK`);
    const icons=await page.evaluate(async()=>{
      const preview=document.createElement('section'); preview.id='icon-preview';
      preview.style.cssText='position:fixed;inset:0 auto auto 0;z-index:99999;background:var(--cs-canvas);color:var(--cs-ink);width:540px;padding:32px;font:15px var(--cs-font-ui);display:grid;grid-template-columns:1fr 1fr;gap:20px';
      preview.innerHTML='<strong style="grid-column:1/-1;font-size:20px">Claude Jelly　·　工具与清单</strong>';
      document.body.append(preview);
      const kinds=['sparkles','sparkles','terminal','list-checks','file-text','folder','search','pencil-line','earth','wrench','bot','git-fork','workflow','pending','in_progress','completed','cancelled'];
      const names=['工具调用','思考','执行命令','更新清单','读取文件','列出目录','搜索','编辑文件','访问网页','其他工具','委派任务','分支任务','子代理分组','待处理','进行中','已完成','已取消'];
      const images=[];
      for(const [i,kind] of kinds.entries()) {
        const row=document.createElement('div'); row.style.cssText='display:flex;align-items:center;gap:12px';
        row.className=i===1?'thinking':i>=13?`todo-dock-row-${kind}`:'';
        const role=i===0||i===12?'tool-activity-icon':'tool-row-icon';
        row.innerHTML=(i>=13?'<span class="todo-dock-row-symbol" role="img" aria-label="'+names[i]+'">•</span>':`<span class="${role}"><svg width="15" height="15" class="lucide lucide-${kind}"><path d="M0 0h1"/></svg></span>`)+names[i];
        preview.append(row);
        const el=row.querySelector('svg')||row.firstElementChild;
        const style=getComputedStyle(el);
        if(!style.maskImage.startsWith('url(')||style.backgroundColor==='rgba(0, 0, 0, 0)')throw Error(kind+' missing icon');
        const img=new Image();img.src=style.maskImage.slice(5,-2); await img.decode(); images.push(img.src);
      }
      return new Set(images).size;
    });
    assert.equal(icons,16);
    await page.locator('#icon-preview').screenshot({path:path.join(scratch,`icons-${mode}.png`)});
    const iconMask=()=>page.locator('#icon-preview svg').first().evaluate(el=>getComputedStyle(el).maskImage);
    await page.evaluate(()=>document.documentElement.style.setProperty('--cs-jelly','#759fff'));
    assert.notEqual((await style('.composer-shell')).image,before.image);
    await page.emulateMedia({forcedColors:'active'}); assert.equal((await style('.composer-shell')).image,'none');
    assert.equal(await page.locator('.chat-surface').evaluate(e=>getComputedStyle(e,'::after').maskImage),'none');
    assert.equal(await iconMask(),'none');
    await page.emulateMedia({forcedColors:'none'}); await activate(true);
    assert.equal(await iconMask(),'none');
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--gel-rim')),'');
    for(const selector of ['.composer-shell','.main-pane','.send-btn','.thread-item.active']) assert.doesNotMatch((await style(selector)).image,/radial-gradient/);
    console.log(`${mode}: ${surfaces.length} glossy surfaces, press/reduced motion, focus, disabled, accent, forced colours and theme isolation OK`);
    await page.close();
  }
} finally {await browser.close()}
