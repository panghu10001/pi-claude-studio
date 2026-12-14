import assert from 'node:assert/strict';
import {createMascotController} from '../renderer/mascot.mjs';
let now=0,nextId=0,level={state:'idle',animation:'idle',priority:1},allowed=true;
const tasks=new Map(),seen=[];
const controller=createMascotController({readLevel:()=>level,render:pick=>seen.push(pick.key),playMs:()=>800,allowed:()=>allowed,clock:()=>now,random:()=>0,setTimer:(fn,ms)=>{tasks.set(++nextId,{fn,at:now+ms});return nextId;},clearTimer:id=>tasks.delete(id)});
function advance(ms){const end=now+ms;let count=0;while(true){const pending=[...tasks].filter(([,job])=>job.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!pending)break;assert.ok(++count<1000,'no timer spin');tasks.delete(pending[0]);now=pending[1].at;pending[1].fn();}now=end;}
controller.step();assert.equal(seen.at(-1),'idle');advance(20000);assert.equal(seen.at(-1),'idle-look');advance(800);assert.equal(seen.at(-1),'idle');
level={state:'thinking',animation:'thinking',priority:2};controller.step();assert.equal(seen.at(-1),'thinking');
level={state:'idle',animation:'idle',priority:1};controller.step();assert.equal(seen.at(-1),'thinking');advance(999);assert.equal(seen.at(-1),'thinking');advance(1);assert.equal(seen.at(-1),'idle');
controller.moment('error');assert.equal(seen.at(-1),'error');controller.moment('attention');advance(4800);assert.equal(seen.at(-1),'happy');advance(5200);assert.equal(seen.at(-1),'idle');
controller.react('poke-left');assert.equal(seen.at(-1),'poke-left');advance(800);assert.equal(seen.at(-1),'idle');
controller.react('drag','loop');advance(2000);assert.equal(seen.at(-1),'drag');controller.releaseReaction();assert.equal(seen.at(-1),'idle');
allowed=false;controller.reset();advance(60000);assert.equal(seen.at(-1),'sleeping');advance(1000);allowed=true;controller.activity();assert.equal(seen.at(-1),'waking');advance(800);assert.equal(seen.at(-1),'idle');
controller.pause();assert.equal(tasks.size,0);advance(100000);controller.resume();assert.equal(seen.at(-1),'sleeping');controller.dispose();assert.equal(tasks.size,0);
console.log('Mascot controller: idle extras, settle, priority, queued moments, reactions, sleep/wake, pause/dispose passed.');
