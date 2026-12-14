const KEY='local.claude-studio.customize.v1';
const DEFAULT={accent:'',codeSize:13,composerGap:16,uiScale:100,compactTools:false,softMotion:true,hideExtraToolbar:false,statusSide:'right'};
export function validateCustomize(value) {
  const v=value&&typeof value==='object'?value:{};
  const n={...DEFAULT};
  for(const k of ['compactTools','softMotion','hideExtraToolbar'])if(typeof v[k]==='boolean')n[k]=v[k];
  for(const [k,min,max] of [['codeSize',11,18],['composerGap',4,36],['uiScale',85,120]])if(Number.isFinite(v[k]))n[k]=Math.round(Math.max(min,Math.min(max,v[k])));
  if(typeof v.accent==='string'&&/^#[0-9a-f]{6}$/i.test(v.accent))n.accent=v.accent;
  if(v.statusSide==='left')n.statusSide='left';
  return n;
}
export function mountCustomize({shadow,container,notify}) {
  let prefs=validateCustomize({});
  try{prefs=validateCustomize(JSON.parse(localStorage.getItem(KEY)||'{}'));}catch{}
  const attr='data-cs-customize';
  const root=document.documentElement,previous=root.getAttribute(attr),id=crypto.randomUUID();root.setAttribute(attr,id);
  const style=document.createElement('style');style.id='claude-studio-customize';document.head.append(style);
  const box=document.createElement('details');box.className='csx-customize';
  box.innerHTML='<summary>更多外观与布局</summary><div class="body"></div>';
  container.prepend(box);const body=box.querySelector('.body');
  const apply=()=>{
    const s=`:root[data-plugin-theme^="plugin:local.claude-studio:"][${attr}="${id}"]`;
    style.textContent=`${s}{--cs-code-size:${prefs.codeSize}px;${prefs.accent?`--cs-brand:${prefs.accent};--ds-focus:${prefs.accent};`:''}}
${prefs.uiScale!==100?`${s} .app-shell{--font-scale:${prefs.uiScale/100};}`:''}
${s} .composer-stack{padding-bottom:${prefs.composerGap}px;}
${prefs.compactTools?`${s} .tool-row{margin-block:1px;} ${s} .tool-row-header{min-height:20px;font-size:12px;padding-block:1px;}`:''}
${prefs.hideExtraToolbar?`${s} .message-actions{opacity:.22;transition:opacity .15s;} ${s} .message-row:is(:hover,:focus-within) .message-actions{opacity:1;}`:''}
${prefs.statusSide==='left'?`${s} .thread-item-status{order:-1;margin-inline:0 5px;}`:''}
${!prefs.softMotion?`${s} :is(.composer-shell,.thread-item,.context-menu){transition:none!important;}`:''}`;
    try{localStorage.setItem(KEY,JSON.stringify(prefs));}catch{}
  };
  const range=(key,label,min,max,unit)=>{
    const row=document.createElement('label');row.className='row';
    const text=document.createElement('span');const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.value=prefs[key];input.setAttribute('aria-label',label);
    const update=()=>{text.textContent=`${label} · ${prefs[key]}${unit}`;};update();
    input.addEventListener('input',()=>{prefs[key]=Number(input.value);update();apply();});row.append(text,input);body.append(row);
  };
  range('codeSize','代码字号',11,18,' px');range('composerGap','输入框底部留白',4,36,' px');range('uiScale','界面字体比例',85,120,'%');
  for(const [key,label] of [['compactTools','紧凑工具行'],['softMotion','柔和过渡效果'],['hideExtraToolbar','消息操作按钮悬停显现']]) {
    const row=document.createElement('label');row.className='row';const input=document.createElement('input');input.type='checkbox';input.checked=prefs[key];input.addEventListener('change',()=>{prefs[key]=input.checked;apply();});row.append(input,document.createTextNode(label));body.append(row);
  }
  const colorRow=document.createElement('label');colorRow.className='row';colorRow.textContent='装饰强调色';
  const color=document.createElement('input');color.type='color';color.value=prefs.accent||'#d97757';color.setAttribute('aria-label','装饰强调色');color.addEventListener('input',()=>{prefs.accent=color.value;apply();});colorRow.append(color);body.append(colorRow);
  const note=document.createElement('small');note.textContent='自定义强调色用于装饰与焦点，操作按钮保留可读的文字对比度。';body.append(note);
  const side=document.createElement('select');side.setAttribute('aria-label','侧栏运行状态位置');side.innerHTML='<option value="right">运行状态在右侧</option><option value="left">运行状态在左侧</option>';side.value=prefs.statusSide;side.addEventListener('change',()=>{prefs.statusSide=side.value;apply();});body.append(side);
  const reset=document.createElement('button');reset.type='button';reset.textContent='恢复这些外观设置';reset.addEventListener('click',()=>{prefs={...DEFAULT};apply();for(const input of body.querySelectorAll('input')){const key={'代码字号':'codeSize','输入框底部留白':'composerGap','界面字体比例':'uiScale'}[input.getAttribute('aria-label')];if(key){input.value=prefs[key];input.dispatchEvent(new Event('input'));}else if(input.type==='checkbox'){input.checked=input.parentElement.textContent.includes('柔和');}else if(input.type==='color'){input.value='#d97757';}}side.value='right';notify('已恢复额外外观默认。');});body.append(reset);
  apply();
  return ()=>{style.remove();box.remove();if(root.getAttribute(attr)===id){if(previous===null)root.removeAttribute(attr);else root.setAttribute(attr,previous);}};
}
