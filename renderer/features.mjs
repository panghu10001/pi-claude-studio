import { mountContextCard } from './context-card.mjs';
import { mountWorkspace } from './workspace.mjs';
import { pane, visible, rows, text, messageBody, isUserRow, domSessionId } from './dom.mjs';
import { trackSession } from './session.mjs';
import {mountCustomize} from './customize.mjs';
import {ANIMATIONS, AUTO_ANIMATION, createClawdPlayer} from './clawd.mjs';
const KEY = 'local.claude-studio.extras.v1';
const DB_NAME = 'local.claude-studio.stickers';
const MAX_FILE = 10 * 1024 * 1024;
const MAX_TOTAL = 128 * 1024 * 1024;
const ACCEPT = '.webm,.gif,.webp,.png,.apng,.tgs,.json';
const MIME = {webm:'video/webm',gif:'image/gif',webp:'image/webp',png:'image/png',apng:'image/apng',tgs:'application/gzip',json:'application/json'};
const STATES = ['idle','busy','done','error','awaiting','typing','sleep'];
const STATE_NAMES = ['空闲','思考 / 工作','完成','错误','等待操作','输入中','睡眠'];

export function validateExtraPrefs(raw) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const snippets = Array.isArray(r.snippets) ? r.snippets.filter(s=>s && typeof s.name==='string' && typeof s.text==='string').slice(0,30).map(s=>({name:s.name.slice(0,50),text:s.text.slice(0,8000)})) : [];
  const mapping = {};
  for(const state of STATES) if(typeof r.mapping?.[state]==='string' && r.mapping[state].length<100) mapping[state]=r.mapping[state];
  const bookmarks = Array.isArray(r.bookmarks) ? r.bookmarks.filter(x=>x&&typeof x.key==='string'&&typeof x.label==='string').slice(0,100).map(x=>({key:x.key.slice(0,180),label:x.label.slice(0,180),excerpt:typeof x.excerpt==='string'?x.excerpt.slice(0,240):'',day:typeof x.day==='string'?x.day:''})) : [];
  const usage = r.usage && typeof r.usage==='object' && !Array.isArray(r.usage) ? {day:typeof r.usage.day==='string'?r.usage.day:'',days:Number.isSafeInteger(r.usage.days)?Math.max(0,r.usage.days):0,opens:Number.isSafeInteger(r.usage.opens)?Math.max(0,r.usage.opens):0} : {day:'',days:0,opens:0};
  return {sound:r.sound===true,volume:Number.isFinite(r.volume)?Math.min(.5,Math.max(0,r.volume)):.12,random:r.random===true,mapping,snippets,bookmarks,usage,builtin:Object.hasOwn(ANIMATIONS,r.builtin)?r.builtin:'auto'};
}
export function classifySticker(name) {
  const ext = String(name).split('.').pop().toLowerCase();
  return Object.hasOwn(MIME,ext) ? ext : null;
}
export function estimateVisibleTokens(value) {
  const chars = Array.from(String(value ?? ''));
  let cjk = 0;
  for (const char of chars) if (/[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff]/u.test(char)) cjk++;
  return Math.ceil(cjk + (chars.length - cjk) / 4);
}
function el(tag, props={}, children=[]) {
  const node=document.createElement(tag);
  for(const [k,v] of Object.entries(props)) {
    if(k==='text') node.textContent=v;
    else if(k==='class') node.className=v;
    else if(k.startsWith('on')) node.addEventListener(k.slice(2),v);
    else node.setAttribute(k,String(v));
  }
  for(const c of children) node.append(c);
  return node;
}
function saveBlob(blob,name) {
  const url=URL.createObjectURL(blob);
  const a=el('a',{href:url,download:name});
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function openDb() {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB_NAME,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('files',{keyPath:'id'});
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
function store(db,mode,operation) {
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('files',mode), request=operation(tx.objectStore('files'));
    tx.oncomplete=()=>resolve(request?.result);
    tx.onerror=()=>reject(tx.error);
    tx.onabort=()=>reject(tx.error || new Error('动画存储已取消'));
  });
}

