import {PALETTE_PRESETS,resolvePalette} from './palette.mjs';
import {effectivePalette,piPaletteDeclarations,PALETTE_NAMES} from './palette-pi.mjs';
import {serializePaletteScheme} from './prefs-contracts/palette-schemes.mjs';
const node=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
export function mountPaletteSettings({container,store,notify=()=>{}}){
 const abort=new AbortController(),signal=abort.signal,root=document.documentElement;
 const style=node('style');style.id='cs-original-palette';document.head.append(style);
 const section=node('section');section.className='section cs-original-palette-settings';section.append(node('h3','自定义配色'));
 const select=node('select'),palette=node('select');select.setAttribute('aria-label','配色方案');palette.setAttribute('aria-label','颜色令牌来源');
 for(const [id,label] of [['claude','工作台配色'],['host','PI 主题原色']]){const option=node('option',label);option.value=id;palette.append(option);}
 const addRow=(label,control)=>{const row=node('label');row.className='row';row.append(node('span',label),control);section.append(row);};
 addRow('配色来源',palette);addRow('配色方案',select);
 const actions=node('div');actions.className='actions';section.append(actions);
 const editor=node('fieldset'),legend=node('legend','编辑配色');editor.append(legend);editor.hidden=true;section.append(editor);
 const name=node('input');name.maxLength=24;name.setAttribute('aria-label','配色方案名称');name.placeholder='配色方案名称';editor.append(name);
 const fields=new Map();
 for(const key of ['accent','background.light','background.dark','text.light','text.dark','code.light','code.dark','link.light','link.dark']){
  const input=node('input');input.placeholder='跟随基础色';input.maxLength=7;input.setAttribute('aria-label',key);
  const row=node('div'),label=node('label',({accent:'强调色','background.light':'浅色背景','background.dark':'深色背景','text.light':'浅色文字','text.dark':'深色文字','code.light':'浅色代码','code.dark':'深色代码','link.light':'浅色链接','link.dark':'深色链接'})[key]);
  input.id='colour-'+key;label.htmlFor=input.id;row.append(label);
  row.className='row colour-row';const group=node('span');group.className='colour-input';
  const picker=node('input');picker.type='color';picker.setAttribute('aria-label',label.textContent+'取色');
  picker.addEventListener('input',()=>{input.value=picker.value;},{signal});
  input.addEventListener('input',()=>{picker.value=/^#[0-9a-f]{6}$/i.test(input.value)?input.value:picker.dataset.inherited;},{signal});
  group.append(picker,input);row.append(group);editor.append(row);fields.set(key,input);
 }
 const edges=node('select');edges.setAttribute('aria-label','轮廓');for(const [id,label]of [['highlight','高亮轮廓'],['surface','表面阶梯']]){const option=node('option',label);option.value=id;edges.append(option);}editor.append(edges);
 let editing=null,disposed=false;
 const button=(label,fn,parent=actions)=>{const b=node('button',label);b.type='button';b.className='button';b.addEventListener('click',fn,{signal});parent.append(b);return b;};
 function updateSwatches(){
  const samples=Object.fromEntries(['light','dark'].map(mode=>[mode,piPaletteDeclarations({},mode)]));
  for(const [key,input]of fields){
   const [role,mode]=key.split('.'),sample=samples[mode||'light'];
   const mapped={accent:'action',background:'canvas',text:'ink',code:'action'}[role];
   const inherited=role==='link'?sample.tokens['--dsh-claude-link']:sample.cssTokens['--cs-'+mapped];
   const picker=input.previousElementSibling;picker.dataset.inherited=inherited;
   picker.value=/^#[0-9a-f]{6}$/i.test(input.value)?input.value:inherited;
  }
 }
 function edit(copy=false){
  const r=resolvePalette(store.getSnapshot()),record=r.scheme;
  editing=copy?null:r.selected==='brand'?'claude':r.selected;
  const preset=editing&&PALETTE_PRESETS.includes(editing);
  name.value=preset?'':copy?(record?.name||PALETTE_NAMES.claude)+' 副本':record?.name||'';name.disabled=!!preset;
  edges.value=r.edges;
  for(const [key,input]of fields){
   const [a,b]=key.split('.');input.value=b?record?.[a]?.[b]||'':record?.[a]||'';
  }
  updateSwatches();
  editor.hidden=false;(preset?fields.get('accent'):name).focus();
 }
 function updateRecord(record){
  const p=store.getSnapshot(),items=p.paletteSchemeOverrides.filter(text=>JSON.parse(text).id!==record.id);items.push(serializePaletteScheme(record));
  if(items.length>16){notify('最多保留 16 个配色记录。','error');return false;}
  store.set({paletteSchemeOverrides:items,paletteColorsOverride:record.id});return true;
 }
 button('新建方案',()=>{edit(true);name.value='';});button('编辑方案',()=>edit());button('复制方案',()=>edit(true));
 button('恢复预设',()=>{const p=store.getSnapshot(),r=resolvePalette(p);if(r.preset!==r.selected&&r.selected!=='brand'){notify('请先选择 Claude 经典。');return;}store.set({paletteSchemes:p.paletteSchemes.filter(text=>JSON.parse(text).id!=='claude'),paletteSchemeOverrides:p.paletteSchemeOverrides.filter(text=>JSON.parse(text).id!=='claude')});});
 button('删除方案',()=>{const p=store.getSnapshot(),r=resolvePalette(p);if(PALETTE_PRESETS.includes(r.selected)||r.selected==='brand'){notify('内置配色保留；可恢复其默认颜色。');return;}if(!confirm('删除配色方案「'+(r.scheme?.name||r.selected)+'」？'))return;store.set({paletteSchemes:p.paletteSchemes.filter(text=>JSON.parse(text).id!==r.selected),paletteSchemeOverrides:p.paletteSchemeOverrides.filter(text=>JSON.parse(text).id!==r.selected),paletteSchemeDeleted:[...p.paletteSchemeDeleted,r.selected],paletteColorsOverride:'brand'});});
 button('保存配色',()=>{
  const preset=editing&&PALETTE_PRESETS.includes(editing),title=name.value.trim();if(!preset&&!title){notify('请输入方案名称。','error');return;}
  const record={id:editing||'scheme-'+crypto.randomUUID().slice(0,8),name:preset?'':title,base:'claude',edges:edges.value};
  for(const [key,input]of fields){const value=input.value.trim().toLowerCase();if(!value)continue;if(!/^#[0-9a-f]{6}$/.test(value)){notify('颜色必须为 #rrggbb，或留空跟随基础配色。','error');input.focus();return;}const [a,b]=key.split('.');if(b)(record[a]||={})[b]=value;else record[a]=value;}
  if(updateRecord(record)){editor.hidden=true;notify('配色已保存。');}
 },editor);
 button('取消',()=>{editor.hidden=true;},editor);
 palette.addEventListener('change',()=>store.set({palette:palette.value}),{signal});
 select.addEventListener('change',()=>store.set({paletteColorsOverride:select.value}),{signal});
 container.append(section);
 function sync(){
  if(disposed)return;const p=store.getSnapshot(),mode=root.dataset.theme==='dark'?'dark':'light';
  const r=piPaletteDeclarations(effectivePalette(p),mode);
  palette.value=p.palette;select.replaceChildren();
  const native=p.palette==='host';select.disabled=native;actions.hidden=native;if(native)editor.hidden=true;
  const custom=r.entries.map(text=>JSON.parse(text)).filter(record=>record.id!=='claude');
  for(const [id,label]of [['claude',PALETTE_NAMES.claude],...custom.map(record=>[record.id,record.name||record.id])]){const option=node('option',label);option.value=id;select.append(option);}
  select.value=r.selected==='brand'?'claude':r.selected;
  style.textContent=p.palette==='host'?'':`:root[data-theme="${mode}"][data-plugin-theme^="plugin:local.claude-studio:"]{${Object.entries(r.cssTokens).map(([key,value])=>key+':'+value+';').join('')}}`;
 }
 const off=store.subscribe(sync),observer=new MutationObserver(sync);observer.observe(root,{attributes:true,attributeFilter:['data-theme','data-plugin-theme']});sync();
 return{sync,dispose(){disposed=true;off();abort.abort();observer.disconnect();section.remove();style.remove();}};
}
