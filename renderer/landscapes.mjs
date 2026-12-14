// Claude's day and night scenes for the start page.
const inks = ['#fbead7 #f9cc9d #e47e54 #ae5036 #643833 #fff4d2', '#25202b #664144 #b05d45 #793a34 #361e25 #ffcd8b'];
const shape = (d, fill, opacity=1) => `<path d="${d}" fill="${fill}" opacity="${opacity}"/>`;
const pen = (d, color, width=1) => `<path d="${d}" fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round" stroke-width="${width}"/>`;
const disk = (x,y,r,c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
function sky(x,y,r,ink,night) {
  if (!night) return disk(x,y,r,ink);
  return shape(`M${x+4} ${y-r}a${r} ${r} 0 1 0 ${r-4} ${r+3}A${r-1} ${r-1} 0 0 1 ${x+4} ${y-r}`,ink);
}
function stars(c) {
  return [[10,14],[27,6],[42,22],[55,13],[71,6],[84,18],[95,10],[120,8],[133,21],[148,10],[154,32],[17,28]]
    .map(([x,y],i) => i%4===0 ? shape(`M${x} ${y-3}l.75 2.25 2.25 .75-2.25 .75-.75 2.25-.75-2.25-2.25-.75 2.25-.75Z`,c) : disk(x,y,i%3?.7:1,c)).join('');
}
const birds = (x,y,c) => `<g transform="translate(${x} ${y})">${pen('M0 3q4-1 6 3 2-5 7-5m2 8q3-1 5 2 1-3 5-4',c,1.3)}</g>`;

export function landscape(mode) {
  const night = mode === 'dark';
  const [a,b,c,d,e,l] = inks[Number(night)].split(' ');
  const base = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="144" viewBox="0 0 160 72"><defs><linearGradient id="s" x2="0%" y2="100%"><stop stop-color="${a}"/><stop offset=".8" stop-color="${b}"/></linearGradient></defs><rect width="160" height="72" fill="url(#s)"/>`;
  const art = (night ? stars(l) : '') + sky(103,27,15,night?l:'#ef844e',night) + (night?'':birds(26,12,e))
        + shape('M0 38Q21 27 46 37T100 37T160 29V72H0Z',c,.64)
        + shape('M0 29C32 31 44 58 92 47Q140 34 160 44V72H0Z',c)
        + shape('M0 45Q32 37 74 53T160 49V72H0Z',d)
        + shape('M0 65Q39 69 84 54T160 44V72H0Z',e)
        + pen('M70 65Q112 46 156 49M89 66q38-15 68-13M118 66l38-8',d,1.1)
        + shape('M22 48q-7-6 0-23 7 17 0 23m10 3q-5-7 0-19 6 14 0 19',e)
        + pen('M22 38v13m10-10v12',e,1.4);
  return base+art+'</svg>';
}

export function sceneURL(mode) {
  return `url("data:image/svg+xml;base64,${btoa(landscape(mode))}")`;
}
