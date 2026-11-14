(() => {
 const params=new URLSearchParams(location.search),embedded=parent!==window&&params.get('collection')==='1';let recorder,ready=false,done=false,lastNative=null,lastControls='';
 const controls=()=>({muted:false,soundSupported:false,paused:!!window.__cellarTelemetry?.paused,pauseSupported:ready&&!done});
 const emit=(type,detail)=>dispatchEvent(new CustomEvent(type,{detail}));
 const queue=r=>{(window.__cellarCommands??=[]).push(r);};
 let autoPaused=false,manualPaused=false,ending=false;
 addEventListener('cellar:menu',e=>{manualPaused=e.detail===true;autoPaused=false;if(!manualPaused)document.getElementById('canvas')?.focus({preventScroll:true});});
 const focusCanvas=()=>document.getElementById?.('canvas')?.focus({preventScroll:true});
 const resumeAutomaticPause=()=>{if(!ready||done||ending||manualPaused||document.hidden)return;focusCanvas();if(autoPaused){autoPaused=false;queue({command:'set-paused',value:false,requestId:'presence'});}};
 function poll(){const s=window.__cellarTelemetry;if(!recorder||!s||s===lastNative)return;lastNative=s;recorder.ingest(s);if(!ready){ready=true;emit('stomper:ready');if(document.hasFocus?.())resumeAutomaticPause();}const current=JSON.stringify(controls());if(current!==lastControls){lastControls=current;emit('collection:controls',controls());}if(s.status==='completed'&&!done){done=true;emit('collection:complete',{outcome:s.outcome==='loss'?'loss':'completed',performance:recorder.performance()});}}
 addEventListener('collection:command',e=>{if(!embedded)return;const r=e.detail;if(!['set-paused','finish-attempt'].includes(r?.command))return;if(r.command==='finish-attempt'){ending=true;manualPaused=true;}else{manualPaused=r.value;autoPaused=false;if(!r.value)focusCanvas();}queue(r);});
 addEventListener('cellar:command-result',e=>{const r=e.detail;poll();const s=recorder?.session;let extra={};if(r.command==='finish-attempt'){const performance=recorder?.finish('partial');extra={performance,completedOutcome:s?.status==='completed'?(s.outcome==='loss'?'loss':'completed'):s?.hasStarted?'partial':'skipped'};}emit('collection:command-result',{...r,controls:controls(),...extra});});
 const pause=()=>{if(ready&&!done&&!manualPaused&&!ending){autoPaused=true;queue({command:'set-paused',value:true,requestId:'presence'});}};
 addEventListener('blur',pause);addEventListener('focus',resumeAutomaticPause);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else if(document.hasFocus())resumeAutomaticPause();});
 document.addEventListener('pointerdown',e=>{if(e.target?.id==='canvas')resumeAutomaticPause();});
 document.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowDown','Space','KeyA','KeyD','KeyW','KeyS','KeyR','KeyX'].includes(e.code))resumeAutomaticPause();});
 addEventListener('pagehide',()=>recorder?.finish('interrupted'));
 import('./cellar-metrics.mjs').then(({CellarMetrics})=>{recorder=new CellarMetrics({search:location.search});if(params.get('qa')==='1')window.__cellarMetrics=recorder;poll();setInterval(poll,100);}).catch(error=>emit('collection:error',{message:String(error)}));
})();

