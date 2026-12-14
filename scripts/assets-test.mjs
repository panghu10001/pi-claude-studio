import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FONT_CSS} from '../renderer/font-faces.mjs';
import sheets from '../renderer/mascot-assets.mjs';
import {ANIMATIONS,decodeAnimation} from '../renderer/clawd.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const faces = [...FONT_CSS.matchAll(/@font-face\s*\{([^}]+)\}/g)];
assert.equal(faces.length,6);
for (const family of ['Sans','Serif','Mono']) {
  for (const style of ['normal','italic']) {
    const matches=faces.filter(([,css])=>css.includes(`"Claude Studio Anthropic ${family}"`) && css.includes(`font-style:${style};`));
    assert.equal(matches.length,1,`${family} ${style}`);
    const font=Buffer.from(matches[0][1].match(/data:font\/woff2;base64,([\w+/=]+)/)[1],'base64');
    assert.equal(font.toString('ascii',0,4),'wOF2');
    assert.equal(font.readUInt32BE(8),font.length);
  }
}
assert.equal(Object.keys(sheets).length,19);
for (const [key,sheet] of Object.entries(sheets)) {
  assert.ok(sheet.still>=0 && sheet.still<sheet.frames,key);
  for(const part of ['body','ink']) assert.match(sheet[part],/^data:image\/png;base64,iVBOR/,key);
}
assert.equal(Object.keys(ANIMATIONS).length,25);
for (const key of Object.keys(ANIMATIONS)) {
  const {frames,w,h}=decodeAnimation(key);
  assert.ok(frames.length && frames.every(frame=>frame.length===w*h),key);
}
for(const mode of ['light','dark']) {
  const mark=read(`themes/claude-${mode}.css`).match(/--cs-mark:\s*url\("data:image\/svg\+xml;base64,([\w+/=]+)"\)/);
  assert.ok(mark,mode);
  assert.match(Buffer.from(mark[1],'base64').toString(),/viewBox="0 0 148\.09 148\.18"/);
}
for(const name of ['LICENSE','NOTICE.md','README.md']) {
  const notice=read(name);
  for (const word of ['MIT','Anthropic','Clawd']) assert.ok(notice.includes(word),`${name}: ${word}`);
}
console.log('Assets OK: 6 font faces, 19 sprite sheets, 25 preview animations, 2 theme marks and 3 rights notices.');
