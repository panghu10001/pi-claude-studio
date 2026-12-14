import sheets from './mascot-assets.mjs';
export const ANIMATIONS = {idle:'休息','idle-look':'环顾', 'idle-wave':'招手',thinking:'思考',typing:'打字',happy:'庆祝',sleeping:'打盹',music:'听歌',conducting:'指挥'};
export function createCrabPlayer(shadow,pet){
  const viewport=document.createElement('span'),strip=document.createElement('span');
  viewport.className='csx-builtin';viewport.setAttribute('aria-hidden','true');
  viewport.style.cssText='display:block;overflow:hidden;width:96px;height:80px;pointer-events:none';
  strip.style.cssText='display:block;width:768px;height:160px;background-size:100% 100%';
  viewport.append(strip);pet.prepend(viewport);
  let animation;
  function sync(){
    const hidden=pet.hasAttribute('data-custom-animation');viewport.hidden=hidden;
    viewport.style.display=hidden?'none':'block';
    if(hidden||!pet.getClientRects().length||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)animation?.pause();
    else animation?.play();
  }
  function play(name){
    const sheet=sheets[name]??sheets.idle;
    animation?.cancel();strip.style.backgroundImage=`url("${sheet.body}")`;
    const frames=Array.from({length:sheet.frames},(_,i)=>({offset:i/sheet.frames,transform:`translate(${-i%8*96}px,${-Math.floor(i/8)*80}px)`,easing:'steps(1)'}));
    animation=strip.animate([...frames,{offset:1,transform:'translate(0,0)'}],{duration:sheet.frames*80,iterations:Infinity});sync();
  }
  return {play,sync,dispose(){animation?.cancel();viewport.remove()}};
}
