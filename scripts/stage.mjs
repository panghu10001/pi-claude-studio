// Check the bundled assets and their notices before staging the runtime.
import './assets-test.mjs';
import assert from 'node:assert/strict';
import {copyFileSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url));
const output=join(root,'dist','claude-studio');
const manifest=JSON.parse(readFileSync(join(root,'manifest.json'),'utf8'));
assert.equal(manifest.id,'local.claude-studio');
const themes=['themes/claude-light.css','themes/claude-dark.css'];
assert.deepEqual(manifest.contributes.themes.map(t=>t.path),themes);
const files=['manifest.json','main.js','LICENSE','NOTICE.md',...themes,
  'assets/fonts/OFL.txt','assets/fonts/InterVariable.woff2','assets/fonts/NotoSerifVariable.woff2'];
for(const dir of ['renderer','renderer/palette-data','renderer/prefs-contracts','renderer/reveal','renderer/vendor']) {
  for(const entry of readdirSync(join(root,dir),{withFileTypes:true})) {
    if(entry.isFile() && /(?:\.mjs|LICENSE\.(?:txt|md)|^provenance\.json)$/.test(entry.name)) files.push(`${dir}/${entry.name}`);
  }
}
assert.ok(files.includes(manifest.renderer));
rmSync(output,{recursive:true,force:true});
for (const file of files) {
  const source=join(root,file),dest=join(output,file);
  assert.ok(lstatSync(source).isFile(),file);
  mkdirSync(dirname(dest),{recursive:true});
  copyFileSync(source,dest);
}
console.log(`Staged ${manifest.id} ${manifest.version} (${files.length} files) in dist/claude-studio`);
