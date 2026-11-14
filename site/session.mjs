import {cleanPerformance,sameCohort,replayAvailability} from './score-policy.mjs';
import { GAMES, OUTCOME_LABELS } from './catalog.mjs';
const validId = value => typeof value==='string' && /^[\w-]{1,80}$/.test(value);
const validControls = value => value && typeof value.muted==='boolean' && typeof value.soundSupported==='boolean' && ['high','low'].includes(value.quality);
const validKitchenControls = value => value && typeof value.muted==='boolean' && typeof value.soundSupported==='boolean';
const validTowerControls = value => value && typeof value.muted==='boolean' && typeof value.soundSupported==='boolean' && typeof value.paused==='boolean' && typeof value.pauseSupported==='boolean';
const towerCommands=['set-muted','set-paused','finish-attempt'];
const wireCommands=['set-muted','set-quality','set-menu-open','save-exit'];
export function newRun(id=crypto.randomUUID()) {
  return { version:1, id, results:[], updatedAt:Date.now() };
}
export function parseRun(raw) {
  try {
    const value=JSON.parse(raw);
    if(value?.version!==1 || !validId(value.id) || !Array.isArray(value.results) || value.results.length>GAMES.length)return null;
    const results=[];
    for(let i=0;i<value.results.length;i++) {
      const row=value.results[i];
      if(row?.gameId!==GAMES[i].id || !Object.hasOwn(OUTCOME_LABELS,row.outcome) || !Number.isFinite(row.finishedAt))return null;
      const attempts=Array.isArray(row.attempts)?row.attempts.filter(item=>Object.hasOwn(OUTCOME_LABELS,item?.outcome)&&Number.isFinite(item.finishedAt)).map(item=>attemptRow(item.outcome,item.finishedAt,item.performance)):[attemptRow(row.outcome,row.finishedAt,row.performance)];
      results.push({gameId:row.gameId,outcome:row.outcome,firstOutcome:row.firstOutcome||attempts[0]?.outcome||row.outcome,finishedAt:row.finishedAt,attempts,bestAttemptNumber:row.bestAttemptNumber||1,performance:cleanPerformance(row.performance)});
    }
    const towerReplays=Array.isArray(value.towerReplays)?value.towerReplays.filter(row=>validId(row?.id)&&Number.isFinite(row.startedAt)&&(row.outcome==null||['win','loss'].includes(row.outcome))&&(row.finishedAt==null||Number.isFinite(row.finishedAt))).map(({id,startedAt,outcome,finishedAt})=>({id,startedAt,outcome:outcome??null,finishedAt:finishedAt??null})):[];
    const replays=Array.isArray(value.replays)?value.replays.filter(row=>validId(row?.id)&&GAMES.some(game=>game.id===row.gameId)&&Number.isFinite(row.startedAt)&&(row.outcome===null||Object.hasOwn(OUTCOME_LABELS,row.outcome))):towerReplays.map(row=>({...row,gameId:'tower',afterOutcome:results[1]?.firstOutcome||results[1]?.outcome,retryAfterDefeat:(results[1]?.firstOutcome||results[1]?.outcome)==='loss'}));
    const candidate=value.activeAttempt;const activeAttempt=candidate&&validId(candidate.id)&&GAMES.some(game=>game.id===candidate.gameId)&&(candidate.replayId===null||validId(candidate.replayId))?{id:candidate.id,gameId:candidate.gameId,replayId:candidate.replayId,createdAt:Number.isFinite(candidate.createdAt)?candidate.createdAt:Date.now(),readyAt:Number.isFinite(candidate.readyAt)?candidate.readyAt:null}:null;
    return {version:1,id:value.id,results,replays,towerReplays,activeAttempt,updatedAt:Number.isFinite(value.updatedAt)?value.updatedAt:Date.now()};
  } catch {return null}
}
export function recordResult(run, gameId, outcome, now=Date.now(), performance=null) {
  if(!run || GAMES[run.results.length]?.id!==gameId || !Object.hasOwn(OUTCOME_LABELS,outcome))return null;
  return {...run,activeAttempt:null,results:[...run.results,{gameId,outcome,firstOutcome:outcome,finishedAt:now,attempts:[attemptRow(outcome,now,performance)],bestAttemptNumber:1,performance:cleanPerformance(performance)}],updatedAt:now};
}
export function acceptedMessage(event, origin, source, run, attempt) {
  const value=event.data;
  if(!attempt || !source || event.origin!==origin || event.source!==source || !run)return null;
  if(!value || typeof value!=='object' || value.version!==1 || value.runId!==run.id || value.attemptId!==attempt.id || value.gameId!==attempt.gameId)return null;
  if(!['collection:continue-request','collection:restart-request','collection:ready','collection:complete','collection:error','collection:exit','collection:controls','collection:command-result'].includes(value.type))return null;
  if(value.type==='collection:restart-request'&&!['tower','kitchen','racing','fps','stomper'].includes(value.gameId))return null;
  if(value.type==='collection:continue-request'&&!['racing','fps','stomper'].includes(value.gameId))return null;
  if(value.type==='collection:controls' || value.type==='collection:command-result'){
    const tower=value.gameId==='tower';
    const kitchen=value.gameId==='kitchen',racing=['racing','fps','stomper'].includes(value.gameId);
    if((tower||racing)?!validTowerControls(value.controls):kitchen?!validKitchenControls(value.controls):(value.gameId!=='puzzle'||!validControls(value.controls)))return null;
    if(value.type==='collection:command-result' && (!validId(value.requestId) || !(tower?towerCommands:racing?['set-paused','finish-attempt']:kitchen?['set-muted','finish-attempt']:wireCommands).includes(value.command) || typeof value.ok!=='boolean' ||
      (value.completedOutcome!==undefined && (value.command==='save-exit'?!['win','completed'].includes(value.completedOutcome):value.command==='finish-attempt'?!['win','loss','draw','completed','skipped','partial'].includes(value.completedOutcome):true))))return null;
  }
  if(value.type==='collection:complete' && (!Object.hasOwn(OUTCOME_LABELS,value.outcome) || (attempt.replayId?!canFinishReplay(run,attempt.replayId,value.gameId,value.outcome):GAMES[run.results.length]?.id!==value.gameId)))return null;
  return value;
}
const outcomeRank={skipped:-2,partial:-1,loss:0,completed:1,draw:2,win:3};
function attemptRow(outcome,finishedAt,performance=null){return {outcome,finishedAt,performance:cleanPerformance(performance)}}
export function betterAttempt(a,b){
  if(outcomeRank[a.outcome]!==outcomeRank[b.outcome])return outcomeRank[a.outcome]>outcomeRank[b.outcome]?a:b;
  if(a.performance&&b.performance&&a.performance.eligible!==false&&b.performance.eligible!==false&&sameCohort(a.performance,b.performance)&&a.performance.score!==b.performance.score)return a.performance.score>b.performance.score?a:b;
  return a;
}
function canFinishReplay(run,id,gameId,outcome){return Object.hasOwn(OUTCOME_LABELS,outcome)&&run.results.some(row=>row.gameId===gameId)&&run.replays?.some(row=>row.id===id&&row.gameId===gameId&&row.outcome===null)}
export function startReplay(run,gameId,id=crypto.randomUUID(),now=Date.now()){
  const result=run?.results.find(row=>row.gameId===gameId);
  if(!result||!validId(id)||run.replays?.some(row=>row.id===id)||!replayAvailability(run,gameId).allowed)return null;
  const latest=(run.replays||[]).findLast(row=>row.gameId===gameId&&row.outcome!==null);
  const afterOutcome=latest?.outcome||result.attempts?.at(-1)?.outcome||result.outcome;
  const replay={id,gameId,startedAt:now,afterOutcome,retryAfterDefeat:afterOutcome==='loss',outcome:null,finishedAt:null};
  return {...run,replays:[...(run.replays||[]),replay],updatedAt:now};
}
export function finishReplay(run,id,outcome,now=Date.now(),performance=null){
  const replay=run.replays?.find(row=>row.id===id);
  if(!replay||!canFinishReplay(run,id,replay.gameId,outcome))return null;
  const latest=attemptRow(outcome,now,performance);
  return {...run,activeAttempt:null,replays:run.replays.map(row=>row.id===id?{...row,...latest}:row),results:run.results.map(row=>{
    if(row.gameId!==replay.gameId)return row;
    const attempts=[...(row.attempts||[attemptRow(row.outcome,row.finishedAt)]),latest],best=attempts.reduce(betterAttempt);
    return {...row,firstOutcome:row.firstOutcome||row.outcome,outcome:best.outcome,performance:best.performance,attempts,bestAttemptNumber:attempts.indexOf(best)+1};
  }),updatedAt:now};
}
export function replayStats(run,gameId){const replays=(run.replays||[]).filter(row=>row.gameId===gameId),internal=(run.results.find(row=>row.gameId===gameId)?.attempts||[]).reduce((sum,row)=>sum+(row.performance?.retriesAfterDefeat||0),0);return {replays:replays.length,retriesAfterDefeat:internal+replays.filter(row=>row.retryAfterDefeat).length,completedReplays:replays.filter(row=>row.outcome!==null).length}}
export function startTowerReplay(run,id=crypto.randomUUID(),now=Date.now()){return startReplay(run,'tower',id,now)}
export function finishTowerReplay(run,id,outcome,now=Date.now()){return finishReplay(run,id,outcome,now)}

