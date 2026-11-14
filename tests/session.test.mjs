import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newRun,parseRun,recordResult,acceptedMessage } from '../site/session.mjs';
import { GAMES } from '../site/catalog.mjs';
test('five authentic outcomes advance in order and survive reload',()=>{
  let run=newRun('test-run');
  for(const [index,game]of GAMES.entries()){
    run=recordResult(run,game.id,index===2?'draw':index===1?'loss':'win',100+index);
    assert.equal(run.results.length,index+1);
    run=parseRun(JSON.stringify(run));assert(run);
  }
  assert.equal(recordResult(run,'fps','win'),null);
});
test('out-of-order, duplicate and unknown results cannot advance',()=>{
  let run=newRun('run');assert.equal(recordResult(run,'fps','win'),null);assert.equal(recordResult(run,'puzzle','invented'),null);
  run=recordResult(run,'puzzle','win');assert.equal(recordResult(run,'puzzle','loss'),null);assert.equal(run.results[0].outcome,'win');
});
test('malformed progress is rejected rather than displayed as valid results',()=>{
  for(const raw of ['not json','null','{}',JSON.stringify({...newRun('run'),results:[{gameId:'fps',outcome:'win',finishedAt:1}]})])assert.equal(parseRun(raw),null);
});
test('messages require current origin, frame, run and attempt',()=>{
  const source={},run=newRun('run'),attempt={id:'attempt',gameId:'puzzle'};
  const event={source,origin:'https://example.test',data:{type:'collection:complete',version:1,gameId:'puzzle',runId:'run',attemptId:'attempt',outcome:'win'}};
  assert(acceptedMessage(event,event.origin,source,run,attempt));
  assert(acceptedMessage({...event,data:{...event.data,type:'collection:exit'}},event.origin,source,run,attempt));
  assert.equal(acceptedMessage(event,'https://other.test',source,run,attempt),null);
  assert.equal(acceptedMessage(event,event.origin,{},run,attempt),null);
  assert.equal(acceptedMessage({...event,data:{...event.data,attemptId:'stale'}},event.origin,source,run,attempt),null);
  assert.equal(acceptedMessage({...event,data:{...event.data,gameId:'fps'}},event.origin,source,run,attempt),null);
});

test('wire controls and acknowledgements require valid capabilities and command identity',()=>{
  const source={},run=newRun('run'),attempt={id:'attempt',gameId:'puzzle'},origin='https://example.test';
  const base={version:1,gameId:'puzzle',runId:'run',attemptId:'attempt'};
  const controls={muted:false,quality:'high',soundSupported:true};
  const accept=data=>acceptedMessage({source,origin,data:{...base,...data}},origin,source,run,attempt);
  assert(accept({type:'collection:controls',controls}));
  const ack={type:'collection:command-result',controls,requestId:'request',command:'save-exit',ok:true,completedOutcome:'win'};
  assert(accept(ack));
  for(const patch of [{requestId:''},{requestId:'bad/id'},{command:'delete-progress'},{ok:'yes'},{completedOutcome:'loss'},
    {command:'set-muted',completedOutcome:'win'},{controls:{...controls,quality:'ultra'}},{controls:{...controls,muted:1}},{gameId:'tower'}]){
    assert.equal(accept({...ack,...patch}),null);
  }
});

test('tower header controls validate state, command, origin and attempt',()=>{
  const source={},origin='https://example.test';
  const run=recordResult(newRun('tower-run'),'puzzle','win');
  const attempt={id:'tower-attempt',gameId:'tower'};
  const controls={muted:false,soundSupported:true,paused:false,pauseSupported:true};
  const base={version:1,gameId:'tower',runId:run.id,attemptId:attempt.id};
  const accept=data=>acceptedMessage({source,origin,data:{...base,...data}},origin,source,run,attempt);
  assert(accept({type:'collection:controls',controls}));
  const ack={type:'collection:command-result',controls,requestId:'pause-request',command:'set-paused',ok:true};
  assert(accept(ack));
  assert(accept({...ack,command:'set-muted'}));
  for(const patch of [{command:'save-exit'},{command:'set-quality'},{requestId:'bad/id'},{attemptId:'old-attempt'},
    {controls:{...controls,paused:1}},{controls:{...controls,pauseSupported:undefined}},{ok:'yes'}])assert.equal(accept({...ack,...patch}),null);
  assert.equal(acceptedMessage({source:{},origin,data:{...base,...ack}},origin,source,run,attempt),null);
  assert.equal(acceptedMessage({source,origin:'https://other.test',data:{...base,...ack}},origin,source,run,attempt),null);
});

test('kitchen sound acknowledgements accept only current authenticated controls',()=>{
  const source={},origin='https://example.test',run=newRun('run'),attempt={id:'attempt',gameId:'kitchen'};
  const controls={muted:false,soundSupported:true};
  const base={version:1,gameId:'kitchen',runId:'run',attemptId:'attempt',type:'collection:command-result',requestId:'sound',command:'set-muted',ok:true,controls};
  const accept=(patch={},event={})=>acceptedMessage({source,origin,data:{...base,...patch},...event},origin,source,run,attempt);
  assert(accept());assert(accept({type:'collection:controls'}));
  for(const patch of [{command:'set-paused'},{command:'save-exit'},{command:'set-quality'},{attemptId:'old'},{requestId:'bad/id'},{controls:{...controls,muted:'false'}},{controls:{muted:true}},{ok:'yes'},{completedOutcome:'win'}])assert.equal(accept(patch),null);
  assert.equal(accept({}, {source:{}}),null);assert.equal(accept({}, {origin:'https://wrong.test'}),null);
});

test('racing capabilities and pause acknowledgements require the current authenticated frame',()=>{
 const source={},origin='https://game.test',run=newRun('run'),attempt={id:'attempt',gameId:'racing'};
 const controls={muted:false,soundSupported:false,paused:true,pauseSupported:true};
 const data={version:1,gameId:'racing',runId:'run',attemptId:'attempt',type:'collection:command-result',requestId:'pause',command:'set-paused',ok:true,controls};
 const accept=(patch={},event={})=>acceptedMessage({source,origin,data:{...data,...patch},...event},origin,source,run,attempt);
 assert(accept());assert(accept({type:'collection:controls'}));
 for(const patch of [{attemptId:'old'},{command:'set-muted'},{command:'save-exit'},{controls:{...controls,paused:'true'}},{controls:{muted:false,soundSupported:false}},{requestId:'bad/id'}])assert.equal(accept(patch),null);
 assert.equal(accept({}, {source:{}}),null);assert.equal(accept({}, {origin:'https://other.test'}),null);
});
