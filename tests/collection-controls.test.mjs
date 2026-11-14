import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const adapter=readFileSync(new URL('../site/collection-adapter.js',import.meta.url),'utf8');
function fixture(gameId='puzzle'){
  const listeners=new Map(),sent=[],commands=[];
  const emit=(type,event)=>{for(const fn of listeners.get(type)||[])fn(event)};
  const parent={postMessage:(data,origin)=>sent.push({data:JSON.parse(JSON.stringify(data)),origin})};
  const scope={parent,URLSearchParams,location:{search:'?collection=1&suiteRun=run&suiteAttempt=attempt',origin:'https://game.test'},
    document:{documentElement:{dataset:{collectionGame:gameId}},readyState:'loading',addEventListener:(type,fn)=>listeners.set(type,[...(listeners.get(type)||[]),fn]),getElementById:()=>({open:false})},
    CustomEvent:class {constructor(type,options){this.type=type;this.detail=options.detail}},
    addEventListener:(type,fn)=>listeners.set(type,[...(listeners.get(type)||[]),fn]),dispatchEvent:event=>emit(event.type,event)};
  scope.window=scope;runInNewContext(adapter,scope);
  scope.addEventListener('collection:command',event=>commands.push(JSON.parse(JSON.stringify(event.detail))));
  const message=(patch={},eventPatch={})=>emit('message',{source:parent,origin:scope.location.origin,data:{version:1,type:'collection:command',gameId,runId:'run',attemptId:'attempt',requestId:'request',command:'save-exit',...patch},...eventPatch});
  return {emit,message,sent,commands};
}
test('early save waits for native readiness; forged or stale parent commands are ignored',()=>{
  const f=fixture();
  f.message({}, {source:{}});f.message({}, {origin:'https://wrong.test'});
  for(const patch of [{version:2},{runId:'old'},{attemptId:'old'},{gameId:'tower'},{requestId:'bad/id'},{command:'unknown'},
    {command:'set-muted',value:'true'},{command:'set-quality',value:'ultra'}])f.message(patch);
  f.message();assert.equal(f.commands.length,0);
  const controls={muted:false,quality:'high',soundSupported:true};
  f.emit('collection:controls',{detail:controls});
  assert.deepEqual(f.commands,[{requestId:'request',command:'save-exit'}]);
  assert.equal(f.sent[0].data.type,'collection:controls');
  assert(f.sent.some(row=>row.data.type==='collection:ready'));
  f.message({requestId:'sound',command:'set-muted',value:true});
  assert.deepEqual(f.commands[1],{requestId:'sound',command:'set-muted',value:true});
  f.emit('collection:command-result',{detail:{requestId:'request',command:'save-exit',ok:true,controls}});
  assert.equal(f.sent.at(-1).data.type,'collection:command-result');assert.equal(f.sent.at(-1).data.attemptId,'attempt');
});
test('other games do not receive wire-only settings commands',()=>{
  const f=fixture('tower');f.message();f.emit('collection:controls',{detail:{}});assert.equal(f.commands.length,0);
});

test('tower header commands mute and pause only the current authenticated game',()=>{
  const f=fixture('tower');
  const tower={state:'PLAYING',updateState(state){this.state=state},uiManager:{updateHUD(){}},
    audioManager:{soundEnabled:true,init(){},toggleSound(){this.soundEnabled=!this.soundEnabled}}};
  f.emit('tower:ready',{detail:tower});
  f.message({command:'set-muted',value:true},{source:{}});
  f.message({command:'set-paused',value:true,attemptId:'stale'});
  assert.equal(tower.audioManager.soundEnabled,true);assert.equal(tower.state,'PLAYING');
  f.message({command:'set-quality',value:'low'});f.message();
  assert.equal(f.sent.length,2);
  f.message({command:'set-muted',value:true});
  assert.equal(tower.audioManager.soundEnabled,false);
  assert.equal(f.sent.at(-1).data.ok,true);
  f.message({command:'set-paused',value:true});assert.equal(tower.state,'PAUSED');
  f.message({command:'set-paused',value:false});assert.equal(tower.state,'PLAYING');
  tower.updateState('VICTORY');
  f.message({command:'set-paused',value:false});assert.equal(tower.state,'VICTORY');
  assert.equal(f.sent.at(-1).data.ok,false);
});

