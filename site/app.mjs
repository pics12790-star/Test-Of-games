import {renderResultsChart} from './results-chart.mjs';
import {replayAvailability,scoreSummary,wirePerformance} from './score-policy.mjs';
import { GAMES, OUTCOME_LABELS, STORAGE_KEY } from './catalog.mjs';
import { newRun, parseRun, recordResult, acceptedMessage, startReplay, finishReplay, replayStats, beginAttempt, markAttemptReady, markAttemptTechnicalFailure,settleFPSInterruption } from './session.mjs';
const $=id=>document.getElementById(id);
const qa=new URLSearchParams(location.search).get('qa')==='1';
const storageKey=STORAGE_KEY+(qa?':qa':'');
let run=null,phase='home',frame=null,attempt=null,loadTimer=null,ticker=null,remaining=5,paused=false;
let wireControls=null,settingsOpen=false,settingsBusy=false,exiting=false,frameReady=false;
const pendingCommands=new Map();
try{run=parseRun(localStorage.getItem(storageKey))}catch{}
function save(){try{localStorage.setItem(storageKey,JSON.stringify(run));return true}catch{$('storage-note').textContent='Progress stays here until this tab closes.';return false}}
function stopTimers(){clearTimeout(loadTimer);clearInterval(ticker);loadTimer=ticker=null}
function removeGame(){
  stopTimers();attempt=null;
  for(const pending of pendingCommands.values()){clearTimeout(pending.timer);pending.reject(Error('Game closed'))}pendingCommands.clear();
  wireControls=null;settingsOpen=settingsBusy=exiting=frameReady=false;renderSettings();$('header-status').hidden=true;$('exit').disabled=false;$('exit').textContent='Save & exit';
  if(frame){frame.remove();frame=null}
}
function headerStatus(text){if(parent!==window)parent.postMessage({type:'desktop:status',text},location.origin);$('header-status').textContent=text;$('header-status').hidden=!text}
function renderSettings(){
  const tower=attempt?.gameId==='tower',racing=['racing','fps','stomper'].includes(attempt?.gameId);
  $('wire-settings').hidden=!wireControls||attempt?.gameId!=='puzzle';
  $('wire-quality').closest('label').hidden=tower;
  $('settings-panel').setAttribute('aria-label',tower?'The Tower settings':'Circuit Link settings');
  $('tower-pause').hidden=!(tower||racing)||!wireControls;
  $('tower-pause').disabled=settingsBusy||!wireControls?.pauseSupported;
  $('tower-pause').textContent=wireControls?.paused?'Resume':'Pause';
  $('settings-panel').hidden=!settingsOpen;$('settings-dismiss').hidden=!settingsOpen;
  $('settings-toggle').setAttribute('aria-expanded',String(settingsOpen));$('settings-toggle').disabled=exiting;
  $('sound-toggle').hidden=!wireControls?.soundSupported;
  $('sound-toggle').disabled=settingsBusy||exiting;
  $('sound-toggle').textContent='Sound: '+(wireControls?.muted?'Off':'On');
  $('sound-toggle').setAttribute('aria-pressed',String(!wireControls?.muted));
  $('wire-quality').disabled=settingsBusy;
  if(wireControls&&!settingsBusy){$('wire-quality').value=wireControls.quality}
}
function requestWire(command,value){
  if(!frame||!['puzzle','tower','kitchen','racing','fps','stomper'].includes(attempt?.gameId))return Promise.reject(Error('Wire game unavailable'));
  const requestId=crypto.randomUUID();
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{pendingCommands.delete(requestId);reject(Error('The game did not confirm the request.'))},8000);
    const message={version:1,type:'collection:command',gameId:attempt.gameId,runId:run.id,attemptId:attempt.id,requestId,command,value};
    pendingCommands.set(requestId,{command,resolve,reject,timer,message,sent:false});
    sendCommands();
  });
}
function sendCommands(){
  if(!frameReady||!frame)return;
  for(const pending of pendingCommands.values())if(!pending.sent){pending.sent=true;frame.contentWindow.postMessage(pending.message,location.origin)}
}
function setSettings(open,refocus=false){
  if(open&&(!wireControls||exiting))return;
  settingsOpen=open;renderSettings();
  const currentFrame=frame;
  if(wireControls&&attempt?.gameId==='puzzle')void requestWire('set-menu-open',open).catch(()=>{if(frame===currentFrame&&settingsOpen)headerStatus('Settings could not reach the game. Close and try again.')});
  if(open)$('wire-quality').focus();else if(refocus)frame?.focus();
}
async function applySetting(command,value){
  const currentFrame=frame;settingsBusy=true;renderSettings();headerStatus('');
  try{const result=await requestWire(command,value);if(!result.ok)throw Error('Settings unavailable')}
  catch{if(frame===currentFrame)headerStatus('That setting could not be changed. Please try again.')}
  finally{if(frame===currentFrame){settingsBusy=false;renderSettings()}}
}
async function exitPlayer(){
  if(exiting)return;
  if(phase==='playing'&&['fps','stomper'].includes(attempt?.gameId)){await finishLiveAttempt();if(!frame)home();return;}
  if(phase!=='playing'||attempt?.gameId!=='puzzle'){home();return}
  const currentFrame=frame;exiting=true;
  if(settingsOpen)setSettings(false);
  renderSettings();$('exit').disabled=true;$('exit').textContent='Saving…';headerStatus('');
  try{
    const result=await requestWire('save-exit');
    if(frame!==currentFrame)return;
    if(!result.ok)throw Error('Storage unavailable');
    if(result.completedOutcome){const performance=wirePerformance(result.metrics);const next=attempt.replayId?finishReplay(run,attempt.replayId,result.completedOutcome,Date.now(),performance):recordResult(run,'puzzle',result.completedOutcome,Date.now(),performance);if(next)run=next}
    if(!save())throw Error('Collection storage unavailable');
    home();
  }catch{
    if(frame===currentFrame){exiting=false;$('exit').disabled=false;$('exit').textContent='Save & exit';renderSettings();headerStatus('Could not confirm the save. Keep this page open; resume in the game or try Save & exit again.')}
  }
}
function show(view){queueMicrotask(publishDesktop);phase=view;$('site-shell').hidden=view==='playing';$('player').hidden=view!=='playing';for(const id of ['home','between','summary'])$(id).hidden=id!==view;history.replaceState(null,'',view==='playing'?'#play/'+attempt.gameId:'#'+view)}
function fillLineup(){
  $('lineup').replaceChildren(...GAMES.map((game,index)=>{const li=document.createElement('li');const number=document.createElement('span');number.className='number';number.textContent=String(index+1).padStart(2,'0');const name=document.createElement('span');name.textContent=game.name;const kind=document.createElement('span');const result=run?.results[index];kind.className=result?'result':'genre';kind.textContent=result?OUTCOME_LABELS[result.outcome]:game.genre;li.append(number,name,kind);return li}));
}
function home(){removeGame();show('home');fillLineup();const count=run?.results.length||0;$('start').replaceChildren(document.createTextNode(run?(count===GAMES.length&&!run.activeAttempt?'View results':'Resume playing'):'Start playing '));const arrow=document.createElement('span');arrow.setAttribute('aria-hidden','true');arrow.textContent='→';$('start').append(arrow);$('start-over').hidden=!run;$('resume-note').hidden=!run;$('resume-note').textContent=count===GAMES.length?'Your last run is saved.':`${count} of ${GAMES.length} finished. ${run?GAMES[count].name:'Circuit Link'} is next.`}
function startCurrent(replayId=null){
  if(typeof replayId!=='string')replayId=null;
  if(['fps','stomper'].includes(run?.activeAttempt?.gameId)){
    const recoveredGame=run.activeAttempt.gameId;let native;try{native=JSON.parse(localStorage.getItem((recoveredGame==='stomper'?'cellar:metrics:v1':'fps:metrics:v1')+(qa?':qa':''))||'null')?.sessions?.findLast(s=>s.runId===run.id&&s.attemptId===run.activeAttempt.id);}catch{}
    const settled=settleFPSInterruption(run,native);if(settled){run=settled;save();if(native.status==='completed'){between(run.results.find(r=>r.gameId===recoveredGame));return;}const next=startReplay(run,recoveredGame);if(!next){between(run.results.find(r=>r.gameId===recoveredGame));return;}run=next;replayId=next.replays.at(-1).id;save();}
  }
  if(!replayId&&run?.activeAttempt?.replayId&&run.replays?.some(r=>r.id===run.activeAttempt.replayId&&r.outcome===null))replayId=run.activeAttempt.replayId;
  if(!run)run=newRun();if(!replayId&&!run.activeAttempt?.replayId&&run.results.length===GAMES.length){summary();return}removeGame();save();
  const replay=replayId?run.replays?.find(row=>row.id===replayId):null;
  const game=replay?GAMES.find(game=>game.id===replay.gameId):GAMES[run.results.length];const begun=beginAttempt(run,game.id,replayId);if(!begun){home();return}run=begun;attempt={...run.activeAttempt};save();
  show('playing');$('tower-dev').hidden=false;$('game-name').textContent=game.name;$('game-position').textContent=`${GAMES.indexOf(game)+1} / ${GAMES.length}${replayId?' · Replay':''}`;
  $('loading').hidden=false;$('load-error').hidden=true;$('loading-label').textContent=`Loading ${game.name}…`;
  frame=document.createElement('iframe');frame.title=game.name;frame.allow='autoplay; fullscreen; gamepad';frame.allowFullscreen=true;
  const url=new URL(game.path,location.href);url.searchParams.set('collection','1');url.searchParams.set('suiteRun',run.id);url.searchParams.set('suiteAttempt',attempt.id);if(replayId){url.searchParams.set('replay',replayId);if(game.id==='tower')url.searchParams.set('towerReplay',replayId);}if(qa)url.searchParams.set('qa','1');frame.src=url.href;$('game-stage').append(frame);
  loadTimer=setTimeout(()=>{if(phase==='playing'&&frame){run=markAttemptTechnicalFailure(run,attempt?.id);save();$('loading').hidden=true;$('load-error').hidden=false}},45000);
}
function displayCountdown(){if(phase!=='between')return;$('countdown').textContent=paused?'Countdown paused.':`Starting in ${remaining} second${remaining===1?'':'s'}…`;$('pause-countdown').textContent=paused?'Resume countdown':'Pause countdown'}
function between(result){
  removeGame();show('between');const game=GAMES.find(game=>game.id===result.gameId),next=GAMES[run.results.length];
  const tower=true; const stats=replayStats(run,game.id);
  const availability=replayAvailability(run,game.id);$('replay-tower').hidden=!(availability.allowed||availability.pending);$('replay-tower').dataset.gameId=game.id;$('replay-tower').textContent=availability.pending?'Resume unfinished replay':'Play again · '+availability.remaining+' left';$('next-now').textContent=next?'Next game →':'View results';$('between-dev').hidden=!tower;$('pause-countdown').hidden=tower;
  $('finished-position').textContent=`${run.results.length} / ${GAMES.length} games finished`;$('finished-heading').textContent=game.name+' complete';$('recorded-result').textContent=`Best: ${OUTCOME_LABELS[result.outcome]} · First: ${OUTCOME_LABELS[result.firstOutcome||result.outcome]} · Attempts: ${result.attempts?.length||1} · Retries after defeat: ${stats.retriesAfterDefeat}${scoreDescription(game.id)}`;$('next-name').textContent=next?.name||'Your results';remaining=5;paused=tower;displayCountdown();if(tower)$('countdown').textContent=(availability.reason||`${availability.remaining} additional plays left.`)+' Replays contribute to the weighted score and can lower it. Continue whenever you are ready.';$('finished-heading').focus({preventScroll:true});if(!tower)ticker=setInterval(()=>{if(paused||document.hidden)return;remaining--;if(remaining<=0)startCurrent();else displayCountdown()},1000);
}
function summary(){
  removeGame();show('summary');if(parent!==window&&new URLSearchParams(location.search).get('desktop')==='1')return;renderResultsChart($('performance-chart'),run);$('results').replaceChildren(...run.results.map((result,index)=>{const row=document.createElement('tr');for(const value of [GAMES[index].name,GAMES[index].genre,OUTCOME_LABELS[result.outcome],...scoreCells(result.gameId),String(result.attempts?.length||1),String(replayStats(run,result.gameId).retriesAfterDefeat)]){const cell=document.createElement('td');cell.textContent=value;row.append(cell)}return row}));$('summary').querySelector('h1').focus({preventScroll:true});
}
addEventListener('message',event=>{
  if(phase!=='playing')return;const message=acceptedMessage(event,location.origin,frame?.contentWindow,run,attempt);if(!message)return;
  if(message.type==='collection:continue-request'){void finishLiveAttempt();return}
  if(message.type==='collection:restart-request'){void finishLiveAttempt(true);return}
  if(message.type==='collection:controls'){wireControls=message.controls;renderSettings();return}
  if(message.type==='collection:command-result'){
    const pending=pendingCommands.get(message.requestId);if(!pending||pending.command!==message.command)return;
    clearTimeout(pending.timer);pendingCommands.delete(message.requestId);wireControls=message.controls;renderSettings();pending.resolve(message);return;
  }
  if(message.type==='collection:exit'){home();return}
  if(message.type==='collection:ready'){frameReady=true;run=markAttemptReady(run,attempt.id)||run;save();sendCommands();clearTimeout(loadTimer);$('loading').hidden=true;if(!settingsOpen)frame.focus();return}
  if(message.type==='collection:error'){run=markAttemptTechnicalFailure(run,attempt.id);save();clearTimeout(loadTimer);$('loading').hidden=true;$('load-error').hidden=false;return}
  const gameId=message.gameId;const next=attempt.replayId?finishReplay(run,attempt.replayId,message.outcome,Date.now(),nativePerformance(attempt.gameId,message)):recordResult(run,message.gameId,message.outcome,Date.now(),nativePerformance(attempt.gameId,message));if(!next)return;run=next;save();if(exiting)home();else between(run.results.find(row=>row.gameId===gameId));
});
$('start').onclick=()=>run?.results.length===GAMES.length&&!run.activeAttempt?summary():startCurrent();
$('start-over').onclick=$('play-again').onclick=()=>{run=newRun();save();startCurrent()};
$('next-now').onclick=startCurrent;$('pause-countdown').onclick=()=>{paused=!paused;displayCountdown()};
$('brand-home').onclick=event=>{event.preventDefault();home()};
$('save-exit').onclick=event=>{event.preventDefault();void exitPlayer()};
$('exit').onclick=$('error-home').onclick=()=>void exitPlayer();$('retry').onclick=()=>startCurrent(attempt?.replayId);
$('settings-toggle').onclick=()=>setSettings(!settingsOpen);
$('settings-close').onclick=()=>{setSettings(false);$('settings-toggle').focus()};
$('settings-dismiss').onclick=()=>setSettings(false,true);
$('tower-pause').onclick=async()=>{const pause=!wireControls?.paused;if(!pause)frame?.focus();await applySetting('set-paused',pause);};
$('sound-toggle').onclick=async()=>{await applySetting('set-muted',!wireControls?.muted);frame?.focus()};
$('wire-quality').onchange=()=>void applySetting('set-quality',$('wire-quality').value);
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&settingsOpen){event.preventDefault();setSettings(false);$('settings-toggle').focus()}});
document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'Exit fullscreen':'Fullscreen'});
$('fullscreen').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>{})};
home();if(new URLSearchParams(location.search).get('results')==='1'&&run?.results.length===GAMES.length)summary();
function openTowerStats(){const gameId=attempt?.gameId||$('replay-tower').dataset.gameId;const path=gameId==='puzzle'?'wire-stats.html':gameId==='tower'?'tower-stats.html':gameId==='kitchen'?'kitchen-stats.html':gameId==='racing'?'racing-stats.html':gameId==='fps'?'fps-stats.html':gameId==='stomper'?'cellar-stats.html':'collection-stats.html';const url=new URL('./dev/'+path,location.href);if(qa)url.searchParams.set('qa','1');window.open(url.href,'tower-developer-stats','popup,width=1100,height=740')}
$('tower-dev').onclick=$('between-dev').onclick=openTowerStats;
$('replay-tower').onclick=()=>playAgain($('replay-tower').dataset.gameId);