export function beginAttempt(run,gameId,replayId=null,id=crypto.randomUUID(),now=Date.now()){
  if(!run||!validId(id)||!GAMES.some(g=>g.id===gameId))return null;
  const replay=replayId?(run.replays||[]).find(r=>r.id===replayId&&r.gameId===gameId&&r.outcome===null):null;
  if(replayId?!replay:GAMES[run.results.length]?.id!==gameId)return null;
  const current=run.activeAttempt;
  if(current?.gameId===gameId&&current.replayId===replayId)return run;
  return {...run,activeAttempt:{id,gameId,replayId,createdAt:now,readyAt:null},updatedAt:now};
}
export function markAttemptReady(run,id,now=Date.now()){
  if(!run?.activeAttempt||run.activeAttempt.id!==id)return null;
  const a=run.activeAttempt;
  return {...run,activeAttempt:{...a,readyAt:a.readyAt||now},replays:(run.replays||[]).map(r=>r.id===a.replayId?{...r,technicalFailure:false,playableAt:r.playableAt||now}:r),updatedAt:now};
}
export function markAttemptTechnicalFailure(run,id,now=Date.now()){
  const a=run?.activeAttempt;if(!a||a.id!==id||a.readyAt)return run;
  return {...run,replays:(run.replays||[]).map(r=>r.id===a.replayId?{...r,technicalFailure:true}:r),updatedAt:now};
}