export function mountFeatures({pi, shadow, container, notify=()=>{}, readPrefs, savePrefs}) {
  let disposed=false, db=null, audio=null;
  let petUrl=null, petAnimation=null, selected=null, observer=null, updateTimer=null, randomTimer=null, tgsPlayer=null, playVersion=0;
  let activeSessionId='';
  const sessionEventCleanups=[];
  const abort=new AbortController(), signal=abort.signal;
  const resources=[];
  const cleanup=()=>{if(disposed)return;disposed=true;abort.abort();for(const off of resources.reverse()){try{off();}catch(error){console.warn('[Claude Studio] feature cleanup failed',error);}}};
  try {
  let prefs=validateExtraPrefs({});
  try { prefs=validateExtraPrefs(JSON.parse(localStorage.getItem(KEY)||'{}')); } catch {}
  const save=()=>{ try{localStorage.setItem(KEY,JSON.stringify(prefs));}catch{notify('浏览器存储不可用，本次设置仅在当前窗口有效。');} };
  const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
  if(prefs.usage.day!==today()){prefs.usage.day=today();prefs.usage.days+=1;}
  prefs.usage.opens+=1;save();
  const style=el('style',{text:`
  .csx { display:grid;gap:12px;font:13px/1.55 var(--cs-font-ui,system-ui);color:var(--cs-ink,#292821) }
  .csx details {border:1px solid var(--cs-line,#dedcd3);border-radius:10px;background:var(--cs-panel,#f5f4ee);padding:10px}
  .csx summary {cursor:pointer;font-weight:600;list-style-position:inside}
  .csx .body {display:grid;gap:9px;margin-top:12px}
  .csx .row {display:flex;gap:7px;align-items:center;flex-wrap:wrap}
  .csx button,.csx select,.csx input,.csx textarea {font:inherit;color:inherit;background:var(--cs-editor,#fff);border:1px solid var(--cs-line,#dedcd3);border-radius:7px;padding:6px 9px;box-sizing:border-box}
  .csx button {cursor:pointer;min-height:30px}
  .csx button:hover {background:var(--cs-hover,#00000008)}
  .csx button:focus-visible,.csx input:focus-visible,.csx select:focus-visible,.csx textarea:focus-visible {outline:2px solid var(--cs-brand,#d97757);outline-offset:2px}
  .csx .list {display:grid;gap:5px;max-height:180px;overflow:auto}.csx .list button {text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.csx .nav-item {display:grid;grid-template-columns:minmax(0,1fr) 32px 32px;gap:5px;align-items:stretch}.csx .nav-go {min-width:0;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.csx .bookmark-toggle,.csx .message-copy {padding-inline:4px;color:var(--cs-muted,#737169)}.csx .bookmark-toggle[data-active="true"] {color:var(--cs-action,#b75638);background:var(--cs-hover,#00000008)}
.csx .file-item {grid-template-columns:minmax(0,1fr) auto}.csx .file-copy {white-space:nowrap}
  .csx .bookmark-list {display:grid;gap:5px;padding-top:3px}.csx .bookmark-list button {text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.csx .subheading {margin:9px 0 0;color:var(--cs-secondary,#5e5d56);font-size:11px;font-weight:650;letter-spacing:.04em}
  .csx .stat-grid {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.csx .stat {min-width:0;padding:9px 8px;border:1px solid var(--cs-line,#dedcd3);border-radius:9px;background:var(--cs-inset,#eeece4)}.csx .stat strong {display:block;font-size:17px;line-height:1.2;color:var(--cs-ink,#292821);font-variant-numeric:tabular-nums}.csx .stat span {display:block;margin-top:3px;color:var(--cs-muted,#737169);font-size:10px;line-height:1.35}
  .csx input[type=search],.csx textarea {width:100%}.csx input[type=checkbox] {accent-color:var(--cs-action,#b75638)}
  .csx small,.csx .muted {color:var(--cs-muted,#737169);font-size:11px}
  .csx .sticker-grid {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;max-height:240px;overflow:auto}
  .csx .sticker {overflow:hidden;padding:5px;display:grid;gap:3px;align-content:start}.csx .sticker img,.csx .sticker video {width:100%;height:72px;object-fit:contain;pointer-events:none}
  .csx .sticker span {font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .csx .mapping {display:grid;grid-template-columns:70px 1fr;gap:5px;align-items:center}.csx .mapping select {width:100%}
  .csx .primary {background:var(--cs-action,#b75638);color:#fff}.csx .primary:hover {background:var(--cs-action-hover,#a84b30)}
  #pet[data-custom-animation] > :is(svg,.pixels,.crab,.pet-art,.pet-sprite) {visibility:hidden}
  .csx-pet-media {position:absolute;top:0;left:10%;width:80%;height:76%;object-fit:contain;pointer-events:none}
  `});
  shadow.append(style);
  resources.push(()=>style.remove());
  const root=el('div',{class:'csx'});container.append(root);
  resources.push(()=>root.remove());
  const customizeCleanup=mountCustomize({shadow,container:root,notify});
  resources.push(customizeCleanup);
  const workspaceCleanup=mountWorkspace({pi,shadow,container:root,notify,readPrefs,savePrefs});
  resources.push(workspaceCleanup);
  const section=(title,open=false)=>{
    const details=el('details',open?{open:''}:{}), body=el('div',{class:'body'});
    details.append(el('summary',{text:title}),body);root.append(details);return body;
  };
  const button=(label,action,cls='')=>el('button',{type:'button',text:label,class:cls,onclick:action});
  const hint=s=>el('small',{text:s});
  const contextUI=mountContextCard({shadow,pi});
  resources.push(()=>contextUI.dispose());

  const builtinSection=section('旧动画库 · 手动预览');
  const legacyPreview=el('div',{class:'csx-legacy-preview','aria-label':'旧动画预览'});builtinSection.append(legacyPreview);
  legacyPreview.style.cssText='position:relative;width:140px;height:100px';
  const builtinPlayer=createClawdPlayer(shadow,legacyPreview);
  resources.push(()=>builtinPlayer.dispose());
  const builtinSelect=el('select',{'aria-label':'内置 Clawd 动作'});
  for(const [name,label] of Object.entries(ANIMATIONS))builtinSelect.append(el('option',{value:name,text:label}));
  builtinSelect.value=prefs.builtin==='auto'?'LookingAround':prefs.builtin;
  builtinSelect.addEventListener('change',()=>{prefs.builtin=builtinSelect.value;selected=null;playVersion++;clearMedia();save();builtinPlayer.play(prefs.builtin);},{signal});
  builtinSection.append(builtinSelect,button('预览动作',()=>builtinPlayer.play(builtinSelect.value)),hint('保留已有动画供手动预览；输入栏小蟹使用原版 DSH 调度。'));
  builtinSection.parentElement.addEventListener('toggle',()=>builtinPlayer.sync(),{signal});
  document.addEventListener('visibilitychange',()=>builtinPlayer.sync(),{signal});
  const copy=async value=>{try{await navigator.clipboard.writeText(value);notify('已复制到剪贴板');}catch{notify('剪贴板未获授权，请使用 PI 的原生复制按钮。');}};
  const nav=section('消息目录、搜索与书签',true);
  const navStatus=el('small',{text:'仅读取当前界面已加载的消息。'});
  const search=el('input',{type:'search',placeholder:'搜索当前对话…','aria-label':'搜索当前对话'});
  const result=el('div',{class:'list'}), navList=el('div',{class:'list'}), bookmarkList=el('div',{class:'bookmark-list'});
  const sessionKey=()=>{const value=domSessionId()||activeSessionId;return value?`session-${hash(value)}`:'';};
  const hash=value=>{let h=2166136261;for(const char of String(value)){h^=char.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0).toString(36);};
  const bookmarkKey=(row,index)=>`${sessionKey()}:${row.getAttribute('data-minimap-id')||row.getAttribute('data-message-id')||row.getAttribute('data-turn-id')||`${index}-${hash(messageBody(row).slice(0,500))}`}`;
  const navLabel=(row,index)=>`${index+1} · ${isUserRow(row)?'你':'Claude'} · ${messageBody(row).slice(0,70)||'工具 / 思考'}`;
  const renderBookmarks=()=>{
    const loaded=rows();
    bookmarkList.replaceChildren(...prefs.bookmarks.map(item=>{
      const index=loaded.findIndex((row,i)=>bookmarkKey(row,i)===item.key);
      return button(`${item.label}${index<0?' · 未加载':''}`,()=>{
        if(index<0){notify('这个书签对应的消息当前未加载，请先用 PI 原生会话加载历史。','error');return;}
        loaded[index].scrollIntoView({behavior:'smooth',block:'center'});
      },'nav-go');
    }));
    if(!prefs.bookmarks.length)bookmarkList.append(hint('点击消息右侧的 ☆ 保存书签；仅保存在本机。'));
  };
  const toggleBookmark=(row,index)=>{
    if(!sessionKey())return notify('当前会话身份尚未确认，请稍后保存书签。');
    const key=bookmarkKey(row,index),found=prefs.bookmarks.findIndex(item=>item.key===key);
    if(found>=0)prefs.bookmarks.splice(found,1);
    else prefs.bookmarks.unshift({key,label:navLabel(row,index),excerpt:messageBody(row).slice(0,240),day:today()});
    save();refreshNav();
  };
  const refreshNav=()=>{
    const messages=rows(),rawId=domSessionId()||activeSessionId,prefix=sessionKey();
    if(rawId&&prefix)for(const item of prefs.bookmarks){if(item.key.startsWith(`${rawId}:`))item.key=`${prefix}${item.key.slice(rawId.length)}`;}
    navList.replaceChildren(...messages.map((row,i)=>{
      const body=messageBody(row),item=el('div',{class:'nav-item'}),key=bookmarkKey(row,i),marked=prefs.bookmarks.some(bookmark=>bookmark.key===key);
      item.append(button(navLabel(row,i),()=>row.scrollIntoView({behavior:'smooth',block:'start'}),'nav-go'));
      const copyMessage=button('⧉',()=>body?copy(body):notify('这条消息没有可复制的可见文本。'),'message-copy');
      copyMessage.setAttribute('aria-label','复制这条消息');copyMessage.title='复制这条消息';copyMessage.disabled=!body;
      item.append(copyMessage);
      const mark=button(marked?'★':'☆',()=>toggleBookmark(row,i),'bookmark-toggle');
      mark.dataset.active=String(marked);mark.setAttribute('aria-pressed',String(marked));mark.setAttribute('aria-label',marked?'移除书签':'保存书签');mark.title=marked?'移除书签':'保存书签';item.append(mark);return item;
    }));
    renderBookmarks();
    navStatus.textContent=`当前已加载 ${messages.length} 条消息 · 已保存 ${prefs.bookmarks.length} 个书签；虚拟列表中未加载的历史请使用 PI 原生搜索。`;
  };
  search.addEventListener('input',()=>{
    const q=search.value.trim().toLocaleLowerCase();result.replaceChildren();if(!q)return;
    const matches=rows().filter(row=>messageBody(row).toLocaleLowerCase().includes(q));
    result.append(hint(`找到 ${matches.length} 条已加载消息`));
    for(const [i,row] of matches.entries())result.append(button(`${i+1} · ${messageBody(row).slice(0,90)}`,()=>row.scrollIntoView({behavior:'smooth',block:'center'}),'nav-go'));
  },{signal});
  nav.append(navStatus,button('刷新消息目录',refreshNav),navList,search,result,el('div',{class:'subheading',text:'已保存书签'}),bookmarkList);

  const filesSection=section('已加载文件索引');
  const fileStatus=el('small',{text:'只扫描当前会话可见消息 DOM 中的路径与链接；不读取会话存储。'}),fileList=el('div',{class:'list'});
  const filePath=value=>{
    const path=String(value??'').trim().replace(/^[`"'([{]+|[`"')\]},.;:!?]+$/g,'');
    if(!path||path.length>512||/[\u0000-\u001f]/.test(path))return '';
    if(/^(?:[A-Za-z]:[\\/]|\\\\|\/(?!\/)|~\/)/.test(path))return path;
    return /^(?:\.{1,2}[\\/])?[^\\/\s<>:"|?*]+(?:[\\/][^\\/\s<>:"|?*]+)+$/.test(path)?path:'';
  };
  const textPaths=/(?:[A-Za-z]:[\\/](?:[^\\/\s<>:"|?*]+[\\/])*[^\\/\s<>:"|?*]+|\\\\[^\\/\s<>:"|?*]+\\[^\\/\s<>:"|?*]+(?:\\[^\\/\s<>:"|?*]+)*|(?<![:/])\/(?:[\w.@+-]+\/)+[\w.@+-]+|~\/(?:[\w.@+-]+\/)*[\w.@+-]+)/gu;
  const refreshFiles=()=>{
    const current=pane(),messages=current?rows().filter(row=>current.contains(row)&&visible(row)):[],entries=new Map();
    const add=(value,row,kind)=>{
      const label=kind==='path'?filePath(value):value;
      if(!label)return;
      const normalized=kind==='path'&&/^[A-Za-z]:[\\/]/.test(label)?label.replaceAll('\\','/').toLocaleLowerCase():label;
      const key=`${kind}:${normalized}`;
      if(!entries.has(key))entries.set(key,{label,row});
    };
    for(const row of messages){
      for(const node of row.querySelectorAll('[data-file-path],a[href]')){
        if(!visible(node)||node.closest('.message-actions,button,[aria-hidden="true"],[hidden]'))continue;
        if(node.hasAttribute('data-file-path'))add(node.getAttribute('data-file-path'),row,'path');
        if(node.matches('a[href]')){
          const raw=node.getAttribute('href');if(!raw||raw.startsWith('#'))continue;
          try{const url=new URL(raw,document.baseURI);if(['http:','https:','file:'].includes(url.protocol)&&!url.username&&!url.password)add(url.href,row,'link');}catch{}
        }
      }
      for(const match of messageBody(row).matchAll(textPaths))add(match[0],row,'path');
    }
    fileList.replaceChildren();
    for(const entry of entries.values()){
      const item=el('div',{class:'nav-item file-item'}),go=button(entry.label,()=>{if(entry.row.isConnected&&pane()?.contains(entry.row))entry.row.scrollIntoView({behavior:'smooth',block:'center'});},'nav-go');
      go.title=entry.label;item.append(go);
      const copyFile=button('复制',()=>copy(entry.label),'file-copy');copyFile.setAttribute('aria-label','复制文件路径或链接');item.append(copyFile);fileList.append(item);
    }
    if(!entries.size)fileList.append(hint('当前已加载的可见消息中没有可识别的文件路径或链接。'));
    fileStatus.textContent=`已索引 ${entries.size} 个不同路径 / 链接 · 来源为当前可见的 ${messages.length} 条消息。`;
  };
  filesSection.append(fileStatus,button('刷新文件索引',refreshFiles),fileList);
  refreshFiles();

  const exportBody=section('对话导出');
  const markdown=()=>rows().map(row=>`## ${isUserRow(row)?'用户':'助手'}\n\n${messageBody(row)}`).join('\n\n---\n\n');
  exportBody.append(el('div',{class:'row'},[
    button('导出当前对话 .md',()=>{const md=markdown();if(!md)return notify('当前没有已加载的消息');saveBlob(new Blob([md],{type:'text/markdown;charset=utf-8'}),'claude-conversation.md');}),
    button('复制当前对话',()=>{const md=markdown();if(!md)return notify('当前没有已加载的消息');return copy(md);})
  ]),hint('导出当前已加载的可见文本；代码保留文本，公式、附件与历史全文请使用 PI 原生导出。'));


  const activity=section('活跃度 · 仅本机可见',true),activityGrid=el('div',{class:'stat-grid'}),activityNote=hint('不会读取账单、token 或未加载的历史。');
  const stat=(value,label)=>el('div',{class:'stat'},[el('strong',{text:String(value)}),el('span',{text:label})]);
  const refreshActivity=()=>{
    if(prefs.usage.day!==today()){prefs.usage.day=today();prefs.usage.days+=1;save();}
    const visible=rows(),messages=visible.map(messageBody),chars=messages.reduce((total,value)=>total+Array.from(value).length,0);
    activityGrid.replaceChildren(stat(visible.length,'当前已加载消息'),stat(chars.toLocaleString(),'可见文本字符'),stat(prefs.usage.days,'本机使用天数'));
    activityNote.textContent=`仅统计当前界面已加载消息；本机记录 ${prefs.usage.opens} 次工作台加载 · ${prefs.usage.days} 个自然日。不会生成历史热力图。`;
  };
  activity.append(activityGrid,button('刷新当前数据',refreshActivity),activityNote);refreshActivity();

  const sounds=section('完成提示音');
  const soundCheck=el('input',{type:'checkbox','aria-label':'启用完成提示音'});soundCheck.checked=prefs.sound;
  const volume=el('input',{type:'range',min:0,max:50,value:Math.round(prefs.volume*100),'aria-label':'提示音音量'});
  async function chime() {
    if(disposed||prefs.volume<=0)return;
    try {
      const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
      audio ||= new Audio();await audio.resume();
      for(const [i,f] of [660,880].entries()) {
        const osc=audio.createOscillator(),gain=audio.createGain(),at=audio.currentTime+i*.14;
        osc.type='sine';osc.frequency.value=f;gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(prefs.volume,at+.015);gain.gain.exponentialRampToValueAtTime(.001,at+.28);
        osc.connect(gain);gain.connect(audio.destination);osc.start(at);osc.stop(at+.3);
      }
    }catch{notify('提示音暂不可用，请检查系统声音设置。');}
  }
  soundCheck.addEventListener('change',()=>{prefs.sound=soundCheck.checked;save();if(prefs.sound)void chime();},{signal});
  volume.addEventListener('input',()=>{prefs.volume=Number(volume.value)/100;save();},{signal});
  sounds.append(el('label',{class:'row'},[soundCheck,document.createTextNode('当前会话结束时播放提示音')]),volume,button('试听',chime),hint('浏览器声音需要一次点击授权。切换会话不会误报完成。'));

  const stickers=section('Clawdee 动画库 · 批量导入');
  const files=el('input',{type:'file',multiple:'',accept:ACCEPT,'aria-label':'批量导入桌宠动画'});
  const folder=el('input',{type:'file',multiple:'',webkitdirectory:'',accept:ACCEPT,'aria-label':'导入动画文件夹'});
  const stickerStatus=el('small',{text:'支持 GIF / WebP / PNG / APNG / WebM / TGS / Lottie JSON。'}), gallery=el('div',{class:'sticker-grid'}),mapping=el('div',{class:'mapping'});
  const random=el('input',{type:'checkbox','aria-label':'随机播放动画'});random.checked=prefs.random;
  const importedUrls=new Set();let items=[];
  const pet=()=>legacyPreview;
  function clearMedia() {
    playVersion++;
    petAnimation?.destroy();petAnimation=null;
    if(petUrl){URL.revokeObjectURL(petUrl);petUrl=null;}
    const target=pet();target?.querySelectorAll('.csx-pet-media').forEach(n=>n.remove());target?.removeAttribute('data-custom-animation');
  }
  async function play(item) {
    clearMedia();selected=item?.id||null;
    const generation=++playVersion;
    if(!item||disposed)return;
    const target=pet();if(!target)return notify('桌宠尚未就绪');
    try {
      if(item.ext==='tgs'||item.ext==='json') {
        let json;
        if(item.ext==='tgs') {
          if(typeof DecompressionStream==='undefined')throw new Error('当前宿主不支持 TGS 解压');
          const stream=item.blob.stream().pipeThrough(new DecompressionStream('gzip'));
          const reader=stream.getReader();let size=0;const chunks=[];
          while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>16*1024*1024){await reader.cancel();throw new Error('TGS 解压结果过大');}chunks.push(value);}
          json=JSON.parse(await new Blob(chunks).text());
        } else json=JSON.parse(await item.blob.text());
        if(json.assets?.some(a=>a.p&&!String(a.p).startsWith('data:')) || json.fonts?.list?.some(f=>f.fPath&&!String(f.fPath).startsWith('data:')))throw new Error('动画含外部资源，未加载');
        if(!Array.isArray(json.layers)||!Number.isFinite(json.fr)||json.fr<=0)throw new Error('不是有效的 Lottie 动画');
        tgsPlayer ||= import('./vendor/lottie.mjs');const mod=await tgsPlayer;
        if(disposed||generation!==playVersion)return;
        const box=el('span',{class:'csx-pet-media'});target.append(box);target.setAttribute('data-custom-animation','true');
        petAnimation=mod.default.loadAnimation({container:box,renderer:'svg',loop:true,autoplay:shadow.querySelector('#dock')?.dataset.motion!=='off'&&!matchMedia('(prefers-reduced-motion: reduce)').matches,animationData:json,rendererSettings:{progressiveLoad:true}});
      } else {
        const url=URL.createObjectURL(item.blob);petUrl=url;
        const media=el(item.ext==='webm'?'video':'img',{class:'csx-pet-media',src:url,'aria-hidden':'true'});
        if(media.tagName==='VIDEO'){media.loop=true;media.muted=true;media.playsInline=true;if(shadow.querySelector('#dock')?.dataset.motion!=='off'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)void media.play().catch(()=>{});}
        media.addEventListener('error',()=>{if(selected===item.id){clearMedia();notify('此动画无法解码，已恢复默认桌宠。');}},{once:true});
        target.append(media);target.setAttribute('data-custom-animation','true');
      }
    } catch(err){if(disposed||generation!==playVersion)return;clearMedia();notify('动画未播放：'+err.message);}
  }
  const renderMapping=()=>{
    mapping.replaceChildren();
    STATES.forEach((state,i)=>{
      const select=el('select',{'aria-label':STATE_NAMES[i]+'动画'});
      select.append(el('option',{value:'',text:'默认像素动画'}));
      for(const item of items)select.append(el('option',{value:item.id,text:item.name}));
      select.value=prefs.mapping[state]||'';
      select.addEventListener('change',()=>{prefs.mapping[state]=select.value;save();},{signal});
      mapping.append(el('label',{text:STATE_NAMES[i]}),select);
    });
  };
  async function reloadGallery() {
    if(!db||disposed)return;
    items=await store(db,'readonly',s=>s.getAll());if(disposed)return;
    importedUrls.forEach(u=>URL.revokeObjectURL(u));importedUrls.clear();gallery.replaceChildren();
    const total=items.reduce((n,x)=>n+x.blob.size,0);
    stickerStatus.textContent=`已导入 ${items.length} 个动作 · ${(total/1048576).toFixed(1)} MB / 128 MB`;
    for(const item of items) {
      const b=button('',()=>void play(item));b.className='sticker';b.title=item.name;
      if(!['tgs','json'].includes(item.ext)) {
        const url=URL.createObjectURL(item.blob);importedUrls.add(url);
        const preview=el(item.ext==='webm'?'video':'img',{src:url,loading:'lazy','aria-hidden':'true'});
        if(preview.tagName==='VIDEO'){preview.muted=true;preview.preload='metadata';}b.append(preview);
      } else b.append(el('span',{text:'✦ TGS / Lottie',style:'height:72px;display:grid;place-items:center'}));
      b.append(el('span',{text:item.name}));gallery.append(b);
    }
    renderMapping();
  }
  async function importFiles(list) {
    if(!db)return notify('本机动画存储暂不可用');
    files.disabled=folder.disabled=true;
    let used=items.reduce((n,x)=>n+x.blob.size,0),count=items.length,ok=0,skipped=0;
    try {
      for(const file of list) {
        if(disposed)break;
        const ext=classifySticker(file.name);
        if(!ext||file.size<=0||file.size>MAX_FILE||count>=256||used+file.size>MAX_TOTAL){skipped++;continue;}
        const id=crypto.randomUUID();
        await store(db,'readwrite',s=>s.put({id,name:file.name.slice(0,100),ext,blob:new Blob([file],{type:MIME[ext]})}));
        used+=file.size;count++;ok++;
      }
      await reloadGallery();notify(`已导入 ${ok} 个动作${skipped?`，跳过 ${skipped} 个不支持或超限文件`:''}`);
    } catch(err){notify('导入中断：'+err.message);}finally{files.disabled=folder.disabled=false;files.value=folder.value='';}
  }
  files.addEventListener('change',()=>void importFiles([...files.files]),{signal});folder.addEventListener('change',()=>void importFiles([...folder.files]),{signal});
  random.addEventListener('change',()=>{prefs.random=random.checked;save();},{signal});
  stickers.append(hint('可以批量导入 Clawdee 或其他小蟹动画文件；支持选择整个文件夹。ZIP 请先解压。'),files,folder,stickerStatus,
    el('div',{class:'row'},[button('恢复默认桌宠',()=>{selected=null;clearMedia();}),button('随机一个动作',()=>items.length?void play(items[Math.floor(Math.random()*items.length)]):notify('请先导入动画'))]),
    gallery,
    button('清空动画库',async()=>{if(!window.confirm('清空所有已导入的桌宠动画？'))return;selected=null;clearMedia();prefs.mapping={};save();if(db)await store(db,'readwrite',s=>s.clear());await reloadGallery();}),
    hint('每个文件最多 10 MB，最多 256 个、总计 128 MB；文件仅保存在本机。'));
  openDb().then(value=>{if(disposed){value.close();return;}db=value;void reloadGallery().catch(()=>notify('动画列表读取失败'));}).catch(()=>{stickerStatus.textContent='动画存储不可用：请检查应用的本地存储设置。';files.disabled=folder.disabled=true;});

  let currentState='idle';
  const update=()=>{
    updateTimer=null;if(disposed)return;
    const dock=shadow.querySelector('#dock');
    const state=STATES.includes(dock?.dataset.state)?dock.dataset.state:'idle';
    const changed=state!==currentState;
    if(changed&&state==='done'&&prefs.sound)void chime();
    currentState=state;
    // The original DSH mascot owns automatic playback. Legacy media is manual only.
    builtinPlayer.sync();
    const motion=dock?.dataset.motion!=='off'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    petAnimation?.[motion?'play':'pause']();
    const video=pet()?.querySelector('video.csx-pet-media');
    if(video){if(motion)void video.play().catch(()=>{});else video.pause();}
    if(changed&&selected){selected=null;playVersion++;clearMedia();}
  };
  observer=new MutationObserver(()=>{if(updateTimer===null)updateTimer=setTimeout(update,100);});
  const dock=shadow.querySelector('#dock');
  if(dock)observer.observe(dock,{attributes:true,attributeFilter:['data-state','data-motion']});
  sessionEventCleanups.push(trackSession(pi,id=>{
    if(disposed)return;
    activeSessionId=id;contextUI.hide();refreshNav();refreshFiles();refreshActivity();
  }));
  resources.push(()=>{playVersion++;for(const off of sessionEventCleanups.splice(0))try{off();}catch{}observer?.disconnect();clearTimeout(updateTimer);clearInterval(randomTimer);clearMedia();importedUrls.forEach(u=>URL.revokeObjectURL(u));db?.close();void audio?.close().catch(()=>{});});
  refreshNav();update();
  return cleanup;
  } catch(error) { cleanup();throw error; }
}
