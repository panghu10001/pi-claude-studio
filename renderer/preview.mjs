import { pane, text, domSessionId } from './dom.mjs';
// Deliberately small, text-only Markdown renderer: no HTML evaluation or remote assets.
export function renderMarkdown(source, target) {
  target.replaceChildren();let code=null,list=null;
  for(const line of String(source).split('\n')){
    if(/^\s*```/.test(line)){if(code){code=null;}else{const pre=document.createElement('pre');code=document.createElement('code');pre.append(code);target.append(pre);}list=null;continue;}
    if(code){code.append(document.createTextNode(line+'\n'));continue;}
    if(!line.trim()){list=null;continue;}
    const heading=/^(#{1,6})\s+(.+)$/.exec(line),bullet=/^\s*[-*+]\s+(.+)$/.exec(line),quote=/^>\s?(.*)$/.exec(line);
    const node=document.createElement(heading?'h'+heading[1].length:bullet?'li':quote?'blockquote':'p');node.textContent=heading?.[2]??bullet?.[1]??quote?.[1]??line;
    if(bullet){if(!list){list=document.createElement('ul');target.append(list);}list.append(node);}else{list=null;target.append(node);}
  }
}
export function mountPreview({pi,container,notify}) {
  let stopped=false,revision=0;const abort=new AbortController(),signal=abort.signal;
  const section=title=>{const details=document.createElement('details'),summary=document.createElement('summary'),body=document.createElement('div');summary.textContent=title;body.className='body';details.append(summary,body);container.append(details);return body;};
  const button=(label,fn)=>{const node=document.createElement('button');node.type='button';node.textContent=label;node.addEventListener('click',fn,{signal});return node;};
  const body=section('草稿 Markdown 预览'),preview=document.createElement('div');preview.className='csw-preview';
  const hint=document.createElement('small');hint.textContent='按需读取当前草稿；支持标题、列表、引用和代码块。HTML、公式与图片按文本保留，不执行或联网。';
  body.append(button('预览当前草稿',async()=>{
    const version=++revision,id=domSessionId(),current=pane();
    try{const result=await pi.dispatch('composer.readDraft',{});if(stopped||version!==revision||domSessionId()!==id||pane()!==current)return;
      const value=typeof result==='string'?result:result?.text??result?.draft?.text;
      if(typeof value!=='string')throw new Error('宿主未返回可识别的草稿文本');
      renderMarkdown(value.slice(0,100000),preview);
    }catch(error){if(!stopped)notify('草稿预览未打开：'+error.message);}
  }),button('清除预览',()=>{revision++;preview.replaceChildren();}),hint,preview);
  const outputs=section('当前会话产出索引'),list=document.createElement('div');list.className='list';
  outputs.append(button('刷新文件 / 链接索引',()=>{
    list.replaceChildren();const current=pane();if(!current)return;
    const groups=new Map();
    for(const node of current.querySelectorAll('.tool-row,[data-file-path],.prose-chat a[href]')){
      if(node.matches('.tool-row')&&!/read|write|edit|读取|写入|编辑|文件/i.test(text(node)))continue;
      const label=(node.getAttribute('data-file-path')||node.getAttribute('href')||text(node)).slice(0,180);
      if(label&&!groups.has(label))groups.set(label,node);
    }
    for(const [label,node] of [...groups].slice(0,150))list.append(button(label,()=>{if(node.isConnected)node.scrollIntoView({block:'center',behavior:'smooth'});}));
    if(!groups.size)list.textContent='当前已加载内容没有可识别的文件操作或链接。';
  }),list);
  return()=>{stopped=true;revision++;abort.abort();preview.replaceChildren();};
}