// A new native FPS match cannot reuse a started match's collection slot after reload.
export function settleFPSInterruption(run,s,now=Date.now()){
 const a=run?.activeAttempt;if(!['fps','stomper'].includes(a?.gameId)||!s?.hasStarted||s.runId!==run.id||s.attemptId!==a.id)return null;
 if(a.gameId==='stomper'){const p=s.performance?{...s.performance,eligible:s.status==='completed'&&!s.automated,measurementStatus:s.status==='completed'?'measured':'interrupted'}:null;const outcome=s.status==='completed'?(s.outcome==='loss'?'loss':'completed'):'partial';return a.replayId?finishReplay(run,a.replayId,outcome,now,p):recordResult(run,'stomper',outcome,now,p);}
 const c=s.assessment,completed=s.status==='completed';
 const performance=c?{version:s.version,difficulty:s.difficulty,configuration:s.configuration+'|input='+s.input,score:c.total,components:{achievement:c.achievement,contribution:c.contribution,accuracy:c.accuracy,survival:c.survival},activeMs:s.activeMs,metricsId:s.id,eligible:completed&&!s.automated&&!s.tuningChanged,measurementStatus:completed?'measured':'interrupted',fps:{...s.counters,finished:completed,roundsCompleted:(s.rounds||[]).filter(r=>r.ended).length,aliveMs:s.aliveMs}}:null;
 const outcome=completed&&['win','loss','draw'].includes(s.outcome)?s.outcome:'partial';
 return a.replayId?finishReplay(run,a.replayId,outcome,now,performance):recordResult(run,'fps',outcome,now,performance);
}

