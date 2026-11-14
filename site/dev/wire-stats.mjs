const params=new URLSearchParams(location.search),qa=params.get('qa')==='1';
const prefix='gamer-profile:circuit-link:metrics:v1:'+(qa?'qa:':'');
const indexKey='gamer-profile:circuit-link:metrics:index:v1'+(qa?':qa':'');
const $=id=>document.getElementById(id);
let chosen=params.get('session')||'',selectedRound=0,current;
const time=ms=>Number.isFinite(ms)?(ms/1000).toFixed(1)+'s':'—';
const engagement=r=>{
 if(!r.observed)return 'Not measured';
 if(r.outcome==='skipped'&&!r.drags)return 'Skipped without attempt';
 if(!r.faults)return 'Insufficient evidence';
 if(r.responseEpisodes>=2&&r.responseEpisodes/r.faults>=.5)return 'Consistent response';
 return r.responseEpisodes?'Some response':'No response observed';
};
function render(){
 try{
  const ids=JSON.parse(localStorage.getItem(indexKey)||'[]');
  if(chosen&&!ids.includes(chosen))ids.unshift(chosen);
  const sessions=ids.map(id=>{try{return JSON.parse(localStorage.getItem(prefix+id)||'null');}catch{return null;}}).filter(s=>s?.version===1&&Array.isArray(s.rounds));
  const select=$('session');select.replaceChildren();
  for(const s of sessions){const option=document.createElement('option');option.value=s.id;option.textContent=new Date(s.startedAt).toLocaleString()+' · '+s.context;select.append(option);}
  if(!sessions.some(s=>s.id===chosen))chosen=sessions[0]?.id||'';select.value=chosen;
  current=sessions.find(s=>s.id===chosen);
  if(!current){$('state').textContent='No recorded session yet';return;}
  $('state').textContent=(current.captureState||'')+' · Updated '+new Date(current.updatedAt).toLocaleTimeString()+(qa?' · QA data':'');
  const observed=current.rounds.filter(r=>r.observed),solved=observed.filter(r=>r.outcome==='solved').length,skipped=observed.filter(r=>r.outcome==='skipped').length;
  const sum=key=>observed.reduce((total,r)=>total+(r[key]||0),0);
  $('summary').textContent=`Measured rounds: ${observed.length} · Solved: ${solved} · Skipped: ${skipped} · Active time: ${time(sum('activeMs'))} · Faults: ${sum('faults')} · Corrected: ${sum('recoveries')} · Responded to: ${sum('responseEpisodes')}`;
  const attempts=observed.filter(r=>r.drags>0).length;
  $('pattern').textContent=`Meaningful attempts in ${attempts}/${observed.length} measured rounds. `+observed.filter(r=>r.outcome==='skipped').map(r=>`Skipped round ${r.level} after ${r.drags} drags, ${r.distinctPaths} paths and ${time(r.activeMs)}.`).join(' ');
  $('rounds').replaceChildren();
  for(const [i,r] of current.rounds.entries()){
   const tr=document.createElement('tr');if(i===selectedRound)tr.className='selected';
   const values=[`${r.level} / ${r.originalLevel}`,r.outcome+(r.partial?' (partial)':''),r.observed?time(r.activeMs):'—',r.observed?`${r.maxPowered}/${r.totalNodes}`:'—',r.observed?r.faults:'—',r.observed?r.recoveries:'—',r.observed?r.resets:'—',r.observed?`${r.drags} / ${r.distinctPaths}`:'—',r.faults?`${r.responseEpisodes}/${r.faults}`:'N/A',engagement(r)];
   for(const value of values){const td=document.createElement('td');td.textContent=String(value);tr.append(td);}
   const td=document.createElement('td'),button=document.createElement('button');button.textContent='Details';button.onclick=()=>{selectedRound=i;render();};td.append(button);tr.append(td);$('rounds').append(tr);
  }
  const r=current.rounds[selectedRound];$('detailTitle').textContent=`Round ${r.level} · original puzzle ${r.originalLevel}`;
  const detail={outcome:r.outcome,observed:r.observed,partial:r.partial,activeTime:time(r.activeMs),initialThinkingTime:r.firstDragMs===null?'No meaningful drag yet':time(r.firstDragMs),attempts:r.attempts,resets:r.resets,grabs:r.grabs,meaningfulDrags:r.drags,distinctDragPaths:r.distinctPaths,repeatedDragPaths:r.repeatedPaths,faultIncidents:r.faults,correctedFaults:r.recoveries,averageCorrectionTime:r.recoveries?time(r.recoveryMs/r.recoveries):'N/A',timeInFault:time(r.faultMs),faultsResetAway:r.faultResets,unresolvedFaults:r.unresolvedFaults,responseEpisodes:r.responseEpisodes,attachmentChangesAfterFault:r.changedAfterFault,currentFaultOpen:!!r.pendingFault,peakPoweredNodes:`${r.maxPowered}/${r.totalNodes}`,insulationChanges:r.insulationChanges,inputTypes:r.inputTypes,engagementEvidence:engagement(r),confidence:r.faults>=3?'More observed opportunities (heuristic)':r.faults?'Limited opportunities':'Insufficient opportunities'};
  $('details').textContent=JSON.stringify(detail,null,2);
 }catch{$('state').textContent='Local stats storage is unavailable or invalid';}
}
$('session').onchange=event=>{chosen=event.target.value;selectedRound=0;render();};
$('exportBtn').onclick=()=>{if(!current)return;const url=URL.createObjectURL(new Blob([JSON.stringify(current,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='wire-stats-'+current.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
addEventListener('storage',render);setInterval(render,1000);render();
