/// <reference path="quality.ts" />
// User-provided recordings for cues/music; procedural cable friction and machinery.
type WireCue = 'grab' | 'power' | 'insulator' | 'fault' | 'complete' | 'dock';
const WIRE_AUDIO_LEVEL = .35;
const WIRE_COMPLETE_TAIL_MS = 1950;
type WireRecording = 'plug' | 'node' | 'fault' | 'complete' | 'piano';
const WIRE_RECORDINGS: Record<WireRecording,string> = {
    plug:'plug-click.mp3',node:'node-click.mp3',fault:'fault-buzz.mp3',
    complete:'level-clear.mp3',piano:'piano-loop.mp3'
};
const WIRE_CUE_RECORDINGS: Record<WireCue,WireRecording> = {
    grab:'plug',dock:'plug',insulator:'plug',power:'node',fault:'fault',complete:'complete'
};
const WIRE_CUE_LEVELS: Record<WireCue,number> = {
    grab:.18,dock:.16,insulator:.14,power:.22,fault:.5,complete:.2
};
const WIRE_PIANO_LEVEL=.4;
const wireNoiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();
const wireNoise = (context: BaseAudioContext) => {
    let buffer = wireNoiseBuffers.get(context);
    if (buffer) return buffer;
    buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = buffer.getChannelData(0);
    let seed = 17391, previous = 0;
    for (let i=0;i<samples.length;i++) {
        seed = (Math.imul(seed,1664525)+1013904223)>>>0;
        previous = .28*previous + .72*(seed/2147483648-1);
        samples[i] = previous;
    }
    for(let i=0;i<samples.length;i++)samples[i]*=Math.min(1,i/(context.sampleRate*.01),(samples.length-1-i)/(context.sampleRate*.01));
    wireNoiseBuffers.set(context,buffer);
    return buffer;
};
type WireSource = OscillatorNode | AudioBufferSourceNode;
const createWireDragVoice=(context:BaseAudioContext,output:AudioNode)=>{
    const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
    source.buffer=wireNoise(context);source.loop=true;
    filter.type='bandpass';filter.frequency.value=430;filter.Q.value=.6;
    gain.gain.value=0;source.connect(filter);filter.connect(gain);gain.connect(output);
    source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
    return {source,filter,gain};
};
const renderWireRecording=(context:BaseAudioContext,output:AudioNode,buffer:AudioBuffer,cue:WireCue,at=context.currentTime,track?:(source:WireSource)=>void)=>{
    const source=context.createBufferSource(),gain=context.createGain(),end=at+buffer.duration;
    source.buffer=buffer;
    gain.gain.setValueAtTime(0,at);
    gain.gain.linearRampToValueAtTime(WIRE_CUE_LEVELS[cue],at+.003);
    gain.gain.setValueAtTime(WIRE_CUE_LEVELS[cue],Math.max(at+.003,end-.012));
    gain.gain.linearRampToValueAtTime(0,end);
    source.connect(gain);gain.connect(output);track?.(source);
    source.onended=()=>{source.disconnect();gain.disconnect();};
    source.start(at);
    return source;
};
const createWirePiano=(context:BaseAudioContext,output:AudioNode,buffer:AudioBuffer,offset=0,at=context.currentTime)=>{
    const source=context.createBufferSource(),gain=context.createGain();
    source.buffer=buffer;source.loop=true;
    gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(WIRE_PIANO_LEVEL,at+1.2);
    source.connect(gain);gain.connect(output);
    source.onended=()=>{source.disconnect();gain.disconnect();};
    source.start(at,offset%buffer.duration);
    let stopped=false;
    return {duck:(when=context.currentTime,duration=1.8)=>{
        gain.gain.cancelScheduledValues(when);
        gain.gain.setTargetAtTime(WIRE_PIANO_LEVEL*.25,when,.035);
        gain.gain.setTargetAtTime(WIRE_PIANO_LEVEL,when+duration,.18);
    },stop:(when=context.currentTime)=>{
        if(stopped)return;stopped=true;
        gain.gain.cancelScheduledValues(when);gain.gain.setTargetAtTime(0,when,.035);
        source.stop(when+.2);
    }};
};
// A quiet machinery bed beneath the short interaction cues.
const WIRE_AMBIENCE_LEVEL=1.15;
const createWireAmbience=(context:BaseAudioContext,output:AudioNode,at=context.currentTime)=>{
    const mix=context.createGain(),nodes:AudioNode[]=[mix],voices:WireSource[]=[];
    mix.gain.setValueAtTime(0,at);mix.gain.linearRampToValueAtTime(WIRE_AMBIENCE_LEVEL,at+1.2);mix.connect(output);
    for(const [frequency,level]of [[65,.012],[130,.004]]){
        const oscillator=context.createOscillator(),gain=context.createGain();
        oscillator.type='sine';oscillator.frequency.value=frequency;gain.gain.value=level;
        oscillator.connect(gain);gain.connect(mix);nodes.push(gain);voices.push(oscillator);
    }
    const air=context.createBufferSource(),filter=context.createBiquadFilter(),airGain=context.createGain();
    air.buffer=wireNoise(context);air.loop=true;
    filter.type='bandpass';filter.frequency.value=180;filter.Q.value=.5;airGain.gain.value=.009;
    air.connect(filter);filter.connect(airGain);airGain.connect(mix);
    nodes.push(filter,airGain);voices.push(air);
    let remaining=voices.length,stopped=false;
    for(const voice of voices){
        voice.onended=()=>{voice.disconnect();if(--remaining===0)for(const node of nodes)node.disconnect();};
        voice.start(at);
    }
    return {stop:(when=context.currentTime)=>{
        if(stopped)return;stopped=true;
        mix.gain.cancelScheduledValues(when);mix.gain.setTargetAtTime(0,when,.06);
        for(const voice of voices){try{voice.stop(when+.4);}catch{}}
    }};
};
const createWireAudio = () => {
    const AudioConstructor = window.AudioContext || (window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    const key='gamer-profile:circuit-link:sound:v1'+(new URLSearchParams(location.search).get('qa')==='1'?':qa':'');
    let muted=false,active=false,activeBeforePageHide=false,context:AudioContext|undefined,master:GainNode|undefined;
    let drag:ReturnType<typeof createWireDragVoice>|undefined;
    let ambience:ReturnType<typeof createWireAmbience>|undefined;
    let piano:ReturnType<typeof createWirePiano>|undefined;
    let lastDrag=0,pianoOffset=0,pianoStartedAt=0,epoch=0,focused=true;
    const buffers=new Map<WireRecording,AudioBuffer>(),failed=new Set<WireRecording>();
    let decodedFor:AudioContext|undefined,recordingsReady:Promise<void>|undefined;
    // Fetch small compressed files while the welcome screen is visible. Decoding
    // and playback still wait for the user's gesture and a live AudioContext.
    const bytes=new Map<WireRecording,Promise<ArrayBuffer|undefined>>();
    for(const name of Object.keys(WIRE_RECORDINGS) as WireRecording[]){
        bytes.set(name,fetch(wireAssetURL('audio/'+WIRE_RECORDINGS[name]))
            .then(response=>response.ok?response.arrayBuffer():undefined).catch(()=>undefined));
    }
    const previous:Partial<Record<WireCue,number>>={},counts:Partial<Record<WireCue|'drag',number>>={};
    const sources=new Set<WireSource>();
    try{muted=localStorage.getItem(key)==='off';}catch{}
    const allowed=()=>active&&!muted&&!document.hidden&&focused;
    const updateGain=()=>{if(context&&master)master.gain.setTargetAtTime(allowed()?WIRE_AUDIO_LEVEL:0,context.currentTime,.008);};
    const ensureAmbience=()=>{
        if(allowed()&&context?.state==='running'&&master&&!ambience)ambience=createWireAmbience(context,master);
        const buffer=buffers.get('piano');
        if(allowed()&&context?.state==='running'&&master&&buffer&&!piano){
            pianoStartedAt=context.currentTime;piano=createWirePiano(context,master,buffer,pianoOffset);
        }
    };
    const loadRecordings=()=>{
        const target=context;
        if(!target)return Promise.resolve();
        if(decodedFor===target&&recordingsReady)return recordingsReady;
        decodedFor=target;buffers.clear();failed.clear();
        recordingsReady=Promise.all((Object.keys(WIRE_RECORDINGS) as WireRecording[]).map(async name=>{
            try{
                const data=await bytes.get(name);
                if(!data)throw Error('Recording unavailable');
                const buffer=await target.decodeAudioData(data.slice(0));
                if(context===target){buffers.set(name,buffer);ensureAmbience();}
            }catch{if(context===target)failed.add(name);}
        })).then(()=>{});
        return recordingsReady;
    };
    const stopDrag=()=>{
        if(!drag||!context)return;
        const voice=drag;drag=undefined;
        voice.gain.gain.setTargetAtTime(0,context.currentTime,.008);
        try{voice.source.stop(context.currentTime+.035);}catch{}
    };
    const stopAll=()=>{
        epoch++;
        stopDrag();
        if(ambience){ambience.stop();ambience=undefined;}
        if(piano&&context){
            pianoOffset+=Math.max(0,context.currentTime-pianoStartedAt);
            const duration=buffers.get('piano')?.duration;if(duration)pianoOffset%=duration;
            piano.stop();piano=undefined;
        }
        for(const source of sources){try{source.stop();}catch{}}
        sources.clear();
    };
    const unlock=()=>{
        if(!AudioConstructor||!allowed())return;
        try{
            if(!context||context.state==='closed'){
                context=new AudioConstructor();master=context.createGain();master.gain.value=WIRE_AUDIO_LEVEL;master.connect(context.destination);
                for(const cue of Object.keys(previous) as WireCue[])delete previous[cue];
            }
            void loadRecordings();
            if(context.state==='suspended')void context.resume().then(()=>{updateGain();ensureAmbience();}).catch(()=>{});
            updateGain();ensureAmbience();
        }catch{/* Audio failure must not interrupt the puzzle. */}
    };
    const track=(source:WireSource)=>{
        sources.add(source);
        source.addEventListener('ended',()=>sources.delete(source),{once:true});
    };
    const play=(cue:WireCue)=>{
        if(!allowed()||!context||context.state!=='running'||!master)return;
        const now=context.currentTime;
        const cooldown=cue==='fault'?.9:cue==='complete'?.6:cue==='insulator'?.18:.12;
        if(now-(previous[cue]??-Infinity)<cooldown)return;
        previous[cue]=now;
        const requested=performance.now(),revision=epoch,target=context;
        const emit=()=>{
            if(!allowed()||context!==target||target.state!=='running'||!master||revision!==epoch||performance.now()-requested>300)return;
            const buffer=buffers.get(WIRE_CUE_RECORDINGS[cue]);if(!buffer)return;
            counts[cue]=(counts[cue]||0)+1;
            // Play the entire supplied multi-note ding once after the dock click.
            const delay=cue==='complete'&&target.currentTime-(previous.dock??-Infinity)<.15?.055:0;
            if(cue==='complete')piano?.duck(target.currentTime+delay,buffer.duration+.1);
            renderWireRecording(target,master,buffer,cue,target.currentTime+delay,track);
        };
        if(buffers.has(WIRE_CUE_RECORDINGS[cue]))emit();else void loadRecordings().then(emit);
    };
    const moveDrag=(distance:number,delta:number)=>{
        if(!allowed()||!context||context.state!=='running'||!master)return;
        const speed=distance/Math.max(.008,delta);
        if(speed>.5&&!drag){
            drag=createWireDragVoice(context,master);
            drag.source.start();counts.drag=(counts.drag||0)+1;
        }
        if(drag){
            const amount=speed>.5?Math.min(.022,.008+speed*.000018):0;
            drag.gain.gain.setTargetAtTime(amount,context.currentTime,.025);
            drag.filter.frequency.setTargetAtTime(350+Math.min(450,speed*.12),context.currentTime,.04);
            lastDrag=context.currentTime;
        }
    };
    const setActive=(value:boolean)=>{
        active=value;
        if(!active)stopAll();
        updateGain();if(active)ensureAmbience();
    };
    const setMuted=(value:boolean)=>{
        muted=value;if(muted)stopAll();
        try{localStorage.setItem(key,muted?'off':'on');}catch{}
        if(!muted)unlock();updateGain();
    };
    document.addEventListener('pointerdown',unlock,{capture:true});
    document.addEventListener('visibilitychange',()=>{
        if(document.hidden){stopAll();updateGain();if(context?.state==='running')void context.suspend().catch(()=>{});}
    });
    window.addEventListener('blur',()=>{focused=false;stopAll();updateGain();});
    window.addEventListener('focus',()=>{focused=true;unlock();});
    window.addEventListener('pagehide',()=>{activeBeforePageHide=active;setActive(false);if(context)void context.close().catch(()=>{});});
    window.addEventListener('pageshow',event=>{if(event.persisted&&activeBeforePageHide)setActive(true);});
    // A paused frame loop must never leave friction playing after movement stops.
    setInterval(()=>{if(context&&drag&&context.currentTime-lastDrag>.12)stopDrag();},100);
    return {
        unlock,play,moveDrag,stopDrag,setActive,setMuted,ready:loadRecordings,
        get muted(){return muted;},
        get supported(){return !!AudioConstructor;},
        inspect:()=>({muted,active,state:context?.state||'uninitialized',dragRunning:!!drag,ambienceRunning:!!ambience,pianoRunning:!!piano,recordings:[...buffers.keys()],failed:[...failed],voices:sources.size,level:WIRE_AUDIO_LEVEL,counts:{...counts}})
    };
};
const wireAudio=createWireAudio();
