import {test} from 'node:test';
import assert from 'node:assert/strict';
import {wirePerformance,scoreSummary,replayAvailability,weightedMean,CIRCUIT_ORDER,cleanPerformance} from '../site/score-policy.mjs';
import {newRun,recordResult,startReplay,finishReplay,parseRun,beginAttempt,markAttemptReady,markAttemptTechnicalFailure} from '../site/session.mjs';
const metrics=(solved=[])=>({version:1,id:'wire-session',order:[...CIRCUIT_ORDER],rounds:CIRCUIT_ORDER.map(id=>({originalLevel:id,outcome:solved.includes(id)?'solved':'skipped',observed:true,partial:false,faults:0,resets:0,activeMs:100,drags:1}))});
function towerRun(score=800){return recordResult(recordResult(newRun('run'),'puzzle','completed'),'tower','win',1,{version:'v2',difficulty:'MEDIUM',score});}
test('one observation has full weight; later observations share one remaining pool',()=>{
  assert.equal(weightedMean([800],.5),800);assert.equal(weightedMean([800,600],.5),700);assert.equal(weightedMean([800,600,1000],.5),800);assert.equal(weightedMean([], .5),null);
});
test('Tower weighted score can decrease without losing best or first; older cohorts excluded',()=>{
 let run=towerRun();run=startReplay(run,'tower','r1');run=finishReplay(run,'r1','win',2,{version:'v2',difficulty:'MEDIUM',score:600});
 run=startReplay(run,'tower','r2');run=finishReplay(run,'r2','win',3,{version:'old',difficulty:'MEDIUM',score:1000});
 const a=scoreSummary(parseRun(JSON.stringify(run)),'tower');assert.equal(a.first,800);assert.equal(a.best,800);assert.equal(a.latest,600);assert.equal(a.weighted,670);assert.equal(a.excludedAttempts,1);
});
test('persisted replay starts enforce three additional plays; unfinished replay resumes without a new start',()=>{
 let run=towerRun();for(let i=0;i<3;i++){run=startReplay(run,'tower','r'+i);assert(run);run=beginAttempt(run,'tower','r'+i,'a'+i);const id=run.activeAttempt.id;run=parseRun(JSON.stringify(run));assert.equal(beginAttempt(run,'tower','r'+i,'other').activeAttempt.id,id);assert.equal(startReplay(run,'tower','duplicate'),null);run=markAttemptReady(run,id);run=finishReplay(run,'r'+i,'loss',2+i);}
 assert.equal(replayAvailability(run,'tower').remaining,0);assert.equal(startReplay(run,'tower','fourth'),null);
});
test('technical load failures release an unplayed reservation; readiness never refunds a played attempt',()=>{
 let run=startReplay(towerRun(),'tower','r');run=beginAttempt(run,'tower','r','a');run=markAttemptTechnicalFailure(run,'a');assert.equal(replayAvailability(run,'tower').used,0);
 run=markAttemptReady(run,'a');assert.equal(replayAvailability(run,'tower').used,1);run=markAttemptTechnicalFailure(run,'a');assert.equal(replayAvailability(run,'tower').used,1);
});
test('Wire score is circuit based, skips give no completion points, time earns no points',()=>{
 const raw=metrics([1]);const a=wirePerformance(raw);assert(Math.abs(a.score-1000/9)<1e-8);raw.rounds[0].activeMs=1e9;assert.equal(wirePerformance(raw).score,a.score);raw.rounds[0].faults=1;assert(wirePerformance(raw).score<a.score);assert.equal(a.levelsCompleted,1);
});
test('a clean solved Wire campaign forbids replay and coverage across campaigns ends replay eligibility',()=>{
 const first=wirePerformance(metrics(CIRCUIT_ORDER.slice(0,8)));let run=recordResult(newRun('p'),'puzzle','completed',1,first);assert(replayAvailability(run,'puzzle').allowed);run=startReplay(run,'puzzle','r');run=finishReplay(run,'r','completed',2,wirePerformance(metrics([7])));assert(replayAvailability(run,'puzzle').solved);assert.equal(startReplay(run,'puzzle','another'),null);
 const clean=recordResult(newRun('c'),'puzzle','win',1,wirePerformance(metrics(CIRCUIT_ORDER)));assert.equal(replayAvailability(clean,'puzzle').allowed,false);assert(Math.abs(scoreSummary(clean,'puzzle').weighted-1000)<1e-8);
});
test('Wire replay weights retain first skip; native resets do not become campaign observations',()=>{
 let run=recordResult(newRun('p'),'puzzle','completed',1,wirePerformance(metrics([])));run=startReplay(run,'puzzle','r');run=finishReplay(run,'r','win',2,wirePerformance(metrics(CIRCUIT_ORDER)));assert.equal(Math.round(scoreSummary(run,'puzzle').weighted),600);assert.equal(run.results[0].attempts.length,2);
});
test('legacy partial Wire measurements and other unimplemented scores remain unmeasured',()=>{
 const raw=metrics(CIRCUIT_ORDER);raw.rounds[0].observed=false;const p=wirePerformance(raw);assert.equal(p.eligible,false);const run=recordResult(newRun('p'),'puzzle','win',1,p);assert.equal(scoreSummary(run,'puzzle').weighted,null);assert.equal(scoreSummary(run,'stomper').weighted,null);assert.equal(scoreSummary(null,'tower').weighted,null);
});
test('malformed circuit arrays and inconsistent component totals are rejected',()=>{
 assert.equal(wirePerformance({...metrics([]),order:[1]}),null);const p=wirePerformance(metrics([1]));p.score=999;assert.equal(cleanPerformance(p),null);
});
test('Cellar collection has five additional starts, separate from native level retries',()=>{
 let run=newRun('six');for(const gameId of ['puzzle','tower','kitchen','racing','fps','stomper'])run=recordResult(run,gameId,'loss');
 for(let i=0;i<5;i++){run=startReplay(run,'stomper','p'+i);assert(run);run=finishReplay(run,'p'+i,'loss');}
 assert.equal(replayAvailability(parseRun(JSON.stringify(run)),'stomper').remaining,0);assert.equal(startReplay(run,'stomper','sixth'),null);
});
test('early-ended measurable attempts count toward weighting without becoming terminal losses',()=>{
 let run=towerRun();run=startReplay(run,'tower','partial');run=finishReplay(run,'partial','partial',2,{version:'v2',difficulty:'MEDIUM',score:400});
 assert.equal(scoreSummary(run,'tower').weighted,540);assert.equal(run.results[1].attempts[1].outcome,'partial');assert.equal(run.results[1].outcome,'win');
});
