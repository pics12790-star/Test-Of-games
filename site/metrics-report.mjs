import {readReport,duration,displayNumber,labels} from './metrics-report-data.mjs';
import {OUTCOME_LABELS} from './catalog.mjs';
import {SCORE_POLICY_VERSION} from './score-policy.mjs';
const params=new URLSearchParams(location.search),qa=params.get('qa')==='1';
let storage;try{storage=localStorage;}catch{storage={getItem(){throw Error('Storage unavailable')}};}
const report=readReport(storage,{qa,runId:params.get('run')});
const $=id=>document.getElementById(id),el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=String(text);return n;};
const val=(v,key='')=>v===null||v===undefined?'Not recorded':typeof v==='boolean'?(v?'Yes':'No'):typeof v==='number'?(/Ms$/.test(key)?duration(v):/Seconds$/.test(key)?displayNumber(v)+'s':displayNumber(v)):String(v);
const outcome=v=>OUTCOME_LABELS[v]||labels(v||'not recorded');
const sum=obj=>obj&&typeof obj==='object'?Object.values(obj).filter(Number.isFinite).reduce((n,v)=>n+v,0):null;
function grid(parent,obj){const dl=el('dl','metric-grid');for(const [key,value]of Object.entries(obj||{})){if(value&&typeof value==='object')continue;const row=el('div');row.append(el('dt','',labels(key)),el('dd','',val(value,key)));dl.append(row);}if(dl.children.length)parent.append(dl);}
function table(parent,title,headers,rows){parent.append(el('h3','',title));if(!rows?.length){parent.append(el('p','empty','No rows were recorded.'));return;}const wrap=el('div','table-scroll'),t=el('table'),caption=el('caption');caption.textContent=title;caption.style.cssText='position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';t.append(caption);const head=el('tr');headers.forEach(h=>{const th=el('th','',h);th.scope='col';head.append(th)});const thead=el('thead');thead.append(head);t.append(thead);const body=el('tbody');rows.forEach(values=>{const tr=el('tr');values.forEach(v=>tr.append(el('td','',v??'Not recorded')));body.append(tr)});t.append(body);wrap.append(t);parent.append(wrap);}
function lazy(parent,title,build){const d=el('details','sub-details'),summary=el('summary','',title);d.append(summary);let built=false;d.addEventListener('toggle',()=>{if(d.open&&!built){built=true;build(d);}});parent.append(d);return d;}
function fields(parent,value){if(value===null||value===undefined){parent.append(el('p','empty','Not recorded'));return;}if(typeof value!=='object'){parent.append(el('p','',val(value)));return;}const list=el('dl','field-list');for(const [key,v]of Object.entries(value)){if(v&&typeof v==='object'){const d=lazy(list,`${Array.isArray(value)?'Record '+(Number(key)+1):labels(key)}${Array.isArray(v)?' · '+v.length+' entries':''}`,p=>fields(p,v));d.classList.remove('sub-details');}else{const r=el('div');r.append(el('dt','',Array.isArray(value)?'Value '+(Number(key)+1):labels(key)),el('dd','',val(v,key)));list.append(r);}}parent.append(list);if(!Object.keys(value).length)list.append(el('p','empty','No entries recorded.'));}
const notes={puzzle:'Fault incidents, corrections and resets are separate. Initial thinking time is part of active play. Unobserved circuits stay unmeasured.',tower:'Wave and boss progress determine achievement. Damage is capped to remaining enemy health; overkill is recorded separately. Round retries stay inside their campaign.',kitchen:'Orders are measured against the full planned schedule. Rejected deliveries, manual waste and burnt batches are separate observations.',racing:'Checkpoint progress is validated in order. Kart contact and solo wall impacts are recorded separately. Time references are provisional.',fps:'Shared damage contribution records your work even when an ally lands the final hit. Shotgun pellets and trigger pulls are separate. Damage exchanges do not measure visual reaction time.',stomper:'Only distinct stage completion and victory-only remaining lives add score. Free level retries, deaths and repeated bounces remain separate diagnostics.'};
function gameDetail(parent,id,r,p){
 const c=r?.counters||r?.native?.counters;
 if(id==='puzzle'){
  const rows=r?.rounds||p?.circuits||[];table(parent,'Circuit-by-circuit progress',['Circuit','Result','Active time','Faults','Corrected','Resets','Drags / paths','Initial thinking'],rows.map(s=>{const observed=(s.observed??s.measured)!==false;return [s.originalLevel??s.id,outcome(s.outcome),observed?duration(s.activeMs):'Not measured',...['faults','recoveries','resets'].map(k=>observed?val(s[k]):'—'),observed?val(s.drags)+' / '+val(s.distinctPaths):'—',observed?duration(s.firstDragMs):'—'];}));
 }else if(id==='tower'){
  grid(parent,{activeMs:r?.activeMs??p?.activeMs,livesRemaining:r?.livesRemaining,livesLost:r?.livesLost,inGameRetries:r?.retries,shotsFired:r?.combat?.shotsFired,effectiveDamage:sum(r?.combat?.effectiveDamage),overkillDamage:sum(r?.combat?.overkillDamage),coinsSpent:r?.purchases?.reduce((n,x)=>n+x.cost,0),deniedPurchases:r?.deniedPurchases});
  table(parent,'Rounds',['Round','Waves cleared','Active time','Lives lost','Retries','Enemies defeated','Purchases'],r?.rounds?.map(s=>[s.round,(s.clearedWaves?.length??'—')+' / '+val(s.totalWaves),duration(s.activeMs),val(s.livesLost),val(s.retries),val(sum(s.killsByFamily)),s.purchases?.length??'—']));
  table(parent,'Upgrade decisions',['Upgrade','Group','Cost','New level','Round','Active time'],r?.purchases?.map(s=>[labels(s.id),labels(s.group),val(s.cost),val(s.level),val(s.round),duration(s.activeMs)]));
  table(parent,'Boss attempts',['Attempt','Result','Best damage','Phase reached','Active time'],r?.bossAttempts?.map((s,i)=>[i+1,outcome(s.outcome),displayNumber(s.bestDamage*100)+'%',val(s.phaseReached),duration(s.activeMs)]));
 }else if(id==='kitchen'){
  grid(parent,c||p?.kitchen);if(r)grid(parent,{plannedOrders:r.planned?.length,offeredOrders:r.orders?.length,servedOrders:r.orders?.filter(s=>s.outcome==='served').length,expiredOrders:r.orders?.filter(s=>s.outcome==='expired').length});
  table(parent,'Order history',['Order / recipe','State','Offered at','First relevant action','Preparation','Patience left','Base value'],r?.orders?.map(s=>[s.id+' / '+labels(s.recipe),outcome(s.outcome),val(s.offeredAt,'matchSeconds'),duration(s.firstRelevantActionMs),duration(s.preparationMs),val(s.timeLeft,'patienceSeconds'),val(s.value)]));
  if(r)lazy(parent,'Station visits and work time',d=>fields(d,{visits:r.stationVisits,workTimeMs:r.stationWorkMs,player:r.playerStats,chef:r.chefStats}));
 }else if(id==='racing'){
  grid(parent,{finishingPosition:r?.place??p?.racing?.place,racers:r?.racerCount??p?.racing?.racerCount,completed:r?r.status==='completed':p?.racing?.finished,raceSeconds:r?.raceSeconds??p?.racing?.raceSeconds,validatedProgress:r?displayNumber(r.progress*100)+'%':p?.racing?displayNumber(p.racing.progress*100)+'%':null,kart:r?.characterId??p?.racing?.characterId,difficulty:r?.difficulty??p?.difficulty});grid(parent,c||p?.racing);
  table(parent,'Lap times',['Lap','Time'],r?.lapTimes?.map((t,i)=>[i+1,val(t,'lapSeconds')]));
  table(parent,'Checkpoint segments',['Lap','Checkpoint','Race time','Segment time','Position'],r?.checkpoints?.map(s=>[s.lap,s.index,val(s.raceTime,'raceSeconds'),val(s.segmentSeconds,'segmentSeconds'),s.place]));
  table(parent,'Recovery episodes',['Started at','Recovered at','Duration','Incident'],r?.recoveries?.map(s=>[val(s.startedAt,'raceSeconds'),s.endedAt===null?'Unresolved':val(s.endedAt,'raceSeconds'),s.endedAt===null?'Unresolved':val(s.endedAt-s.startedAt,'recoverySeconds'),s.causes?.map(labels).join(', ')]));
  if(r)lazy(parent,'Items and position samples',d=>fields(d,{itemsAwarded:r.awarded,itemsUsed:r.used,itemRemaining:r.itemRemaining,samples:r.samples}));
 }else if(id==='fps'){
  grid(parent,c||p?.fps);
  table(parent,'Weapon handling',['Weapon','Trigger pulls','Projectiles','Hits','Projectile accuracy','Head hits','Damage','Reloads'],r&&Object.entries(r.weapons||{}).map(([w,s])=>[labels(w),val(s.shots),val(s.projectiles),val(s.hits),s.projectiles>0?displayNumber(s.hits/s.projectiles*100)+'%':'No projectiles',val(s.headHits),val(s.effectiveDamage),val(s.reloads)]));
  table(parent,'Rounds',['Round','Result','Blue / red kills','Active time','Kills','Deaths','Assists'],r?.rounds?.map(s=>[s.number,s.ended?outcome(s.outcome):'Unfinished',s.scores?val(s.scores.E)+' / '+val(s.scores.B):'Not recorded',duration(s.activeMs),val(s.counters?.kills),val(s.counters?.deaths),val(s.counters?.assists)]));
  table(parent,'Damage exchanges',['Opponent','Round','First exchange','Damage dealt','Damage received','Ending'],r?.encounters?.map(s=>[s.opponent,s.round,labels(s.firstExchange),val(s.dealt),val(s.received),outcome(s.outcome)]));
 }else if(id==='stomper'){
  grid(parent,c||p?.stomper);if(r)grid(parent,{remainingLives:r.native?.lives,activeMs:r.activeMs});
  table(parent,'Stages and retries',['Stage / map','State','Scene attempts','Active time','Deaths','Free retries'],(r?.native?.stages||p?.stages)?.map((s,i)=>[(i+1)+' / '+s.map,s.completed?'Completed':s.state==='not_reached'?'Not reached':'Unfinished',val(s.attempts),duration(s.activeMs),val(s.deaths),val(s.freeRetries)]));
  if(r)lazy(parent,'Obstacles, stomps and powers',d=>fields(d,{stageObstacles:r.native?.stages?.map(s=>({map:s.map,obstacles:s.obstacles})),events:r.native?.events?.filter(e=>['stomp','power-acquired','power-used','death','free-retry'].includes(e.type))}));
 }
}
function attemptView(parent,g,a,{extra=false,open=false}={}){
 const r=a.record,p=a.performance,box=el('details','attempt');box.open=open;const summary=el('summary');summary.append(el('strong','',extra?'Additional recording':`Attempt ${a.number} · ${outcome(a.outcome)}`));summary.append(document.createTextNode(p?' · '+displayNumber(p.score)+' / 1,000':''));summary.append(el('span','attempt-meta',extra?'Interrupted, reloaded or otherwise separate from a finalized attempt.':a.inclusion));box.append(summary);const body=el('div','attempt-body');box.append(body);parent.append(box);let rendered=false;
 const render=()=>{if(rendered)return;rendered=true;if(p){body.append(el('h3','','Score breakdown'));grid(body,p.components);grid(body,{activeMs:p.activeMs??r?.activeMs,difficulty:p.difficulty});}if(!r)body.append(el('p','notice','Detailed run stats are not available locally for this attempt.'));
  body.append(el('h3','','Game stats'));gameDetail(body,g.id,r,p);};box.addEventListener('toggle',()=>{if(box.open)render();});if(open)render();
}
function render(){
 const back=new URL('./',location.href);back.searchParams.set('results','1');if(qa)back.searchParams.set('qa','1');$('back-results').href=back.href;
 if(!report.run){$('report-status').textContent=report.reason;$('export-report').disabled=true;return;}
 $('report-status').textContent=`Saved run · ${new Date(report.run.updatedAt).toLocaleString()}${qa?' · QA data':''}${report.errors.length?' · Some recordings could not be read.':''}`;
 const total=report.games.reduce((n,g)=>n+g.attempts.length,0),measured=report.games.filter(g=>g.summary.weighted!==null).length;
 $('report-overview').append(el('p','report-overview',`${measured} of 6 games scored · ${total} total attempts.`));
 report.games.forEach((g,i)=>{const anchor=el('a','',String(i+1).padStart(2,'0')+' '+g.name);anchor.href='#game-'+g.id;$('game-nav').append(anchor);const section=el('section','game-report');section.id='game-'+g.id;const heading=el('div','game-heading'),name=el('div');name.append(el('span','genre',String(i+1).padStart(2,'0')+' / '+g.genre),el('h2','',g.name));const score=el('div','weighted-score');score.append(el('strong',g.summary.weighted===null?'unmeasured':'',g.summary.weighted===null?'Not measured':Math.round(g.summary.weighted)),el('span','',g.summary.weighted===null?'No score':'Weighted / 1,000'));heading.append(name,score);section.append(heading);
  const strip=el('dl','score-strip');for(const [k,v]of Object.entries({first:g.summary.first,latest:g.summary.latest,best:g.summary.best,change:g.summary.improvement})){const d=el('div');d.append(el('dt','',k==='change'?'Latest − first':labels(k)),el('dd','',Number.isFinite(v)?(k==='change'&&v>0?'+':'')+Math.round(v):'—'));strip.append(d);}section.append(strip,el('p','game-note',`${g.replays.remaining} ${g.replays.remaining===1?'retry':'retries'} left${g.replays.solved?' · All circuits solved':''}`));
  if(!g.attempts.length)section.append(el('p','empty','This game has no finalized attempt in this run.'));
  g.attempts.forEach((a,index)=>attemptView(section,g,a,{open:index===g.attempts.length-1}));
  if(g.extraRecords.length){section.append(el('h3','','Other recordings from this run'));g.extraRecords.forEach(r=>attemptView(section,g,{record:r},{extra:true}));}
  $('game-reports').append(section);
 });
}
render();$('export-report').onclick=()=>{const blob=new Blob([JSON.stringify({policyVersion:SCORE_POLICY_VERSION,...report},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='gamer-profile-metrics-'+report.run.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('print-report').onclick=()=>{document.querySelectorAll('details.attempt').forEach(d=>{d.open=true;d.dispatchEvent(new Event('toggle'));});window.print();};

