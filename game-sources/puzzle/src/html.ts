/// <reference path="audio.ts" />
/// <reference path="metrics.ts" />
const elementById = (id: string) => document.getElementById(id)!;
const gameElement = elementById('game');
const contentElement = elementById('content');
const menuElement = elementById('menu');
const loadingElement = elementById('loading');
const levelDoneElement = elementById('levelDone');
const nextMsg = elementById('nextMsg');
const nextBtn = elementById('nextBtn') as HTMLButtonElement;
const startBtn = elementById('startBtn') as HTMLButtonElement;
const continueBtn = elementById('continueBtn') as HTMLButtonElement;
const resetBtn = elementById('resetBtn') as HTMLButtonElement;
const skipBtn = elementById('skipBtn') as HTMLButtonElement;
const saveExitBtn = elementById('saveExitBtn') as HTMLButtonElement;
const levelInfo = elementById('levelInfo');
const nodeInfo = elementById('nodeInfo');
const statusText = elementById('statusText');
const puzzleParams = new URLSearchParams(location.search);
const wireEmbedded = parent !== window && puzzleParams.get('collection') === '1';
document.documentElement.classList.toggle('embedded-wire', wireEmbedded);
const puzzleSaveKey = 'gamer-profile:circuit-link:session:v2' +
    (puzzleParams.get('collection') === '1' ? ':' + (puzzleParams.get('suiteRun') || 'collection') : '') +
    (puzzleParams.get('replay') ? ':replay:' + puzzleParams.get('replay') : '') +
    (puzzleParams.get('qa') === '1' ? ':qa' : '');
type CircuitResult = 'pending' | 'solved' | 'skipped';
type CircuitSession = { version: 2; order: string; level: number; elapsedMs: number; results: CircuitResult[]; finished: boolean; circuit?: SavedCircuit; metricsId?:string };
let wireMetricStorage:Storage|undefined;
try{wireMetricStorage=localStorage;}catch{}
const wireMetrics=createWireMetrics({storage:wireMetricStorage,now:()=>performance.now(),wallNow:()=>Date.now(),
    id:()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10),qa:puzzleParams.get('qa')==='1',
    order:circuitOrder,context:puzzleParams.get('collection')==='1'?'collection '+(puzzleParams.get('suiteRun')||''):'standalone'});
wireMetrics.setPresence('visible',!document.hidden);
wireMetrics.setPresence('focused',document.hasFocus());
document.addEventListener('visibilitychange',()=>wireMetrics.setPresence('visible',!document.hidden));
window.addEventListener('blur',()=>wireMetrics.setPresence('focused',false));
const resumeMetricFocus=()=>{wireMetrics.setPresence('focused',true);wireMetrics.setPresence('debug',false);};
window.addEventListener('focus',resumeMetricFocus);
document.addEventListener('pointerdown',resumeMetricFocus,{capture:true});
document.addEventListener('keydown',resumeMetricFocus,{capture:true});
const newCircuitSession = (): CircuitSession => ({version:2,order:circuitOrder.join(''),level:0,elapsedMs:0,results:circuitOrder.map(()=>'pending'),finished:false});
const readCircuitSave = (): CircuitSession | undefined => {
    try {
        const value = JSON.parse(localStorage.getItem(puzzleSaveKey) || 'null');
        if(value?.version!==2 || value.order!==circuitOrder.join('') || !Number.isInteger(value.level) ||
            value.level<0 || value.level>=gameData.levels.length || !Number.isFinite(value.elapsedMs) || value.elapsedMs<0 ||
            !Array.isArray(value.results) || value.results.length!==gameData.levels.length ||
            !value.results.every((r:unknown)=>r==='pending'||r==='solved'||r==='skipped') || typeof value.finished!=='boolean')return;
        if(typeof value.metricsId!=='string'||value.metricsId.length>100)delete value.metricsId;
        return value;
    } catch (_) { return; }
};
const writeCircuitSave = (state: CircuitSession) => {
    try { localStorage.setItem(puzzleSaveKey, JSON.stringify(state)); return true; }
    catch (_) { elementById('saveNote').textContent='Storage is unavailable. Keep this tab open to retain progress.';return false; }
};
const formatCircuitTime = (milliseconds: number) => {
    const total = Math.floor(milliseconds/1000), seconds = String(total%60).padStart(2,'0');
    return total>=3600 ? Math.floor(total/3600)+':'+String(Math.floor(total/60)%60).padStart(2,'0')+':'+seconds : String(Math.floor(total/60)).padStart(2,'0')+':'+seconds;
};
const updateStudioSignal = (count: number, total: number) => {
    nodeInfo.textContent = count + ' / ' + total;
};
const updateStudioProgress = (current: number, results: CircuitResult[]) => {
    const dots = document.getElementById('levelDots');
    if(!dots)return;
    dots.replaceChildren();
    gameData.levels.forEach((_, i) => {
        const result = results[i];
        const dot = document.createElement('li');
        dot.textContent = result==='solved' ? '✓' : result==='skipped' ? '−' : String(i+1);
        dot.className = result==='solved' ? 'done' : result==='skipped' ? 'skipped' : i===current ? 'current' : '';
        dot.setAttribute('aria-label','Level '+(i+1)+': '+(result==='pending'&&i===current?'current':result));
        if(i===current && result==='pending')dot.setAttribute('aria-current','step');
        dots.appendChild(dot);
    });
};
let cableInstruction = '';
let cableFaultState: boolean | undefined;
const levelHintElement = elementById('levelHint');
const levelHintTag = elementById('levelHintTag');
const levelHintText = elementById('levelHintText');
const setLevelHint = (tag: string, text: string) => {
    levelHintTag.textContent = tag;
    levelHintText.textContent = text;
    levelHintElement.hidden = !text;
};
const setCableInstruction = (text: string) => {cableInstruction=text;cableFaultState=undefined;statusText.textContent=text;statusText.classList.remove('fault-text');};
const updateCableFeedback = (fault: boolean) => {
    if(cableFaultState===fault)return;
    if(fault&&cableFaultState===false)wireAudio.play('fault');
    cableFaultState=fault;
    statusText.textContent=fault ? 'Fault: clear the blades or bare-wire crossings.' : cableInstruction;
    statusText.classList.toggle('fault-text',fault);
    elementById('powerLamp').classList.toggle('fault',fault);
    elementById('powerLamp').setAttribute('aria-label',fault?'Circuit fault':'Console ready');
};
