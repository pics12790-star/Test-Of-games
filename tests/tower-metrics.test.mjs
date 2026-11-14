import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {newRun,recordResult,startTowerReplay,finishTowerReplay,parseRun,acceptedMessage} from '../site/session.mjs';
function fixture(){
 let now=0,focused=true,hidden=false;const stored=new Map();
 const game={state:'PLAYING',difficulty:'MEDIUM',level:1,totalWaves:3,finalBoss:null,lives:3,upgrades:[{id:'damage',level:0}],enemies:[],levelEvents:[{wave:1},{wave:2},{wave:3}],currentEventIndex:0};
 const scope={location:{search:''},URLSearchParams,crypto:{randomUUID:()=>String(Math.random())},performance:{now:()=>now},Date,innerWidth:1200,innerHeight:800,devicePixelRatio:1,matchMedia:()=>({matches:false}),addEventListener(){},document:{get hidden(){return hidden},hasFocus:()=>focused},localStorage:{getItem:key=>stored.get(key)||null,setItem:(key,value)=>stored.set(key,value)}};
 const analysis=readFileSync(new URL('../game-sources/tower/src/game/TowerAnalysis.js',import.meta.url),'utf8').replace(/^export /gm,'');
 const api=runInNewContext(analysis+'\n'+readFileSync(new URL('../game-sources/tower/src/game/TowerMetrics.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'')+'\n;({TowerMetrics,campaignScore})',scope);
 const metrics=new api.TowerMetrics(game);return {...api,game,metrics,stored,advance:(ms)=>{now+=ms;metrics.clock()},focus:value=>focused=value,hide:value=>hidden=value};
}
test('score caps at 1000 and repeated kills / retries cannot farm points',()=>{
 const {metrics,campaignScore}=fixture();for(let round=1;round<=6;round++)metrics.clearRound(round);
 metrics.session.bestBossDamage=1;metrics.session.outcome='win';metrics.session.livesRemaining=3;
 assert.equal(campaignScore(metrics.session).total,1000);
 metrics.clearRound(1);metrics.session.retries=99;metrics.session.killsByFamily.soldier=10000;
 assert.equal(campaignScore(metrics.session).total,1000);metrics.session.livesRemaining=2;assert.equal(campaignScore(metrics.session).total,950);
});
test('wave credit waits for every spawn and live descendants, then stays unique',()=>{
 const {game,metrics}=fixture();game.currentEventIndex=1;game.enemies=[{metricsWave:1,markedForDeletion:false}];metrics.poll();assert.equal(metrics.round().clearedWaves.length,0);
 game.enemies=[];metrics.poll();metrics.poll();assert.deepEqual([...metrics.round().clearedWaves],[1]);
 game.currentEventIndex=0;metrics.poll();assert.deepEqual([...metrics.round().clearedWaves],[1]);
});
test('boss uses best damage across attempts and final round has only three scored waves',()=>{
 const {game,metrics}=fixture();game.level=6;game.totalWaves=4;game.finalBoss=true;metrics.roundStarted(false);assert.equal(metrics.round().totalWaves,3);
 metrics.bossStarted();metrics.bossDamage({health:40,maxHealth:100,phase:2});metrics.bossStarted();metrics.bossDamage({health:90,maxHealth:100,phase:1});
 assert.equal(metrics.session.bestBossDamage,.6);assert.equal(metrics.session.bossAttempts.length,2);
});
test('a breach cannot count the failed wave as cleared',()=>{
 const {game,metrics}=fixture();game.currentEventIndex=1;game.enemies=[];metrics.lifeLost();metrics.poll();assert.equal(metrics.round().clearedWaves.length,0);
 metrics.roundStarted(true);metrics.poll();assert.deepEqual([...metrics.round().clearedWaves],[1]);
});
test('active time excludes pauses, hidden tabs, other windows and developer inspection',()=>{
 const {metrics,game,advance,focus,hide,stored}=fixture();advance(100);assert.equal(metrics.session.activeMs,100);
 game.state='PAUSED';advance(100);game.state='PLAYING';focus(false);advance(100);focus(true);hide(true);advance(100);hide(false);
 stored.set(metrics.key+':dev-open',String(Date.now()));advance(100);assert.equal(metrics.session.activeMs,100);
 stored.delete(metrics.key+':dev-open');advance(100);assert.equal(metrics.session.activeMs,200);
});
test('standalone replay links to terminal outcome and starts fresh metrics',()=>{
 const {metrics}=fixture();metrics.breached=true;metrics.session.outcome='loss';const first=metrics.session.id;metrics.start();assert.equal(metrics.session.reason,'replay-after-loss');assert.equal(metrics.session.previousCampaignId,first);assert.equal(metrics.session.activeMs,0);assert.equal(metrics.breached,false);
 metrics.start();assert.equal(metrics.session.reason,'restart');
});
test('blocked storage cannot break combat metrics or ending a campaign',()=>{
 const {metrics,stored}=fixture();stored.set=()=>{throw Error('Storage blocked')};
 metrics.game.lives=0;assert.doesNotThrow(()=>metrics.state('GAME_OVER'));assert.equal(metrics.session.outcome,'loss');assert.equal(metrics.session.storageAvailable,false);
});
test('damage excludes overkill and does not attribute dead-target damage as effective hits',()=>{
 const {metrics}=fixture();const enemy={health:10};metrics.damage('arrow',enemy,25);enemy.health=-15;metrics.damage('chain',enemy,5);
 assert.equal(metrics.session.combat.effectiveDamage.arrow,10);assert.equal(metrics.session.combat.overkillDamage.arrow,15);assert.equal(metrics.session.combat.effectiveDamage.chain,0);assert.equal(metrics.session.combat.hits.chain,undefined);assert.equal(enemy.lastDamageSource,'arrow');
});
test('round retries retain independent build snapshots and the better attempt',()=>{
 const {metrics,game}=fixture();game.currentEventIndex=1;metrics.poll();metrics.lifeLost();metrics.retry();metrics.roundStarted(true);
 game.currentEventIndex=0;metrics.lifeLost();const row=metrics.round();assert.equal(row.attempts.length,2);assert.equal(row.attempts[0].wavesCleared,1);assert.equal(row.attempts[1].wavesCleared,0);assert.equal(row.bestAttemptByKind.ordinary,1);assert.equal(metrics.session.retryAfterDefeatCount,1);
});
test('older measured campaigns are preserved when the boss balance version changes',()=>{
 const {metrics,stored,game,TowerMetrics}=fixture();const old={...metrics.session,version:'tower-siege-2026-10-v1',id:'old',outcome:'win'};stored.set(metrics.key,JSON.stringify({sessions:[old]}));const fresh=new TowerMetrics(game);assert.equal(fresh.sessions[0].id,'old');assert.equal(fresh.sessions.length,2);assert.match(fresh.session.comparison.status,/Different/);
});
test('replay outcomes persist separately and cannot advance or overwrite suite results',()=>{
 let run=recordResult(recordResult(newRun('run'),'puzzle','win',1),'tower','loss',2);run=startTowerReplay(run,'replay',3);assert(run);
 const original=JSON.stringify(run.results);run=finishTowerReplay(run,'replay','win',4);assert.equal(run.results[1].outcome,'win');assert.equal(run.results[1].firstOutcome,'loss');assert.equal(run.results[1].attempts.length,2);assert.equal(run.results.length,2);assert.equal(finishTowerReplay(run,'replay','loss'),null);
 run=parseRun(JSON.stringify(run));assert.equal(run.replays[0].outcome,'win');assert.equal(run.results[1].outcome,'win');
});
test('only current authenticated replay may report completion',()=>{
 let run=recordResult(recordResult(newRun('run'),'puzzle','win'),'tower','loss');run=startTowerReplay(run,'replay');
 const source={},origin='https://example.test',attempt={id:'attempt',gameId:'tower',replayId:'replay'},data={version:1,type:'collection:complete',runId:run.id,gameId:'tower',attemptId:'attempt',outcome:'win'};
 assert(acceptedMessage({source,origin,data},origin,source,run,attempt));
 for(const change of [{source:{}},{origin:'https://evil.test'},{data:{...data,attemptId:'stale'}}])assert.equal(acceptedMessage({source,origin,data,...change},origin,source,run,attempt),null);
 assert.equal(acceptedMessage({source,origin,data},origin,source,run,{...attempt,replayId:'other'}),null);
});
