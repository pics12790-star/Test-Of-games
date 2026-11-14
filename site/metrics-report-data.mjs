import {GAMES,STORAGE_KEY} from './catalog.mjs';
import {parseRun} from './session.mjs';
import {scoreSummary,replayAvailability,sameCohort} from './score-policy.mjs';
export const RAW_KEYS={tower:'tower:metrics:v1',kitchen:'kitchen:metrics:v1',racing:'racing:metrics:v1',fps:'fps:metrics:v1',stomper:'cellar:metrics:v1'};
export function readReport(storage,{qa=false,runId=null}={}){
 const errors=[];const read=(key,fallback)=>{try{const value=storage.getItem(key);return value?JSON.parse(value):fallback;}catch{errors.push(key);return fallback;}};
 const saved=read(STORAGE_KEY+(qa?':qa':''),null),run=saved?parseRun(JSON.stringify(saved)):null;
 if(!run||runId&&run.id!==runId)return {run:null,games:[],errors,reason:run?'That run is no longer the saved run on this device.':'No saved run is available on this device.'};
 const games=GAMES.map(game=>{
  const result=run.results.find(r=>r.gameId===game.id),attempts=result?.attempts||[],ids=new Set(attempts.map(a=>a.performance?.metricsId).filter(Boolean));let records=[];
  if(game.id==='puzzle'){const prefix='gamer-profile:circuit-link:metrics:v1:'+(qa?'qa:':'');records=[...ids].map(id=>read(prefix+id,null)).filter(Boolean);}
  else{const rows=read(RAW_KEYS[game.id]+(qa?':qa':''),null)?.sessions;records=(Array.isArray(rows)?rows:[]).filter(s=>{if(!s||typeof s.id!=='string')return false;const owner=s.runId??s.collectionRunId??s.groupId;return owner?owner===run.id:ids.has(s.id);});}
  records=records.filter(s=>s&&typeof s.id==='string');
  const summary=scoreSummary(run,game.id),cohort=attempts.find(a=>a.performance&&a.performance.eligible!==false&&(game.id!=='stomper'||a.performance.version==='cellar-stages-v1'))?.performance;
  const rows=attempts.map((a,i)=>{const p=a.performance,record=records.find(s=>s.id===p?.metricsId)||null;let inclusion=!p?'Not measured':p.eligible===false?'Excluded from weighting':game.id==='stomper'&&p.version!=='cellar-stages-v1'?'Legacy score · excluded':sameCohort(cohort,p)?'Included in weighted score':'Different settings · excluded';return {...a,number:i+1,record,inclusion};});
  const linked=new Set(rows.map(a=>a.record?.id).filter(Boolean));return {...game,result,summary,replays:replayAvailability(run,game.id),attempts:rows,records,extraRecords:records.filter(s=>!linked.has(s.id))};
 });return {run,games,errors};
}
export function duration(ms){if(!Number.isFinite(ms))return 'Not recorded';const seconds=Math.max(0,ms)/1000,rounded=Math.round(seconds);return seconds<60?seconds.toFixed(1)+'s':Math.floor(rounded/60)+'m '+rounded%60+'s';}
export const displayNumber=n=>Number.isFinite(n)?n.toLocaleString(undefined,{maximumFractionDigits:2}):'Not recorded';
export function labels(key){const known={activeMs:'Active play time',elapsedSeconds:'Elapsed seconds',freeRetries:'Free level retries',doubleJumps:'Double jumps',headHits:'Head hits',headshotKills:'Headshot kills',contributionDamage:'Shared damage credit',soloWallImpulse:'Solo wall impact',associatedWallImpulse:'Impact after recent interference',stationaryMs:'Stationary time',movingMs:'Moving time',faults:'Fault incidents',drags:'Meaningful drags',recoveries:'Fault corrections',nativeRetries:'In-game retries',stomper:'Platformer',fps:'FPS',accuracy:'Accuracy',timeliness:'Timeliness',achievement:'Achievement',waves:'Waves',survival:'Survival',contribution:'Combat contribution',time:'Finish time',control:'Control'};return known[key]||key.replace(/([a-z0-9])([A-Z])/g,'$1 $2').replaceAll('_',' ').replace(/^./,s=>s.toUpperCase());}
