import { pane, rows, messageBody, isUserRow } from './dom.mjs';
const KEY = 'local.claude-studio.workspace.v1';
const DEFAULT = { processColumn:true, fold:false, turnNav:false, headerHover:false, sendMotion:false, home:'classic', brand:'Claude Studio', image:'', schemes:[] };
export function validateWorkspace(raw) {
  const v = raw && typeof raw === 'object' ? raw : {}, result = {...DEFAULT};
  for (const key of ['processColumn','fold','turnNav','headerHover','sendMotion']) if (typeof v[key] === 'boolean') result[key] = v[key];
  if (v.home === 'studio') result.home = 'studio';
  if (typeof v.brand === 'string') result.brand = v.brand.slice(0,50);
  if (typeof v.image === 'string' && v.image.length < 360000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v.image)) result.image = v.image;
  result.schemes = Array.isArray(v.schemes) ? v.schemes.filter(x => x && typeof x.name === 'string' && x.core && typeof x.core === 'object').slice(0,12).map(x=>({name:x.name.slice(0,50),core:x.core})) : [];
  return result;
}
export function mountWorkspace({pi,shadow,container,notify,readPrefs,savePrefs}) {
  let stopped=false, timer, lastPane=null, navRows=[];
  const abort=new AbortController(), signal=abort.signal;
  let prefs;try{prefs=validateWorkspace(JSON.parse(localStorage.getItem(KEY)||'{}'));}catch{prefs=validateWorkspace({});}
  const make=(tag,content)=>{const node=document.createElement(tag);if(content)node.textContent=content;return node;};
  const button=(label,fn)=>{const node=make('button',label);node.type='button';node.addEventListener('click',fn,{signal});return node;};
  const section=(label,target=container)=>{const box=make('details'),body=make('div');box.append(make('summary',label),body);body.className='body';target.append(box);return body;};
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(prefs));}catch{notify('本机存储已满，布局设置未保存。');}};
  const style=make('style');document.head.append(style);
  const scoped=':root[data-plugin-theme^="plugin:local.claude-studio:"]';
  const nav=make('nav');nav.className='csw-turn-nav';nav.setAttribute('aria-label','已加载回合导航');shadow.append(nav);
  const localStyle=make('style');localStyle.textContent='.csw-turn-nav{position:fixed;right:8px;top:30%;display:grid;gap:5px;max-height:36vh;overflow:auto;pointer-events:auto;width:34px}.csw-turn-nav[hidden]{display:none}.csw-turn-nav button{border:1px solid var(--cs-line,#ddd);background:var(--cs-raised,#fff);color:var(--cs-ink,#222);border-radius:7px;min-height:28px;cursor:pointer}.csw-preview{white-space:pre-wrap;max-height:220px;overflow:auto;border:1px solid var(--cs-line,#ddd);padding:10px}.csw-brand-image{width:26px;height:26px;object-fit:contain}.csw-turn-nav button:focus-visible{outline:2px solid var(--cs-brand,#d97757)}';shadow.append(localStyle);
  const layout=section('布局、过程与回合导航');
  const controls=[];
  const apply=()=>{
    style.textContent=`${scoped} [data-csw-folded="true"]:not(:has(.permission-card,.asktool-card,.plan-approval-bar,[data-status="pending"])){display:none!important}
${prefs.processColumn?`${scoped} :is(.turn-process-body,.process-activity-group):not(:is(.turn-process-body,.process-activity-group) *):not([hidden]){box-shadow:inset 1px 0 var(--cs-line-soft);}`:''}
${prefs.headerHover?`${scoped} :is(.chat-header,.workspace-header) :is(.header-actions,.chat-header-actions){opacity:.2;transition:opacity .16s}${scoped} :is(.chat-header,.workspace-header):is(:hover,:focus-within) :is(.header-actions,.chat-header-actions){opacity:1}`:''}
${prefs.home==='studio'?`${scoped} .home-main-content{max-width:1100px;margin-inline:auto;display:flex;flex-direction:column;align-items:stretch;gap:24px}`:''}
${scoped} .composer-input{caret-color:var(--cs-brand)}
@media(prefers-reduced-motion:no-preference){${prefs.sendMotion?`${scoped} [data-csw-enter="user"]{animation:csw-enter .22s ease-out}`:''}}
@keyframes csw-enter{from{opacity:.25;transform:translateY(8px)}to{opacity:1;transform:none}}`;
    nav.hidden=!prefs.turnNav;
    const heading=shadow.querySelector('#panel-title');if(heading)heading.textContent=prefs.brand||'Claude Studio';
    let image=shadow.querySelector('.csw-brand-image');
    if(prefs.image){if(!image){image=make('img');image.className='csw-brand-image';image.alt='';shadow.querySelector('.brand')?.prepend(image);}image.src=prefs.image;}else image?.remove();
    for(const [key,input] of controls)input.checked=prefs[key];
    refresh();save();
  };
  for(const [key,label] of [['processColumn','纵向过程引导线'],['fold','收起普通思考与工具过程（审批始终可见）'],['turnNav','右侧常驻回合导航'],['headerHover','标题栏次要工具悬停显现'],['sendMotion','新用户消息轻移入']]){
    const row=make('label'),input=make('input');row.className='row';input.type='checkbox';input.checked=prefs[key];controls.push([key,input]);input.addEventListener('change',()=>{prefs[key]=input.checked;apply();},{signal});row.append(input,document.createTextNode(label));layout.append(row);
  }
  const home=make('select');home.setAttribute('aria-label','首页布局');for(const [value,label] of [['classic','经典首页'],['studio','宽幅 Studio 首页']]){const option=make('option',label);option.value=value;home.append(option);}home.value=prefs.home;home.addEventListener('change',()=>{prefs.home=home.value;apply();},{signal});layout.append(home);
  const processControls=new Map(), seen=new WeakSet();
  function refresh(){
    if(stopped)return;
    const current=pane();
    if(current!==lastPane){lastPane=current;nav.dataset.signature='';for(const [node,item] of processControls){node.removeAttribute('data-csw-folded');item.remove();}processControls.clear();}
    // PI owns grouped disclosures, their rails and their hidden state. Only
    // supply a fallback for standalone process blocks without a native header.
    const blocks='.turn-process-body,.process-activity-group';
    const fallback=new Set();
    if(prefs.fold && current && document.documentElement.matches(scoped)) {
      for(const node of current.querySelectorAll(blocks)) {
        if(node.parentElement?.closest(blocks) || node.closest('[hidden], [inert], [aria-hidden="true"]'))continue;
        if(node.querySelector('.permission-card,.asktool-card,.plan-approval-bar,[data-status="pending"],.tool-activity-header,.disclosure-collapse-rail'))continue;
        if(node.parentElement?.querySelector(':scope > .tool-activity-header') || node.previousElementSibling?.matches('.tool-activity-header'))continue;
        if(node.querySelector('.tool-row,.thinking-prose,.thinking-compact,.assistant-turn-fragment'))fallback.add(node);
      }
    }
    for(const [node,item] of processControls){
      if(fallback.has(node) && node.previousElementSibling===item)continue;
      node.removeAttribute('data-csw-folded');item.remove();processControls.delete(node);
    }
    for(const node of fallback){
      const sync=toggle=>{
        const count=node.querySelectorAll('.tool-row').length;
        const folded=node.dataset.cswFolded==='true';
        const label=folded ? (count ? `展开过程 · ${count} 个工具步骤` : '展开思考') : '收起过程';
        if(toggle.textContent!==label)toggle.textContent=label;
        toggle.setAttribute('aria-expanded',String(!folded));
      };
      let toggle=processControls.get(node);
      if(!toggle){
        toggle=button('',()=>{node.dataset.cswFolded=String(node.dataset.cswFolded!=='true');sync(toggle);});
        toggle.className='csw-process-toggle';node.before(toggle);node.dataset.cswFolded='true';processControls.set(node,toggle);
      }
      sync(toggle);
    }
    const loaded=rows();
    const signature=loaded.map((node,i)=>`${i}:${node.getAttribute('data-message-id')||node.getAttribute('data-minimap-id')||messageBody(node).slice(0,50)}`).join('|');
    if(nav.dataset.signature!==signature||loaded.some((node,i)=>node!==navRows[i])){navRows=loaded;nav.dataset.signature=signature;nav.replaceChildren(...loaded.map((node,i)=>{const control=button(String(i+1),()=>{if(node.isConnected)node.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});});control.title=`${isUserRow(node)?'你':'助手'} · ${messageBody(node).slice(0,90)}`;return control;}));}
    for(const node of loaded){if(!seen.has(node)){seen.add(node);if(initialized)node.setAttribute('data-csw-enter',isUserRow(node)?'user':'assistant');}}
  }
  let initialized=false;
  const brand=section('品牌与外观方案');const name=make('input');name.value=prefs.brand;name.maxLength=50;name.setAttribute('aria-label','工作台名称');name.addEventListener('change',()=>{prefs.brand=name.value;apply();},{signal});
  const imageInput=make('input');imageInput.type='file';imageInput.accept='image/png,image/jpeg,image/webp';imageInput.setAttribute('aria-label','本地品牌图片');
  imageInput.addEventListener('change',async()=>{const file=imageInput.files[0];if(!file)return;if(file.size>250000||!['image/png','image/jpeg','image/webp'].includes(file.type))return notify('请选择 250 KB 以内的 PNG/JPEG/WebP 图片。');const reader=new FileReader();reader.onload=()=>{if(stopped)return;prefs=validateWorkspace({...prefs,image:reader.result});apply();};reader.readAsDataURL(file);},{signal});
  const schemeName=make('input');schemeName.placeholder='方案名称';schemeName.maxLength=50;schemeName.setAttribute('aria-label','方案名称');const schemeList=make('div');schemeList.className='list';
  const renderSchemes=()=>{schemeList.replaceChildren(...prefs.schemes.map((scheme,index)=>{const row=make('div');row.className='row';row.append(button(scheme.name,async()=>{savePrefs(scheme.core);try{await pi.dispatch('plugin.call',{method:'studio.setTheme',args:{themeId:readPrefs().theme}});}catch{notify('排版已应用；主题切换失败，请在外观中重试。');}}),button('删除',()=>{prefs.schemes.splice(index,1);save();renderSchemes();}));return row;}));};
  const download=value=>{const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'})),a=make('a');a.href=url;a.download='claude-studio-appearance.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);};
  const upload=make('input');upload.type='file';upload.accept='.json';upload.setAttribute('aria-label','导入外观方案');upload.addEventListener('change',async()=>{try{const file=upload.files[0];if(!file||file.size>600000)throw new Error('请选择 600 KB 以内的方案文件');const data=JSON.parse(await file.text());if(stopped)return;if(data.format!=='claude-studio-appearance-v1')throw new Error('不是 Claude Studio 外观方案');prefs=validateWorkspace(data.workspace);savePrefs(data.core);name.value=prefs.brand;home.value=prefs.home;apply();renderSchemes();notify('外观偏好已导入。主题可在外观页应用；导入不会自动修改账户或消息。');}catch(error){notify(error.message);}upload.value='';},{signal});
  brand.append(name,imageInput,button('移除品牌图片',()=>{prefs.image='';apply();}),schemeName,button('保存当前外观方案',()=>{if(!schemeName.value.trim())return notify('请填写方案名称');const existing=prefs.schemes.findIndex(x=>x.name===schemeName.value.trim());const scheme={name:schemeName.value.trim(),core:readPrefs()};if(existing>=0)prefs.schemes[existing]=scheme;else if(prefs.schemes.length<12)prefs.schemes.push(scheme);else return notify('最多保存 12 个方案');save();renderSchemes();}),schemeList,button('导出外观偏好与方案',()=>download({format:'claude-studio-appearance-v1',core:readPrefs(),workspace:prefs})),upload);renderSchemes();
  const observer=new MutationObserver(records=>{
    if(records.every(record=>record.target.closest?.('.csw-process-toggle')))return;
    if(timer===undefined)timer=setTimeout(()=>{timer=undefined;refresh();},250);
  });
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','inert','data-status','data-visible']});
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-plugin-theme']});
  apply();initialized=true;
  return()=>{stopped=true;abort.abort();observer.disconnect();clearTimeout(timer);for(const [node,item] of processControls){node.removeAttribute('data-csw-folded');item.remove();}document.querySelectorAll('[data-csw-enter]').forEach(node=>node.removeAttribute('data-csw-enter'));style.remove();nav.remove();localStyle.remove();shadow.querySelector('.csw-brand-image')?.remove();};
}
