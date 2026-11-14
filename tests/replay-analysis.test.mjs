import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newRun,recordResult,startReplay,finishReplay,replayStats,parseRun,acceptedMessage} from '../site/session.mjs';
import {GAMES} from '../site/catalog.mjs';
import {upgradeAnalysis,campaignComparison} from '../game-sources/tower/src/game/TowerAnalysis.js';
test('six games retain histories; solved puzzles stop replaying; other games keep best outcomes',()=>{
 for(const game of GAMES){let run=newRun('run');for(const prior of GAMES){run=recordResult(run,prior.id,prior.id===game.id?'loss':'win',1);if(prior.id===game.id)break}
   run=startReplay(run,game.id,'r1',2);run=finishReplay(run,'r1','loss',3);run=startReplay(run,game.id,'r2',4);run=finishReplay(run,'r2','win',5);
   if(game.id==='puzzle')assert.equal(startReplay(run,game.id,'r3',6),null);else{run=startReplay(run,game.id,'r3',6);run=finishReplay(run,'r3','loss',7);}run=parseRun(JSON.stringify(run));
   const row=run.results.find(row=>row.gameId===game.id);assert.equal(row.outcome,'win');assert.equal(row.firstOutcome,'loss');assert.equal(row.attempts.length,game.id==='puzzle'?3:4);assert.equal(row.bestAttemptNumber,3);assert.equal(replayStats(run,game.id).retriesAfterDefeat,2);
   assert.equal(finishReplay(run,'r3','win'),null);
 }
});
test('Tower score compares matching balance and difficulty only; losing a replay never overwrites a win',()=>{
 const performance=score=>({score,version:'v2',difficulty:'MEDIUM'});let run=recordResult(recordResult(newRun('run'),'puzzle','win'),'tower','win',1,performance(900));
 run=startReplay(run,'tower','r1',2);run=finishReplay(run,'r1','win',3,performance(950));assert.equal(run.results[1].bestAttemptNumber,2);
 run=startReplay(run,'tower','r2',4);run=finishReplay(run,'r2','win',5,{score:1000,version:'v1',difficulty:'MEDIUM'});assert.equal(run.results[1].bestAttemptNumber,2);
});
test('a replay completion requires its original frame, run, current attempt and game',()=>{
 let run=recordResult(newRun('run'),'puzzle','loss');run=startReplay(run,'puzzle','replay');
 const origin='https://game.test',source={},attempt={id:'a',gameId:'puzzle',replayId:'replay'},data={version:1,runId:run.id,attemptId:'a',gameId:'puzzle',type:'collection:complete',outcome:'win'};
 assert(acceptedMessage({origin,source,data},origin,source,run,attempt));
 assert.equal(acceptedMessage({origin,source:{},data},origin,source,run,attempt),null);
 assert.equal(acceptedMessage({origin,source,data:{...data,attemptId:'stale'}},origin,source,run,attempt),null);
});
test('all-game retry column includes native Tower retries without inflating its score',()=>{
 let run=recordResult(recordResult(newRun('run'),'puzzle','win'),'tower','loss',1,{version:'v2',difficulty:'MEDIUM',score:700,retriesAfterDefeat:2});
 assert.equal(replayStats(run,'tower').retriesAfterDefeat,2);run=startReplay(run,'tower','replay');assert.equal(replayStats(run,'tower').retriesAfterDefeat,3);assert.equal(run.results[1].performance.score,700);
});
test('analysis separates four core upgrades from three superpowers and exposes the rule',()=>{
 const session={finalUpgrades:{damage:14,cooldown:11,speed:4,range:3,splash:2,lightning:1,slow:1},purchases:[{id:'damage',level:1,cost:15,round:1},{id:'splash',level:1,cost:200,round:2}],rounds:[]};
 const analysis=upgradeAnalysis(session);assert.match(analysis.label,/Damage and fire-rate core/);assert.equal(analysis.groups.core.spent,15);assert.equal(analysis.groups.superpowers.spent,200);assert.equal(analysis.firstSuperpower.round,2);assert.equal(analysis.groups.core.byUpgrade.length,4);assert.equal(analysis.groups.superpowers.byUpgrade.length,3);
});
test('best campaign comparison retains the first high score over multiple lower retries',()=>{
 const make=(id,previousCampaignId,score)=>({id,previousCampaignId,version:'v2',difficulty:'MEDIUM',outcome:'win',score:{total:score},rounds:[],purchases:[]});
 const a=make('a',null,950),b=make('b','a',800),c=make('c','b',900);assert.equal(campaignComparison(c,[a,b,c]).bestCampaignId,'a');
 c.version='v3';assert.equal(campaignComparison(c,[a,b,c]).bestCampaignId,null);
});
