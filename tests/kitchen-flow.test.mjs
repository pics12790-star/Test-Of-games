import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const require=createRequire(import.meta.url);
const ts=require('typescript');
const output=resolve('.cache/kitchen-flow-test');await mkdir(output,{recursive:true});
for(const name of ['Items','Stations']){
  const source=await readFile(resolve('game-sources/kitchen/src/game/'+name+'.ts'),'utf8');
  const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText.replaceAll("from './Items'","from './Items.mjs'");
  await writeFile(join(output,name+'.mjs'),js);
}
const {Station}=await import(pathToFileURL(join(output,'Stations.mjs')));
const {emptyPlate,ingredient}=await import(pathToFileURL(join(output,'Items.mjs')));
test('E pickup, E deposit, F stir, then plate produces cooked noodles from one portion',()=>{
  const crate=new Station({kind:'crate',crate:'noodles',owner:'player'}),pot=new Station({kind:'pot',owner:'player'});
  const noodles=crate.interact(null).held;
  assert.equal(pot.interact(noodles).held,null);assert.equal(pot.heatState(),'cooking');
  assert.equal(pot.interact(emptyPlate()).events[0].type,'deny');
  pot.stir(.5);pot.update(.5);assert.equal(pot.heat,1.5);
  for(let i=0;i<20;i++){pot.stir(.1);pot.update(.1)}
  assert.equal(pot.heatState(),'done');
  assert.deepEqual(pot.interact(emptyPlate()).held.parts,['noodles']);assert.equal(pot.heatState(),'idle');
  pot.interact(crate.interact(null).held);pot.update(.5);assert.equal(pot.heat,.5);
});
test('tomato soup still requires three chopped tomatoes and cooks automatically',()=>{
  const pot=new Station({kind:'pot',owner:'player'});
  for(let i=0;i<2;i++)pot.interact({...ingredient('tomato'),state:'chopped'});
  pot.update(10);assert.equal(pot.heatState(),'filling');assert.equal(pot.heat,0);
  pot.interact({...ingredient('tomato'),state:'chopped'});pot.update(8);
  assert.equal(pot.heatState(),'done');assert.deepEqual(pot.interact(emptyPlate()).held.parts,['soup']);
});