function scoreCells(gameId){const s=scoreSummary(run,gameId);return [s.first,s.latest,s.best,s.weighted].map(n=>n===null?'Not measured':String(Math.round(n)));}
function scoreDescription(gameId){const s=scoreSummary(run,gameId);return s.weighted===null?' · Score not measured':` · First: ${Math.round(s.first)} · Latest: ${Math.round(s.latest)} · Best score: ${Math.round(s.best)} · Weighted: ${Math.round(s.weighted)}/1000`;}
function nativePerformance(gameId,message){return gameId==='puzzle'?wirePerformance(message.metrics):message.performance;}
function playAgain(gameId){const a=replayAvailability(run,gameId);if(a.pending){startCurrent(a.pending);return}const next=startReplay(run,gameId);if(!next)return;run=next;save();startCurrent(run.replays.at(-1).id);}
async function finishLiveAttempt(restart=false){
  if(!attempt||settingsBusy||exiting)return;
  const currentFrame=frame,gameId=attempt.gameId;
  settingsBusy=true;renderSettings();headerStatus('Recording progress…');
  try{
    let outcome='skipped',performance=null;
    if(frameReady&&gameId==='puzzle'){
      const snapshot=await requestWire('save-exit');if(!snapshot.ok)throw Error('Save failed');
      const p=wirePerformance(snapshot.metrics);
      if(p&&(p.levelsCompleted>0||p.circuits.some(c=>c.drags>0))){performance=p;outcome=snapshot.completedOutcome||'partial';}
    }else if(frameReady&&['tower','kitchen','racing','fps','stomper'].includes(gameId)){
      const snapshot=await requestWire('finish-attempt');if(!snapshot.ok)throw Error('Snapshot failed');
      outcome=snapshot.completedOutcome;performance=outcome==='skipped'?null:snapshot.performance;
    }
    if(frame!==currentFrame)return;
    const next=attempt.replayId?finishReplay(run,attempt.replayId,outcome,Date.now(),performance):recordResult(run,gameId,outcome,Date.now(),performance);
    if(!next)throw Error('Could not record attempt');
    run=next;save();between(run.results.find(r=>r.gameId===gameId));
    if(restart)playAgain(gameId);
  }catch{if(frame===currentFrame)headerStatus('Could not record progress. Please try again.');}
  finally{settingsBusy=false;renderSettings();}
}
$('continue-game').onclick=()=>void finishLiveAttempt();
$('summary-metrics').onclick=()=>{if(parent!==window&&new URLSearchParams(location.search).get('desktop')==='1'){parent.postMessage({type:'desktop:metrics',qa,runId:run.id},location.origin);return;}const url=new URL('./metrics.html',location.href);url.searchParams.set('run',run.id);if(qa)url.searchParams.set('qa','1');location.assign(url.href);};

