import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
const cache = new Map();
function moduleFor(file) {
  file = normalize(file);
  if (!cache.has(file)) cache.set(file, new vm.SourceTextModule(readFileSync(file,'utf8'), {identifier:file}));
  return cache.get(file);
}
function resolveModule(specifier, parent) {
  if (specifier === 'three') return join(pub,'vendor/three.module.js');
  if (specifier.startsWith('three/addons/')) return join(pub,'vendor/addons',specifier.slice(13));
  assert(specifier.startsWith('.'), 'Unexpected runtime dependency '+specifier);
  return resolve(dirname(parent.identifier),specifier.split('?')[0]);
}
await moduleFor(join(pub,'js/main.js')).link((specifier,parent)=>moduleFor(resolveModule(specifier,parent)));
const weapons = ['ak','awp','knife','m4','mp5','pistol','scar','shotgun'];
const models = readdirSync(join(pub,'models/characters')).filter(file=>file.endsWith('.glb'));
assert.deepEqual(models,['trapfunk.glb']);
assert.deepEqual(readdirSync(join(pub,'models/animated')).filter(file=>file.endsWith('.glb')).map(file=>file.slice(0,-4)).sort(),weapons);
const {WEAPONS} = await import('../public/js/data/weapons.js');
assert.deepEqual(Object.keys(WEAPONS).sort(),weapons);
for (const file of ['models/fparms/arms.glb','models/fparms/wrad-arms.glb','models/fparms/WRAD-LICENSE.txt','models/anims/trapfunk.glb','models/anims/mixamo.glb',
  'models/props/piscina_armarios.glb','models/props/piscina_banco.glb','models/props/piscina_espreguicadeira.glb','models/props/piscina_escada.glb','models/props/shoji_screen.glb','models/props/bath_stool_bucket.glb']) assert(existsSync(join(pub,file)),file);
for (const name of readdirSync(join(pub,'js')).filter(file=>/^map_.*\.js$/.test(file))) {
  const source=readFileSync(join(pub,'js',name),'utf8');
  if (name !== 'map_piscina.js') assert(!/export function build[A-Z]/.test(source),'Unused map builder '+name);
}
const shots = JSON.parse(readFileSync(join(pub,'audio/manifest.json'),'utf8'));
assert.equal(shots.weaponSamples,true);
for (const weapon of weapons.filter(w=>w!=='knife')) {
  const pool=shots.weapons[weapon];assert(pool?.length>=(weapon==='awp'?1:2),'Missing shot variations: '+weapon);
  for (const url of pool) assert(existsSync(join(pub,url.split('?')[0])),url);
}
const stepPools=shots.cs?.footstepsBySurface;
assert(stepPools?.concrete?.length>=3&&stepPools?.water?.length>=3,'Missing floor/water footsteps');
const reload=shots.reloadByWeapon?.ak;
assert(reload?.normal?.length===2&&reload?.empty?.length===4,'Missing AK reload cues');
for(const url of [...Object.values(stepPools).flat(),...Object.values(reload).flatMap(cues=>cues.flatMap(cue=>cue.samples))])assert(existsSync(join(pub,url.split('?')[0])),url);
console.log('PASS: module links, eight weapons, firearm samples, floor/water footsteps and AK reload cues.');

// Validate the full recorded-effects/reload catalogue, including nested action pools.
function samplePaths(value) { return typeof value==='string' ? (/\.(wav|ogg|mp3)(\?|$)/i.test(value)?[value]:[]) : value&&typeof value==='object'?Object.values(value).flatMap(samplePaths):[]; }
for(const url of samplePaths([shots.cs,shots.reloadByWeapon,shots.characterPhysical])) assert(existsSync(join(pub,url.split('?')[0])),url);
for(const weapon of weapons.filter(w=>w!=='knife')) {
  const profile=shots.reloadByWeapon[weapon];assert(profile?.normal?.length&&profile?.empty?.length,'Reload profile '+weapon);
  for(const cues of Object.values(profile)) { let last=-1;for(const cue of cues) { assert(cue.at>=0&&cue.at<1&&cue.at>=last,'Cue order '+weapon);last=cue.at; } }
}
assert.equal(shots.weapons.awp.length,1,'Only approved sniper S2');
assert.equal(shots.characterPhysical.profiles.male.hurt.length,3);
assert(shots.characterPhysical.profiles.male.death[0].includes('death-third-grunt'));
