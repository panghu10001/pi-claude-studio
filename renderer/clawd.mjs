import catalogue from './clawd-data.mjs';

export const ANIMATIONS = Object.freeze({
  LookingAround:'环顾四周',LookingAroundEyesOnly:'转转眼睛',Laptop:'敲电脑',Desktop:'桌面工作',
  Thinking:'认真思考',Meditating:'冥想',Waving:'挥手',Walking:'散步',Running:'快跑',CrabWalking:'横着走',
  DancingHappy:'开心跳舞',BreakDancing:'霹雳舞',Hula:'呼啦舞',Swaying:'摇摇晃晃',Confetti:'撒彩纸',
  Excited:'兴奋',Jumping:'跳一跳',JumpingHappy:'开心跳跃',Lightbulb:'有主意了',Spark:'灵感火花',
  Disappointed:'有点失落',Facepalm:'捂脸',Dizzy:'晕乎乎',Pointing:'指一指',Turning:'转身'
});
export const AUTO_ANIMATION = Object.freeze({idle:'LookingAround',busy:'Laptop',typing:'Thinking',done:'DancingHappy',error:'Disappointed',awaiting:'Waving',sleep:'Meditating'});
const cache=new Map();
export function decodeAnimation(name) {
  if(cache.has(name))return cache.get(name);
  const d=catalogue[name];
  if(!d||!Number.isInteger(d.w)||!Number.isInteger(d.h)||d.w*d.h>4096||d.base.length!==d.w*d.h||d.deltas.length>1000)throw Error('无效的动画数据');
  const color=c=>{if(c==='.')return 255;const n=parseInt(c,36);if(!Number.isInteger(n)||n<0||n>=d.palette.length)throw Error('无效的动画颜色');return n;};
  const pixels=Uint8Array.from(d.base,color),frames=[pixels.slice()];
  for(const delta of d.deltas) {
    for(const token of delta?delta.split(','):[]) {
      if(!/^[a-z0-9]+[a-z0-9.]$/i.test(token))throw Error('无效的帧数据');
      const i=parseInt(token.slice(0,-1),36);if(i<0||i>=pixels.length)throw Error('动画像素越界');pixels[i]=color(token.at(-1));
    }
    frames.push(pixels.slice());
  }
  const result={...d,frames};cache.set(name,result);return result;
}
export function framePaths(d,index) {
  const paths=d.palette.map(()=>''),p=d.frames[index%d.frames.length];
  for(let y=0;y<d.h;y++)for(let x=0;x<d.w;x++) {const c=p[y*d.w+x];if(c!==255)paths[c]+=`M${x} ${y}h1v1h-1z`;}
  return paths;
}
export function createClawdPlayer(shadow,pet) {
  const NS='http://www.w3.org/2000/svg';
  const box=document.createElement('span');box.className='csx-builtin';box.setAttribute('aria-hidden','true');
  const svg=document.createElementNS(NS,'svg');svg.setAttribute('shape-rendering','crispEdges');svg.setAttribute('preserveAspectRatio','xMidYMax meet');box.append(svg);pet.prepend(box);
  const style=document.createElement('style');style.textContent=`
  .csx-legacy-preview .csx-builtin{position:relative;display:block;width:112px;height:68px;pointer-events:none;image-rendering:pixelated}
  .csx-legacy-preview .csx-builtin svg{width:100%;height:100%;display:block;overflow:visible}
  .csx-legacy-preview[data-custom-animation]>.csx-builtin{visibility:hidden}
  `;shadow.append(style);
  let stopped=false,active='',data=null,index=0,timer=null,paths=[];
  const motion=()=>shadow.querySelector('#dock')?.dataset.motion!=='off'&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.hidden&&pet.getClientRects().length>0&&!pet.hasAttribute('data-custom-animation');
  const paint=()=>{if(!data)return;framePaths(data,index).forEach((p,i)=>paths[i].setAttribute('d',p));};
  function play(name) {
    if(stopped||name===active)return;
    active=name;data=decodeAnimation(name);index=0;
    clearInterval(timer);svg.replaceChildren();svg.setAttribute('viewBox',`0 0 ${data.w} ${data.h}`);
    paths=data.palette.map(c=>{if(!/^#[a-f0-9]{3,8}$/i.test(c))throw Error('无效的颜色');const p=document.createElementNS(NS,'path');p.setAttribute('fill',c);svg.append(p);return p;});
    paint();sync();
  }
  function sync(){clearInterval(timer);timer=null;if(!stopped&&data&&motion())timer=setInterval(()=>{if(!motion()){sync();return;}index=(index+1)%data.frames.length;paint();},1000/Math.min(30,Math.max(1,data.fps)));}
  return {play,sync,dispose(){stopped=true;clearInterval(timer);box.remove();style.remove();}};
}
