// Tide, a round sand crab with a turquoise shell, eye stalks and coral pincers.
// Original vector sheets for the community edition. All coordinates are local.
const keys = ['idle','idle-look','idle-wave','idle-laptop','thinking','typing',
  'music','conducting','building','error','happy','notification','compacting',
  'sleeping','waking','poke-left','poke-right','tickle','drag'];
const url = body => 'data:image/svg+xml;base64,' + btoa(
  `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="40" viewBox="0 0 192 40">${body}</svg>`);
function frame(key,i) {
  const wave=Math.sin(i*Math.PI/8), pulse=Math.sin(i*Math.PI/4);
  const sleep=key==='sleeping', busy=['typing','building','idle-laptop'].includes(key);
  const up=['happy','tickle','waking'].includes(key)?Math.abs(pulse)*2:0;
  const lean=key==='poke-left'?2:key==='poke-right'?-2:key==='drag'?1.2*wave:0;
  const look=key==='idle-look'?1.3*wave:key==='thinking'?-1:0;
  const smile=key==='error'?'M10 14Q12 11 14 14':'M10 13Q12 15 14 13';
  function arm(sign){
    const lift=busy?sign*pulse*1.5:key==='idle-wave'&&sign===1?2+wave*2:wave*.65;
    const rotate=sign*(key==='conducting'?pulse*20:key==='music'?wave*15:0);
    return `<g transform="translate(${12+sign*9} ${10-lift}) rotate(${rotate}) scale(${sign} 1)">
      <path d="M-2 3Q1 3 0 -1" stroke="#ae4c39" stroke-width="1.7" fill="none"/>
      <path d="M0 1C-3 0-3-3-1-4L0-2 2-4C4-2 2 1 0 1" fill="#ed805c"/>
      </g>`;
  }
  const eyes=[8,16].map(x=>`<g transform="translate(${x} 7)">
    <circle r="2.7" fill="#257677"/><circle r="2" fill="#fff6dc"/>
    ${sleep||i===12?'<path d="M-1 0H1" stroke="#173d46"/>':`<circle cx="${look}" r="1.1" fill="#173d46"/>`}</g>`).join('');
  const symbol={thinking:'?',error:'!',notification:'!',music:'~',sleeping:'z',happy:'+',compacting:'='}[key];
  return `<g transform="translate(${i%8*24} ${Math.floor(i/8)*20})">
    <path d="M7 14L4 17M10 15L8 18M14 15L16 18M17 14L20 17" stroke="#ab5242" stroke-width="1.6" stroke-linecap="round"/>
    <g transform="translate(${lean} ${wave*.45-up})">
      ${arm(-1)}${arm(1)}<ellipse cx="12" cy="11.7" rx="7.5" ry="5.2" fill="#257677"/>
      <ellipse cx="12" cy="11" rx="7" ry="4.6" fill="#5bb7aa"/>
      <path d="${smile}" fill="none" stroke="#163941" stroke-linecap="round"/>
      ${eyes}${symbol?`<text x="12" y="5" text-anchor="middle" font-size="6" font-weight="bold" fill="#dd7248">${symbol}</text>`:''}
    </g></g>`;
}
const ink=url('');
export default Object.fromEntries(keys.map(key=>[key,{
  box:[24,16,24,20],frames:16,still:0,ink,
  body:url(Array.from({length:16},(_,i)=>frame(key,i)).join(''))
}]));
