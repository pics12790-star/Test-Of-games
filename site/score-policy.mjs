export const SCORE_POLICY_VERSION = 'six-game-policy-2026-11-v1';
export const REPLAY_LIMITS = Object.freeze({puzzle:3,tower:3,kitchen:3,racing:3,fps:3,stomper:5});
export const FIRST_WEIGHTS = Object.freeze({puzzle:.4,tower:.35,kitchen:.4,racing:.4,fps:.5,stomper:.3});
export const CIRCUIT_ORDER = Object.freeze([1,2,3,8,5,4,6,9,7]);
const count = x => Number.isSafeInteger(x) && x >= 0 && x <= 1e9 ? x : 0;
const finite = x => Number.isFinite(x) && x >= 0 && x <= 1e12 ? x : 0;
export function wirePerformance(metrics) {
  if(metrics?.version!==1 || !Array.isArray(metrics.rounds) || metrics.rounds.length!==9 ||
    JSON.stringify(metrics.order)!==JSON.stringify(CIRCUIT_ORDER))return null;
  const circuits=metrics.rounds.map((r,i)=>{
    if(r?.originalLevel!==CIRCUIT_ORDER[i] || !['solved','skipped','playing','paused','not_started'].includes(r.outcome))return null;
    const solved=r.outcome==='solved', measured=r.observed===true && r.partial===false;
    // Provisional, transparent error/reset efficiency. Time is diagnostic, never a speed grade.
    const achievement=solved?800/9:0,execution=solved&&measured?(200/9)/(1+count(r.faults)+count(r.resets)):0;
    return {id:r.originalLevel,outcome:r.outcome,solved,measured,achievement,execution,score:achievement+execution,
      activeMs:finite(r.activeMs),faults:count(r.faults),resets:count(r.resets),recoveries:count(r.recoveries),
      drags:count(r.drags),distinctPaths:count(r.distinctPaths),responseEpisodes:count(r.responseEpisodes),
      recoveryMs:finite(r.recoveryMs),partial:r.partial===true,observed:r.observed===true};
  });
  if(circuits.some(c=>!c))return null;
  const achievement=circuits.reduce((n,c)=>n+c.achievement,0),execution=circuits.reduce((n,c)=>n+c.execution,0);
  const eligible=circuits.every(c=>!c.solved||c.measured);
  return {version:'wire-score-v1',difficulty:'standard',configuration:'circuits-1-2-3-8-5-4-6-9-7',
    score:achievement+execution,eligible,measurementStatus:eligible?'measured':'partial-legacy',circuits,
    components:{achievement,execution},levelsCompleted:circuits.filter(c=>c.solved).length,
    activeMs:circuits.reduce((n,c)=>n+c.activeMs,0),metricsId:typeof metrics.id==='string'?metrics.id.slice(0,80):null};
}
export function cleanPerformance(value){
  if(!value || typeof value.version!=='string'||!value.version||value.version.length>100||typeof value.difficulty!=='string'||value.difficulty.length>80||!Number.isFinite(value.score)||value.score<0||value.score>1000.000001)return null;
  const result={version:value.version,difficulty:value.difficulty,score:Math.min(1000,value.score),retriesAfterDefeat:count(value.retriesAfterDefeat)};
  if(typeof value.configuration==='string')result.configuration=value.configuration.slice(0,160);
  for(const key of ['elapsedSeconds','deaths','levelsCompleted','activeMs','nativeRetries'])if(Number.isFinite(value[key])&&value[key]>=0&&value[key]<=1e12)result[key]=value[key];
  if(typeof value.eligible==='boolean')result.eligible=value.eligible;
  if(typeof value.measurementStatus==='string')result.measurementStatus=value.measurementStatus.slice(0,60);
  if(typeof value.metricsId==='string')result.metricsId=value.metricsId.slice(0,80);
  if(value.components&&typeof value.components==='object'){
    result.components=Object.fromEntries(Object.entries(value.components).slice(0,12).filter(([k,v])=>/^[a-zA-Z][\w-]{0,40}$/.test(k)&&Number.isFinite(v)&&v>=0&&v<=1000));
  }
  if(value.version==='wire-score-v1'){
    if(!Array.isArray(value.circuits)||value.circuits.length!==9)return null;
    const ids=new Set();result.circuits=[];
    for(const c of value.circuits){
      if(!CIRCUIT_ORDER.includes(c?.id)||ids.has(c.id)||!Number.isFinite(c.score)||c.score<0||c.score>1000/9+.000001||typeof c.solved!=='boolean'||typeof c.measured!=='boolean')return null;
      ids.add(c.id);const row={id:c.id,solved:c.solved,measured:c.measured,score:c.score,outcome:String(c.outcome).slice(0,30)};
      for(const key of ['achievement','execution','activeMs','faults','resets','recoveries','drags','distinctPaths','responseEpisodes','recoveryMs'])row[key]=finite(c[key]);
      result.circuits.push(row);
    }
  }
  if(value.version==='kitchen-orders-v1'){
    const c=result.components;
    if(!c||!Number.isFinite(c.achievement)||!Number.isFinite(c.accuracy)||!Number.isFinite(c.timeliness)||c.achievement>700.00001||c.accuracy>150.00001||c.timeliness>150.00001||Math.abs(c.achievement+c.accuracy+c.timeliness-result.score)>.00001||!value.kitchen||typeof value.kitchen!=='object')return null;
    result.kitchen={};
    const keys=['plannedOrders','offeredOrders','startedOrders','servedOrders','expiredOrders','unfinishedOrders','possibleValue','servedValue','failedServes','wasteIncidents','wastedFoodUnits','burntBatches','burnWarnings','cookedBatches','choppedIngredients','chopMs','stirMs','interactionAttempts','emptyInteractions','wrongKitchenInteractions','distanceWorldUnits','movingMs','workingStationaryMs','stationaryMs','urgentOrdersRescued','playerCoins','chefCoins','bestStreak'];
    for(const key of keys)if(Number.isFinite(value.kitchen[key])&&value.kitchen[key]>=0&&value.kitchen[key]<=1e12)result.kitchen[key]=value.kitchen[key];
    if(Number.isFinite(value.kitchen.scoreMargin)&&Math.abs(value.kitchen.scoreMargin)<=1e12)result.kitchen.scoreMargin=value.kitchen.scoreMargin;
  }
  if(value.version==='racing-crossroads-v1'){
    const c=result.components,r=value.racing;
    if(!c||!r||typeof r.finished!=='boolean'||!Number.isFinite(c.achievement)||!Number.isFinite(c.time)||!Number.isFinite(c.control)||c.achievement>700.00001||c.time>200.00001||c.control>100.00001||Math.abs(c.achievement+c.time+c.control-result.score)>.00001||!Number.isFinite(r.progress)||r.progress<0||r.progress>1)return null;
    if(!r.finished&&(result.score>150.00001||c.time!==0||c.control!==0))return null;
    result.racing={finished:r.finished,progress:r.progress};
    for(const key of ['place','racerCount','laps','raceSeconds','finishTime','fastReferenceSeconds','slowReferenceSeconds','itemBoxesCollected','itemUses','drifts','driftBoosts','boostPads','hitsDealt','hitsTaken','defenses','respawns','offroadSeconds','wrongWaySeconds','wallCollisions','contactCollisions','soloWallImpulse','associatedWallImpulse','wallImpulse','contactImpulse','offroadIncidents','positionsGained','positionsLost','stationarySeconds','distanceWorldUnits'])if(Number.isFinite(r[key])&&r[key]>=0&&r[key]<=1e12)result.racing[key]=r[key];
    for(const key of ['kartClass','characterId','trackId'])if(typeof r[key]==='string')result.racing[key]=r[key].slice(0,80);
  }
  if(value.version==='fps-pool-v1'){
    const c=result.components,f=value.fps;
    if(!c||!f||typeof f.finished!=='boolean'||!Number.isFinite(c.achievement)||!Number.isFinite(c.contribution)||!Number.isFinite(c.accuracy)||!Number.isFinite(c.survival)||c.achievement>500.00001||c.contribution>300.00001||c.accuracy>150.00001||c.survival>50.00001||Math.abs(c.achievement+c.contribution+c.accuracy+c.survival-result.score)>.00001)return null;
    result.fps={finished:f.finished};for(const key of ['shots','projectiles','hits','headHits','headshotKills','kills','deaths','assists','effectiveDamage','contributionDamage','damageReceived','friendlyDamage','reloads','weaponChanges','movingMs','stationaryMs','distance','roundsCompleted','aliveMs'])if(Number.isFinite(f[key])&&f[key]>=0&&f[key]<=1e12)result.fps[key]=f[key];
  }
  if(value.version==='cellar-stages-v1'){
    const c=result.components,t=value.stomper;if(!c||!t||typeof t.victory!=='boolean'||typeof t.finished!=='boolean'||!Number.isInteger(t.lives)||t.lives<0||t.lives>9||!Array.isArray(value.stages)||value.stages.length!==11)return null;
    const maps=[1,2,3,4,5,6,7,8,9,10,18];result.stages=[];
    for(let i=0;i<11;i++){const r=value.stages[i];if(r?.map!==maps[i]||typeof r.completed!=='boolean'||!Number.isFinite(r.score)||Math.abs(r.score-(r.completed?850/11:0))>.00001)return null;result.stages.push({map:r.map,completed:r.completed,score:r.score,state:r.completed?'completed':r.state==='not_reached'?'not_reached':'playing',attempts:count(r.attempts),activeMs:finite(r.activeMs),deaths:count(r.deaths),freeRetries:count(r.freeRetries)});}
    const achievement=result.stages.reduce((n,r)=>n+r.score,0),survival=t.victory?150*t.lives/9:0;
    if(t.victory&&(!t.finished||!result.stages.every(r=>r.completed))||!Number.isFinite(c.achievement)||!Number.isFinite(c.survival)||Math.abs(c.achievement-achievement)>.00001||Math.abs(c.survival-survival)>.00001||Math.abs(result.score-achievement-survival)>.00001)return null;
    result.stomper={finished:t.finished,victory:t.victory,lives:t.lives};for(const k of ['freeRetries','jumps','doubleJumps','dashes','stomps'])result.stomper[k]=count(t[k]);
  }
  if(result.circuits&&Math.abs(result.circuits.reduce((n,c)=>n+c.score,0)-result.score)>.00001)return null;
  return result;
}
export function weightedMean(scores,firstWeight){
  if(!scores.length)return null;
  return scores.length===1?scores[0]:firstWeight*scores[0]+(1-firstWeight)*scores.slice(1).reduce((a,b)=>a+b,0)/(scores.length-1);
}
export const sameCohort=(a,b)=>!!a&&!!b&&a.version===b.version&&a.difficulty===b.difficulty&&(a.configuration||'')===(b.configuration||'');
export function scoreSummary(run,gameId){
  const result=run?.results.find(r=>r.gameId===gameId),attempts=result?.attempts||[];
  if(!['puzzle','tower','kitchen','racing','fps','stomper'].includes(gameId))return {status:'pending-implementation',weighted:null,first:null,latest:null,best:null,eligibleAttempts:0,excludedAttempts:attempts.length};
  const measured=attempts.map((a,index)=>({...a,index})).filter(a=>a.performance&&a.performance.eligible!==false&&(gameId!=='stomper'||a.performance.version==='cellar-stages-v1'));
  if(!measured.length)return {status:'unmeasured',weighted:null,first:null,latest:null,best:null,eligibleAttempts:0,excludedAttempts:attempts.length};
  const cohort=measured[0].performance,rows=measured.filter(a=>sameCohort(cohort,a.performance)),scores=rows.map(a=>a.performance.score);
  let weighted=weightedMean(scores,FIRST_WEIGHTS[gameId]??.4);
  if(gameId==='puzzle'&&cohort.version==='wire-score-v1')weighted=CIRCUIT_ORDER.reduce((total,id)=>total+weightedMean(rows.map(a=>a.performance.circuits.find(c=>c.id===id).score),.4),0);
  let stages;if(gameId==='stomper'&&cohort.version==='cellar-stages-v1'){stages=cohort.stages.map(stage=>({map:stage.map,weighted:weightedMean(rows.map(a=>a.performance.stages.find(s=>s.map===stage.map).score),.3)}));weighted=stages.reduce((n,s)=>n+s.weighted,0)+weightedMean(rows.map(a=>a.performance.components.survival),.3);}
  return {...(stages?{stages}:{}),status:'measured',weighted,first:scores[0],latest:scores.at(-1),best:Math.max(...scores),
    improvement:scores.at(-1)-scores[0],eligibleAttempts:rows.length,excludedAttempts:attempts.length-rows.length,
    version:cohort.version,difficulty:cohort.difficulty,policyVersion:SCORE_POLICY_VERSION};
}
export function replayAvailability(run,gameId){
  const limit=REPLAY_LIMITS[gameId]??0,result=run?.results.find(r=>r.gameId===gameId);
  const replays=(run?.replays||[]).filter(r=>r.gameId===gameId&&!r.technicalFailure);
  const used=replays.length,pending=replays.findLast(r=>r.outcome===null),remaining=Math.max(0,limit-used);
  let solved=false;
  if(gameId==='puzzle'&&result){
    const attempts=result.attempts||[result];
    const coverage=new Set(attempts.flatMap(a=>(a.performance?.circuits||[]).filter(c=>c.solved).map(c=>c.id)));
    solved=coverage.size===9||attempts.some(a=>a.outcome==='win');
  }
  const reason=!result?'Finish this attempt first.':solved?'All circuits solved.':pending?'An unfinished replay is available.':remaining===0?'Replay limit reached.':null;
  return {limit,used,remaining,pending:pending?.id||null,solved,allowed:!!result&&!solved&&!pending&&remaining>0,reason};
}