test('kitchen sound commands wait for native controls and reject foreign or stale messages',()=>{
  const f=fixture('kitchen');
  for(const [patch,eventPatch] of [[{command:'set-muted',value:true},{source:{}}],[{command:'set-muted',value:true},{origin:'https://wrong.test'}],[{command:'set-muted',value:true,attemptId:'old'},{}],[{command:'set-paused',value:true},{}],[{command:'set-muted',value:'yes'},{}]])f.message(patch,eventPatch);
  f.message({command:'set-muted',value:true});
  assert.equal(f.commands.length,0);
  const controls={muted:false,soundSupported:true};
  f.emit('collection:controls',{detail:controls});
  assert.deepEqual(f.commands,[{requestId:'request',command:'set-muted',value:true}]);
  f.emit('collection:command-result',{detail:{requestId:'request',command:'set-muted',ok:true,controls:{...controls,muted:true}}});
  assert.equal(f.sent.at(-1).data.controls.muted,true);
  assert.equal(f.sent.at(-1).data.gameId,'kitchen');
  f.message({requestId:'unmute',command:'set-muted',value:false});
  assert.deepEqual(f.commands.at(-1),{requestId:'unmute',command:'set-muted',value:false});
});

test('racing pause bridge queues readiness and rejects stale, foreign and unrelated commands',()=>{
 const f=fixture('racing');
 for(const [patch,extra] of [[{command:'set-paused',value:true},{source:{}}],[{command:'set-paused',value:true},{origin:'https://other.test'}],[{command:'set-paused',value:true,attemptId:'old'},{}],[{command:'set-muted',value:true},{}],[{command:'set-paused',value:1},{}]])f.message(patch,extra);
 f.message({command:'set-paused',value:true});assert.equal(f.commands.length,0);
 const controls={muted:false,soundSupported:false,paused:false,pauseSupported:true};
 f.emit('collection:controls',{detail:controls});
 assert.deepEqual(f.commands,[{requestId:'request',command:'set-paused',value:true}]);
 f.emit('collection:command-result',{detail:{requestId:'request',command:'set-paused',ok:true,controls:{...controls,paused:true}}});
 assert.equal(f.sent.at(-1).data.controls.paused,true);
 f.message({requestId:'resume',command:'set-paused',value:false});assert.equal(f.commands.at(-1).value,false);
});

test('Kitchen snapshot commands authenticate, queue, acknowledge and wait for actual asset readiness',()=>{
 const f=fixture('kitchen');
 f.message({command:'finish-attempt'},{source:{}});f.message({command:'finish-attempt',attemptId:'old'});
 f.message({command:'finish-attempt'});assert.equal(f.commands.length,0);
 f.emit('collection:controls',{detail:{muted:false,soundSupported:true}});
 assert.equal(f.commands.length,1);assert.equal(f.commands[0].command,'finish-attempt');
 assert.equal(f.sent.some(row=>row.data.type==='collection:ready'),false);
 f.emit('kitchen:ready',{});assert.equal(f.sent.filter(row=>row.data.type==='collection:ready').length,1);
 f.emit('collection:command-result',{detail:{requestId:'request',command:'finish-attempt',ok:true,controls:{muted:false,soundSupported:true},completedOutcome:'partial',performance:{version:'kitchen-orders-v1',score:50}}});
 assert.equal(f.sent.at(-1).data.completedOutcome,'partial');
});

test('Racing snapshots wait for native controls and asset readiness; completion keeps numeric score',()=>{
 const f=fixture('racing');f.message({command:'finish-attempt'},{source:{}});f.message({command:'finish-attempt'});
 assert.equal(f.commands.length,0);f.emit('collection:controls',{detail:{muted:false,soundSupported:false,paused:false,pauseSupported:true}});
 assert.equal(f.commands.length,1);assert.equal(f.sent.some(r=>r.data.type==='collection:ready'),false);
 f.emit('racing:ready',{});assert.equal(f.sent.filter(r=>r.data.type==='collection:ready').length,1);
 f.emit('collection:complete',{detail:{outcome:'win',performance:{version:'racing-crossroads-v1',score:900}}});
 assert.equal(f.sent.at(-1).data.performance.score,900);
});

test('FPS pause and partial snapshots authenticate and wait for native menu readiness',()=>{const f=fixture('fps');f.message({command:'finish-attempt'},{source:{}});f.message({command:'finish-attempt',attemptId:'old'});f.message({command:'finish-attempt'});assert.equal(f.commands.length,0);f.emit('collection:controls',{detail:{muted:false,soundSupported:false,paused:false,pauseSupported:false}});assert.equal(f.commands.length,1);assert.equal(f.sent.some(r=>r.data.type==='collection:ready'),false);f.emit('fps:ready',{});assert(f.sent.some(r=>r.data.type==='collection:ready'));f.emit('collection:complete',{detail:{outcome:'win',performance:{version:'fps-pool-v1',score:800}}});assert.equal(f.sent.at(-1).data.performance.score,800);});
