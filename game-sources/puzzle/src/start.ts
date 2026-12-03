/// <reference path="types.ts" />
/// <reference path="utils.ts" />
/// <reference path="math-util.ts" />
/// <reference path="html.ts" />
/// <reference path="resources.ts" />
/// <reference path="game.ts" />

const prepareGame = () => {
    generateResources(percent => {loadingElement.textContent='Checking submarine systems… '+Math.round(percent)+'%';}, resources => {
        const game = createGame();
        let state = readCircuitSave() || newCircuitSession();
        let currentLevel = state.level;
        let activeLevel: ReturnType<typeof game.createLevel> | undefined;
        let completed = false;
        let runningSince: number | undefined;
        let elapsedBefore = state.elapsedMs;
        let sessionStarted = false;
        let transitionTimer: ReturnType<typeof setInterval> | undefined;
        let collectionEndTimer: ReturnType<typeof setTimeout> | undefined;
        const clearTransition = () => {clearInterval(transitionTimer);transitionTimer=undefined;clearTimeout(collectionEndTimer);collectionEndTimer=undefined;};
        const elapsed = () => elapsedBefore + (runningSince===undefined ? 0 : performance.now()-runningSince);
        const showTime = () => {elementById('elapsedTime').textContent=formatCircuitTime(elapsed());};
        const pauseClock = () => {elapsedBefore=elapsed();runningSince=undefined;showTime();};
        const checkpoint = () => {
            if(!sessionStarted)return;
            wireMetrics.flush();
            state.elapsedMs=elapsed();
            if(activeLevel && !completed && !state.finished)state.circuit=activeLevel.snapshot();
            return writeCircuitSave(state);
        };
        const showMenu = (saved = false) => {
            clearTransition();
            wireAudio.setActive(false);
            activeLevel?.dispose();contentElement.replaceChildren();
            const canResume=!state.finished&&(sessionStarted||!!readCircuitSave());
            gameElement.dataset.mode='menu';menuElement.hidden=false;levelDoneElement.hidden=true;
            menuElement.dataset.view=canResume||saved?'saved':'welcome';
            elementById('startGuide').hidden=canResume||saved||state.finished;
            continueBtn.hidden=!canResume;
            continueBtn.textContent='Resume level '+(state.level+1);
            resetBtn.disabled=skipBtn.disabled=saveExitBtn.disabled=true;
            elementById('title').textContent=canResume||saved?'Session saved.':'Restore the power.';
            elementById('description').textContent=canResume||saved?
                'Level '+(state.level+1)+' of '+gameData.levels.length+' · '+formatCircuitTime(elapsed())+' elapsed':
                'Drag the plug from OUT, wrap every power node, then connect to IN.';
            elementById('saveNote').textContent=canResume||saved?'Cable route, progress and time saved on this device.':'Saved on this device.';
            setCableInstruction('');setLevelHint('','');updateCableFeedback(false);
            levelInfo.textContent=(state.finished?'9':String(state.level+1))+' / '+gameData.levels.length;
            updateStudioProgress(state.level,state.results);
            showTime();
            if(saved&&canResume)continueBtn.focus();
        };
        const beginLevel = (restore?: SavedCircuit) => {
            clearTransition();
            activeLevel?.dispose();contentElement.replaceChildren();completed=false;nextBtn.disabled=false;currentLevel=state.level;
            wireMetrics.beginRound(currentLevel,gameData.levels[currentLevel].spools.length);
            menuElement.hidden=true;levelDoneElement.hidden=true;gameElement.dataset.mode='playing';
            resetBtn.disabled=skipBtn.disabled=false;saveExitBtn.disabled=false;
            levelInfo.textContent=(currentLevel+1)+' / '+gameData.levels.length;
            updateStudioProgress(currentLevel,state.results);
            const levelHints: Record<number, [string, string]> = {
                0: ['Level 1 · Cables', 'Drag the plug from OUT, wrap around both power nodes, and connect to IN. Bare copper cannot cross itself.'],
                1: ['Level 2 · Fans', 'Keep the cable clear of the spinning fan blades—touching a blade rim causes a fault.'],
                2: ['Level 3 · INS Reels', 'Wrap an INS reel to toggle a protective sleeve. Sleeved wire can cross other cables, but still avoid blades.']
            };
            const hint = levelHints[currentLevel];
            setLevelHint(hint ? hint[0] : '', hint ? hint[1] : '');
            setCableInstruction(hint ? hint[1] :
                gameData.levels[currentLevel].isolators.length?'Wrap an INS reel to switch between bare copper and a protective sleeve.':'Keep the bare copper clear of other cables and blade rims.');
            const finishLevel = (skipped = false) => {
                if(completed)return;
                wireMetrics.finish(skipped?'skipped':'solved');
                completed=true;activeLevel?.shutdown();resetBtn.disabled=skipBtn.disabled=true;
                state.results[currentLevel]=skipped?'skipped':'solved';
                state.circuit=undefined;
                state.finished=currentLevel===gameData.levels.length-1;
                state.level=Math.min(currentLevel+1,gameData.levels.length-1);
                if(state.finished)pauseClock();
                checkpoint();
                const skippedCount=state.results.filter(r=>r==='skipped').length;
                if(!skipped)wireAudio.play('complete');
                if(skipped && !state.finished){beginLevel();return;}
                nextMsg.textContent=state.finished?(gameData.levels.length-skippedCount)+' solved · '+skippedCount+' skipped':'Connected';
                nextBtn.textContent=state.finished?(wireEmbedded?'Returning to results…':'Play again'):'Next · 3s';
                nextBtn.disabled=state.finished&&wireEmbedded;
                levelDoneElement.hidden=false;
                gameElement.dataset.mode=state.finished?'finished':'complete';
                statusText.classList.remove('fault-text');
                statusText.textContent=state.finished?'Session finished.':skipped?'Skipped. This circuit does not count as solved.':'Power restored. Every node connected.';
                updateStudioProgress(state.level,state.results);
                const advance = () => {
                    if(!completed)return;
                    clearTransition();
                    state.finished?beginSession(false):beginLevel();
                };
                nextBtn.onclick=advance;
                if(!state.finished){
                    const deadline=performance.now()+3000;
                    transitionTimer=setInterval(()=>{
                        const remaining=Math.ceil((deadline-performance.now())/1000);
                        if(remaining<=0){advance();return;}
                        nextBtn.textContent='Next · '+remaining+'s';
                    },100);
                }
                if(state.finished)collectionEndTimer=setTimeout(()=>window.dispatchEvent(new CustomEvent('collection:complete',{detail:{outcome:skippedCount?'completed':'win',metrics:wireMetrics.inspect()}})),skipped?0:WIRE_COMPLETE_TAIL_MS);
            };
            activeLevel=game.createLevel(gameData.levels[currentLevel],resources,()=>finishLevel(),restore);
            activeLevel.canvas.setAttribute('aria-label','Level '+(currentLevel+1)+': drag the brass plug around every power node and connect to IN.');
            contentElement.appendChild(activeLevel.canvas);
            resetBtn.onclick=()=>{wireMetrics.reset();state.circuit=undefined;beginLevel();checkpoint();};
            skipBtn.onclick=()=>finishLevel(true);
            if(puzzleParams.get('qa')==='1'){
                (window as unknown as {__collectionPuzzleComplete?:()=>void}).__collectionPuzzleComplete=()=>finishLevel();
                (window as unknown as {__circuitSnapshot?:()=>unknown}).__circuitSnapshot=()=>({state:{...state,elapsedMs:elapsed()},circuit:activeLevel?.snapshot(),originalLevel:circuitOrder[currentLevel]});
                (window as unknown as {__wireRenderStats?:()=>unknown}).__wireRenderStats=()=>activeLevel?.renderStats();
                (window as unknown as {__wireDiagnostics?:unknown}).__wireDiagnostics={audio:wireAudio,metrics:wireMetrics,graphics:wireGraphics};
            }
            checkpoint();
        };
        const beginSession = (resume: boolean) => {
            wireAudio.setActive(true);wireAudio.unlock();
            state=resume?(sessionStarted?state:(readCircuitSave()||state)):newCircuitSession();
            state.metricsId=wireMetrics.startSession(resume?state.metricsId:undefined,state.results,resume&&!state.metricsId&&state.elapsedMs>0?state.level:-1);
            elapsedBefore=state.elapsedMs;runningSince=performance.now();sessionStarted=true;
            beginLevel(resume?state.circuit:undefined);
        };
        const saveAndPause=()=>{
            clearTransition();
            wireMetrics.finish('paused');
            pauseClock();const stored=!sessionStarted||checkpoint()===true;activeLevel?.shutdown();
            setDeskMenu(false);
            if(stored)showMenu(sessionStarted);else {
                showMenu();elementById('title').textContent='Session paused.';
                elementById('saveNote').textContent='Storage is unavailable. Keep this tab open and use Resume.';
            }
            return {ok:stored,metrics:wireMetrics.inspect(),completedOutcome:state.finished?(state.results.includes('skipped')?'completed':'win'):undefined};
        };
        saveExitBtn.onclick=()=>{
            if(saveAndPause().ok)window.dispatchEvent(new CustomEvent('collection:exit'));
        };
        startBtn.onclick=()=>beginSession(false);
        continueBtn.onclick=()=>beginSession(true);
        const soundToggle=elementById('soundToggleBtn') as HTMLButtonElement;
        const updateSoundToggle=()=>{
            soundToggle.disabled=!wireAudio.supported;
            soundToggle.textContent=!wireAudio.supported?'Sound unavailable':wireAudio.muted?'Sound: Off':'Sound: On';
            soundToggle.setAttribute('aria-pressed',String(!wireAudio.muted));
            soundToggle.title=wireAudio.muted?'Turn sound on':'Mute sound';
        };
        soundToggle.onclick=()=>{wireAudio.setMuted(!wireAudio.muted);updateSoundToggle();};
        updateSoundToggle();
        const deskMenu=elementById('deskMenu'),menuToggle=elementById('menuToggleBtn');
        const setDeskMenu=(open:boolean)=>{
            deskMenu.dataset.open=String(open);
            wireMetrics.setPresence('menu',open);
            elementById('primaryActions').hidden=open;
            elementById('menuOptions').hidden=!open;
            elementById('menuLabel').textContent=open?'Back':'Menu';
            menuToggle.setAttribute('aria-expanded',String(open));
            if(!open&&deskMenu.contains(document.activeElement))menuToggle.focus();
        };
        menuToggle.onclick=()=>setDeskMenu(deskMenu.dataset.open!=='true');
        document.addEventListener('keydown',event=>{
            if(event.key==='Escape'&&deskMenu.dataset.open==='true')setDeskMenu(false);
        });
        const fullscreenButton=elementById('fullscreenBtn') as HTMLButtonElement;
        fullscreenButton.disabled=!document.fullscreenEnabled;
        fullscreenButton.onclick=()=>{
            const action=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
            void action.catch(()=>{fullscreenButton.textContent='Fullscreen unavailable';});
        };
        document.addEventListener('fullscreenchange',()=>{
            fullscreenButton.textContent=document.fullscreenElement?'Exit fullscreen':'Fullscreen';
        });
        const graphics=elementById('graphicsQuality') as HTMLSelectElement;
        graphics.value=wireGraphics.quality;
        graphics.onchange=()=>wireGraphics.set(graphics.value==='low'?'low':'high');
        const controls=()=>({muted:wireAudio.muted,quality:wireGraphics.quality,soundSupported:wireAudio.supported});
        if(wireEmbedded){
            deskMenu.hidden=false;
            elementById('graphicsQuality').closest('label')!.hidden=false;
            elementById('menuOptions').append(elementById('graphicsQuality').closest('label')!);
            fullscreenButton.hidden=true;saveExitBtn.hidden=true;

            // The adapter accepts only commands from this collection's parent and attempt.
            window.addEventListener('collection:command',((event:CustomEvent)=>{
                const {requestId,command,value}=event.detail;
                let result:{ok:boolean;completedOutcome?:string;metrics?:WireMetricSession}={ok:true};
                try{
                    if(command==='set-muted'&&typeof value==='boolean'){
                        wireAudio.setMuted(value);updateSoundToggle();
                    }else if(command==='set-quality'&&(value==='high'||value==='low')){
                        wireGraphics.set(value);graphics.value=value;
                    }else if(command==='set-menu-open'&&typeof value==='boolean'){
                        wireMetrics.setPresence('menu',value);
                        wireAudio.setActive(!value&&sessionStarted&&gameElement.dataset.mode!=='menu');
                    }else if(command==='save-exit')result=saveAndPause();
                    else result={ok:false};
                }catch{result={ok:false};}
                window.dispatchEvent(new CustomEvent('collection:command-result',{detail:{requestId,command,...result,controls:controls()}}));
            }) as EventListener);
        }
        const statsLink=elementById('devStatsLink') as HTMLAnchorElement;
        statsLink.onclick=()=>{
            checkpoint();
            wireMetrics.setPresence('debug',true);
            const url=new URL('../../dev/wire-stats.html',location.href);
            if(puzzleParams.get('qa')==='1')url.searchParams.set('qa','1');
            if(wireMetrics.id)url.searchParams.set('session',wireMetrics.id);
            statsLink.href=url.href;
            const statsWindow=window.open(url.href,'wire-developer-stats','popup,width=1100,height=740');
            if(statsWindow){statsWindow.opener=null;statsWindow.focus();return false;}
        };
        setInterval(showTime,250);
        setInterval(checkpoint,2000);
        window.addEventListener('pagehide',()=>{wireMetrics.finish('paused');checkpoint();wireMetrics.flush();});
        window.addEventListener('pageshow',event=>{
            if(event.persisted&&gameElement.dataset.mode==='playing')wireMetrics.beginRound(state.level,gameData.levels[state.level].spools.length);
        });
        document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpoint();});
        loadingElement.hidden=true;elementById('menuActions').hidden=false;
        showMenu();
        if(wireEmbedded)window.dispatchEvent(new CustomEvent('collection:controls',{detail:controls()}));
    });
};
prepareGame();