function publishDesktop(){const back=document.getElementById('desktop-return');if(back)back.hidden=phase==='playing';if(parent===window||new URLSearchParams(location.search).get('desktop')!=='1')return;const completed=(run?.results||[]).map(r=>r.gameId);const results=Object.fromEntries((run?.results||[]).map(r=>{const s=scoreSummary(run,r.gameId);return [r.gameId,(OUTCOME_LABELS[r.outcome]||r.outcome)+(s.weighted===null?'':' · '+Math.round(s.weighted)+'/1000')];}));parent.postMessage({type:'desktop:state',phase,run,gameName:attempt?GAMES.find(g=>g.id===attempt.gameId)?.name:null,state:{activeGame:run?.activeAttempt?.gameId||null,completed,results,replays:{},availability:Object.fromEntries(GAMES.map(g=>[g.id,replayAvailability(run,g.id)]))}},location.origin);}
addEventListener('message',event=>{if(parent===window||event.source!==parent||event.origin!==location.origin||event.data?.type!=='desktop:command')return;const {action,gameId}=event.data;if(action==='exit'){if(phase==='playing')void exitPlayer();else home();return;}if(action==='continue'){if(phase==='playing')void (async()=>{await finishLiveAttempt();if(phase==='between')startCurrent();})();return;}if(action==='sync'){publishDesktop();return;}if(action==='results'){if(run?.results.length===GAMES.length)summary();return;}if(action!=='launch'||phase==='playing')return;const game=GAMES.find(g=>g.id===gameId);if(!game)return;if(run?.activeAttempt&&run.activeAttempt.gameId!==gameId){headerStatus('Resume the unfinished game before starting another.');publishDesktop();return;}if(run?.results.some(r=>r.gameId===gameId)){playAgain(gameId);}else if(GAMES[run?.results.length||0]?.id===gameId){startCurrent();}publishDesktop();});
if(new URLSearchParams(location.search).get('desktop')==='1'){
 const back=document.createElement('button');back.id='desktop-return';back.textContent='← Back to desktop';back.className='small-button';back.style.cssText='position:fixed;right:20px;bottom:16px;z-index:20;background:#edf3fa;color:#17324d;border:1px solid #9baabb';back.onclick=()=>{if(phase==='playing')void exitPlayer();else home();};document.body.append(back);back.hidden=phase==='playing';
}

// A visible, pointer-accessible exit remains inside the fullscreen player.
const leaveFullscreen=document.createElement('button');leaveFullscreen.id='leave-game-fullscreen';leaveFullscreen.type='button';leaveFullscreen.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h6V3m12 6h-6V3M3 15h6v6m12-6h-6v6"/></svg>Windowed';leaveFullscreen.hidden=true;leaveFullscreen.onclick=()=>{if(parent!==window)parent.postMessage({type:'desktop:leave-fullscreen'},location.origin);else if(document.fullscreenElement)void document.exitFullscreen();};$('player').append(leaveFullscreen);
addEventListener('message',e=>{if(e.source===parent&&e.origin===location.origin&&e.data?.type==='desktop:fullscreen-state')leaveFullscreen.hidden=!e.data.active;});
