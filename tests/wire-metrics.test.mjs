import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
const require=createRequire(import.meta.url);
const ts=require('typescript');
const source=ts.transpileModule(readFileSync(new URL('../game-sources/puzzle/src/metrics.ts',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2017,module:ts.ModuleKind.None}}).outputText;
const scope={};runInNewContext(source+'\nglobalThis.make=createWireMetrics;',scope);
const order=[1,2,3,8,5,4,6,9,7];
function fixture(){
 let now=0;const store=new Map(),storage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)};
 const options={storage,now:()=>now,wallNow:()=>100000+now,id:()=>String(store.size+1),qa:true,order,context:'test'};
 const tracker=scope.make(options);tracker.startSession();tracker.beginRound(0,2);tracker.observe(false,0,'','start,end');
 return {tracker,options,store,advance:n=>{now+=n;},round:()=>tracker.inspect().rounds[0]};
}
test('thinking counts; hidden, unfocused and menu time do not',()=>{
 const f=fixture();f.advance(500);f.tracker.setPresence('focused',false);f.advance(5000);f.tracker.setPresence('focused',true);
 f.advance(200);f.tracker.setPresence('menu',true);f.advance(4000);f.tracker.setPresence('menu',false);
 f.tracker.setPresence('visible',false);f.advance(3000);f.tracker.setPresence('visible',true);f.advance(100);
 f.tracker.setPresence('debug',true);f.advance(4000);f.tracker.setPresence('debug',false);
 assert.equal(f.round().activeMs,800);
 f.tracker.beginDrag(0,0);f.tracker.moveDrag(10,0);f.tracker.endDrag();assert.equal(f.round().drags,0);
 f.tracker.beginDrag(0,0);f.tracker.moveDrag(100,0);f.tracker.endDrag();assert.equal(f.round().firstDragMs,800);assert.equal(f.round().drags,1);
});
test('held fault counts once; correction and resetting are distinct',()=>{
 const f=fixture();f.tracker.observe(true,0,'','a');f.advance(500);
 for(let i=0;i<100;i++)f.tracker.observe(true,0,'','a');
 assert.equal(f.round().faults,1);f.tracker.observe(false,1,'','b');
 assert.equal(f.round().recoveries,1);assert.equal(f.round().recoveryMs,500);assert.equal(f.round().responseEpisodes,1);
 f.tracker.observe(true,0,'','b');f.tracker.reset();f.tracker.beginRound(0,2);f.tracker.observe(false,0,'','start,end');
 assert.equal(f.round().faults,2);assert.equal(f.round().recoveries,1);assert.equal(f.round().faultResets,1);assert.equal(f.round().attempts,2);
});
test('pause and reload preserve pending faults without counting restored errors again',()=>{
 const f=fixture();f.advance(100);f.tracker.observe(true,0,'','a');f.advance(200);f.tracker.finish('paused');
 const id=f.tracker.id;f.advance(60000);const restored=scope.make(f.options);restored.startSession(id);restored.beginRound(0,2);restored.observe(true,0,'','a');
 f.advance(100);restored.observe(false,1,'','b');const round=restored.inspect().rounds[0];
 assert.equal(round.faults,1);assert.equal(round.recoveries,1);assert.equal(round.activeMs,400);assert.equal(round.recoveryMs,300);
});
test('skips retain attempted paths and each round remains independent',()=>{
 const f=fixture();for(let i=0;i<2;i++){f.tracker.beginDrag(0,0);f.tracker.moveDrag(100,0);f.tracker.endDrag();}
 f.tracker.finish('skipped');f.tracker.beginRound(1,3);f.tracker.observe(false,0,'','a');f.tracker.finish('solved');
 const s=f.tracker.inspect();assert.equal(s.rounds[0].outcome,'skipped');assert.equal(s.rounds[0].drags,2);
 assert.equal(s.rounds[0].distinctPaths,1);assert.equal(s.rounds[0].repeatedPaths,1);assert.equal(s.rounds[1].faults,0);assert.equal(s.rounds[1].outcome,'solved');
});
test('legacy progress is unobserved and only the current resumed round is partial',()=>{
 const f=fixture();f.tracker.startSession(undefined,['solved','skipped'],2);f.tracker.beginRound(2,4);
 const s=f.tracker.inspect();assert.equal(s.rounds[0].observed,false);assert.equal(s.rounds[2].partial,true);assert.equal(s.rounds[3].partial,false);
});
test('storage failure cannot break gameplay measurements',()=>{
 const f=fixture();const t=scope.make({...f.options,storage:{getItem:()=>{throw Error('blocked');},setItem:()=>{throw Error('blocked');}}});
 assert.doesNotThrow(()=>{t.startSession('missing');t.beginRound(0,2);t.finish('solved');});assert.equal(t.storageAvailable,false);assert.equal(t.inspect().rounds[0].outcome,'solved');
});
test('a later exit does not overwrite a completed round',()=>{
 const f=fixture();f.tracker.finish('solved');f.tracker.finish('paused');assert.equal(f.round().outcome,'solved');
});
