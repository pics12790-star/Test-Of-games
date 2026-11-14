import { cp, mkdir, readFile, writeFile, readdir, lstat, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { updateAssetRevisions } from './asset-revisions.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'public');
const output = join(root, 'dist');
if (dirname(output) !== root || output === root) throw Error('Invalid build target');
const existing = await lstat(output).catch(() => null);
if (existing?.isSymbolicLink()) throw Error('Refusing to replace a linked output directory');
if (existing) await rm(output, { recursive:true });
await updateAssetRevisions(source);
await mkdir(output);
await cp(source, output, { recursive:true });
const modules = [];
async function visit(folder) {
  for (const entry of await readdir(folder, { withFileTypes:true })) {
    if (entry.isDirectory()) await visit(join(folder, entry.name));
    else if (entry.name.endsWith('.js')) modules.push(join(folder,entry.name));
  }
}
await visit(join(source,'js'));
modules.sort();
const hash = createHash('sha256');
for (const file of modules) {
  const name = file.slice(join(source,'js').length+1).replaceAll('\\','/');
  hash.update(name+'\0'); hash.update(await readFile(file)); hash.update('\0');
}
const revision = hash.digest('hex').slice(0,12);
const imports = {three:'./vendor/three.module.js', 'three/addons/':'./vendor/addons/'};
for (const file of modules) {
  const name = './'+file.slice(source.length+1).replaceAll('\\','/');
  imports[name] = name+'?v='+revision;
}
let html = await readFile(join(source,'index.html'),'utf8');
html = html.replace(/<script type="importmap">[\s\S]*?<\/script>/, '<script type="importmap">'+JSON.stringify({imports})+'</script>');
for (const css of ['style.css','trial.css']) {
  const version=createHash('sha256').update(await readFile(join(source,css))).digest('hex').slice(0,12);
  html=html.replace(new RegExp('\\./'+css.replace('.','\\.')+'(?:\\?[^"\\s]*)?','g'),'./'+css+'?v='+version);
}
await writeFile(join(output,'index.html'),html);
await writeFile(join(source,'index.html'),html);
console.log('Built static FPS trial in dist/; module revision '+revision);
