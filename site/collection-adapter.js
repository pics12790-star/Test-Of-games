(() => {
  const params=new URLSearchParams(location.search);
  if(parent===window || params.get('collection')!=='1')return;
  const gameId=document.documentElement.dataset.collectionGame;
  const base={version:1,gameId,runId:params.get('suiteRun'),attemptId:params.get('suiteAttempt')};
  let done=false,controlsReady=false;
  let towerGame=null;
  const queued=[];
  const send=value=>parent.postMessage({...base,...value},location.origin);
  let readySent=false;const ready=()=>{if(!readySent){readySent=true;send({type:'collection:ready'});}};
  const dispatch=command=>dispatchEvent(new CustomEvent('collection:command',{detail:command}));
  if(gameId==='tower'){
    document.documentElement.dataset.collectionEmbedded='true';
    let tower=null;
    const controls=()=>({muted:!tower.audioManager.soundEnabled,soundSupported:!!(window.AudioContext||window.webkitAudioContext),paused:tower.state==='PAUSED',pauseSupported:!document.getElementById('briefing').open&&!document.getElementById('enemy-catalogue')?.open&&['PLAYING','PAUSED'].includes(tower.state)});
    const report=()=>send({type:'collection:controls',controls:controls()});
    document.addEventListener('tower:ready',event=>{
      tower=event.detail;towerGame=tower;
      const update=tower.updateState.bind(tower);
      tower.updateState=(...args)=>{const result=update(...args);report();return result};
      const toggle=tower.audioManager.toggleSound.bind(tower.audioManager);
      tower.audioManager.toggleSound=()=>{const result=toggle();report();return result};
      report();ready();
    },{once:true});
    addEventListener('message',event=>{
      const value=event.data;
      if(!tower||event.source!==parent||event.origin!==location.origin||!value||value.version!==1||value.type!=='collection:command'||value.gameId!==base.gameId||value.runId!==base.runId||value.attemptId!==base.attemptId||typeof value.requestId!=='string'||!/^[\w-]{1,80}$/.test(value.requestId)||!['set-muted','set-paused','finish-attempt'].includes(value.command)||(value.command!=='finish-attempt'&&typeof value.value!=='boolean'))return;
      let ok=true;
      if(value.command==='finish-attempt'){
        const m=tower.metrics;if(m){m.clock();m.poll();m.persist();}
        const s=m?.session;
        const performance=s?{version:s.version,difficulty:s.difficulty,configuration:'six-round-warden-v2',score:s.score.total,components:{waves:s.score.waves,boss:s.score.boss,survival:s.score.survival},activeMs:s.activeMs,nativeRetries:s.retries||0,metricsId:s.id,retriesAfterDefeat:0}:null;
        send({type:'collection:command-result',requestId:value.requestId,command:value.command,ok:true,controls:controls(),completedOutcome:s?.activeMs>0?'partial':'skipped',performance});return;
      }
      if(value.command==='set-muted'){
        tower.audioManager.init();
        if(tower.audioManager.soundEnabled===value.value)tower.audioManager.toggleSound();
        tower.uiManager.updateHUD();
      }else if(controls().pauseSupported){
        tower.audioManager.init();
        tower.updateState(value.value?'PAUSED':'PLAYING');
      }else ok=false;
      send({type:'collection:command-result',requestId:value.requestId,command:value.command,ok,controls:controls()});
    });
  }
  if(gameId==='kitchen'){
    document.documentElement.dataset.collectionEmbedded='true';
    addEventListener('kitchen:ready',ready,{once:true});
    addEventListener('message',event=>{
      const value=event.data;
      if(event.source!==parent||event.origin!==location.origin||!value||value.version!==1||value.type!=='collection:command'||value.gameId!==base.gameId||value.runId!==base.runId||value.attemptId!==base.attemptId||typeof value.requestId!=='string'||!/^[\w-]{1,80}$/.test(value.requestId)||!['set-muted','finish-attempt'].includes(value.command)||(value.command==='set-muted'&&typeof value.value!=='boolean'))return;
      const request={requestId:value.requestId,command:value.command,value:value.value};
      if(controlsReady)dispatch(request);else if(queued.length<8)queued.push(request);
    });
    addEventListener('collection:controls',event=>{
      controlsReady=true;send({type:'collection:controls',controls:event.detail});if(gameId==='puzzle')ready();
      for(const request of queued.splice(0))dispatch(request);
    });
    addEventListener('collection:command-result',event=>send({type:'collection:command-result',...event.detail}));
  }
  if(['racing','fps','stomper'].includes(gameId)){
    document.documentElement.dataset.collectionEmbedded='true';
    addEventListener(gameId==='stomper'?'stomper:ready':gameId==='fps'?'fps:ready':'racing:ready',ready,{once:true});
    addEventListener('message',event=>{
      const value=event.data;
      if(event.source!==parent||event.origin!==location.origin||!value||value.version!==1||value.type!=='collection:command'||value.gameId!==base.gameId||value.runId!==base.runId||value.attemptId!==base.attemptId||typeof value.requestId!=='string'||!/^[\w-]{1,80}$/.test(value.requestId)||!['set-paused','finish-attempt'].includes(value.command)||(value.command==='set-paused'&&typeof value.value!=='boolean'))return;
      const request={requestId:value.requestId,command:value.command,value:value.value};
      if(controlsReady)dispatch(request);else if(queued.length<8)queued.push(request);
    });
    addEventListener('collection:controls',event=>{
      controlsReady=true;send({type:'collection:controls',controls:event.detail});if(gameId==='puzzle')ready();
      for(const request of queued.splice(0))dispatch(request);
    });
    addEventListener('collection:command-result',event=>send({type:'collection:command-result',...event.detail}));
  }
  if(gameId==='puzzle'){
    addEventListener('message',event=>{
      const value=event.data;
      if(event.source!==parent || event.origin!==location.origin || !value || value.version!==1 ||
        value.type!=='collection:command' || value.gameId!==base.gameId || value.runId!==base.runId || value.attemptId!==base.attemptId ||
        typeof value.requestId!=='string' || !/^[\w-]{1,80}$/.test(value.requestId))return;
      const {requestId,command,value:setting}=value;
      if(!((command==='set-muted'||command==='set-menu-open')&&typeof setting==='boolean') &&
        !(command==='set-quality'&&['high','low'].includes(setting)) && command!=='save-exit')return;
      const request={requestId,command,value:setting};
      if(controlsReady)dispatch(request);else if(queued.length<8)queued.push(request);
    });
    addEventListener('collection:controls',event=>{
      controlsReady=true;send({type:'collection:controls',controls:event.detail});if(gameId==='puzzle')ready();
      for(const request of queued.splice(0))dispatch(request);
    });
    addEventListener('collection:command-result',event=>send({type:'collection:command-result',...event.detail}));
  }
  addEventListener('collection:continue-request',()=>send({type:'collection:continue-request'}));
  addEventListener('collection:restart-request',()=>send({type:'collection:restart-request'}));
  addEventListener('collection:exit',()=>send({type:'collection:exit'}));
  addEventListener('collection:complete',event=>{
    const outcome=event.detail?.outcome;
    if(done || !['win','loss','draw','completed'].includes(outcome))return;
    let performance;
    const metrics=gameId==='puzzle'?event.detail?.metrics:undefined;
    if(gameId==='tower'){try{const params=new URLSearchParams(location.search),key='tower:metrics:v1'+(params.get('qa')==='1'?':qa':''),session=towerGame?.metrics?.session||JSON.parse(localStorage.getItem(key)).sessions.findLast(row=>row.collectionAttemptId===base.attemptId);performance={version:session.version,difficulty:session.difficulty,configuration:'six-round-warden-v2',score:session.score.total,components:{waves:session.score.waves,boss:session.score.boss,survival:session.score.survival},activeMs:session.activeMs,nativeRetries:session.retries||0,metricsId:session.id,retriesAfterDefeat:0};}catch{}}
    if(['stomper','kitchen','racing','fps'].includes(gameId)&&event.detail?.performance)performance=event.detail.performance;
    done=true;send({type:'collection:complete',outcome,...(performance?{performance}:{}),...(metrics?{metrics}:{})});
  });
  addEventListener('error',event=>{if(event.error && !done)send({type:'collection:error'})});
  if(!['puzzle','tower','kitchen','racing','fps','stomper'].includes(gameId)){
    if(document.readyState==='loading')addEventListener('DOMContentLoaded',ready,{once:true});
    else ready();
  }
})();

