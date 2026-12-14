// Stage a clean copy containing only distributable runtime files.
import {cpSync, mkdirSync, readFileSync, rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url));
const dir=join(root,'dist','claude-studio');
const manifest=JSON.parse(readFileSync(join(root,'manifest.json'),'utf8'));
assert.equal(manifest.id,'local.claude-studio');
assert.match(readFileSync(join(root,'renderer/font-faces.mjs'),'utf8'),/export const FONT_CSS = '';/);
rmSync(dir,{recursive:true,force:true});
mkdirSync(dir,{recursive:true});
for(const file of ['manifest.json','main.js','LICENSE','NOTICE.md','assets/fonts/OFL.txt','assets/fonts/InterVariable.woff2','renderer',...manifest.contributes.themes.map(t=>t.path)]){
  cpSync(join(root,file),join(dir,file),{recursive:true,filter:source=>{
    if(source.endsWith('/renderer')||source.endsWith('\\renderer'))return true;
    if(/(?:^|[\\/])(?:clawd(?:-data)?\.mjs|\.|node_modules|Temp|dist|.*\.piplug)/.test(source.slice(root.length)))throw Error(`Unexpected file: ${source}`);
    return true;
  }});
}
console.log(`Staged ${manifest.id} ${manifest.version} in dist/claude-studio`);
