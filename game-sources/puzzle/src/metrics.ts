/// <reference path="level.ts" />
type WireMetricOutcome='not_started'|'playing'|'paused'|'solved'|'skipped';
type WireRoundMetric={
    level:number;originalLevel:number;outcome:WireMetricOutcome;observed:boolean;partial:boolean;
    totalNodes:number;activeMs:number;firstDragMs:number|null;attempts:number;resets:number;
    grabs:number;drags:number;distinctPaths:number;repeatedPaths:number;pathKeys:string[];
    faults:number;recoveries:number;recoveryMs:number;faultMs:number;faultResets:number;
    responseEpisodes:number;changedAfterFault:number;unresolvedFaults:number;
    maxPowered:number;powered:number;insulationChanges:number;inputTypes:string[];
    pendingFault:{at:number;responded:boolean;changed:boolean}|null;
};
type WireMetricSession={version:1;id:string;startedAt:number;updatedAt:number;order:number[];rounds:WireRoundMetric[];context:string;captureState:string};
type WireMetricStore=Pick<Storage,'getItem'|'setItem'>;
const createWireMetrics=(options:{storage?:WireMetricStore;now:()=>number;wallNow:()=>number;id:()=>string;qa:boolean;order:number[];context:string})=>{
    const prefix='gamer-profile:circuit-link:metrics:v1:'+(options.qa?'qa:':'');
    const indexKey='gamer-profile:circuit-link:metrics:index:v1'+(options.qa?':qa':'');
    let session:WireMetricSession|undefined,current:WireRoundMetric|undefined;
    let running=false,visible=true,focused=true,menu=false,debug=false,last=options.now(),baseline=true,lastFault=false,lastIns='',lastRoute='';
    let gesture:{distance:number;cells:string[];at:number;startX:number;startY:number;lastX:number;lastY:number}|undefined;
    let available=!!options.storage;
    const charge=()=>{
        const now=options.now(),delta=Math.max(0,now-last);last=now;
        if(current&&running&&visible&&focused&&!menu&&!debug){current.activeMs+=delta;if(current.pendingFault)current.faultMs+=delta;}
    };
    const flush=()=>{
        charge();if(!session)return;
        session.updatedAt=options.wallNow();
        session.captureState=!running?'Round inactive':debug?'Paused for developer stats':!visible?'Paused: hidden tab':!focused?'Paused: other window':menu?'Paused: menu':'Tracking';
        try{options.storage?.setItem(prefix+session.id,JSON.stringify(session));}catch{available=false;}
    };
    const blank=(level:number,originalLevel:number):WireRoundMetric=>({
        level,originalLevel,outcome:'not_started',observed:false,partial:false,totalNodes:0,activeMs:0,firstDragMs:null,
        attempts:0,resets:0,grabs:0,drags:0,distinctPaths:0,repeatedPaths:0,pathKeys:[],faults:0,recoveries:0,
        recoveryMs:0,faultMs:0,faultResets:0,responseEpisodes:0,changedAfterFault:0,unresolvedFaults:0,
        maxPowered:0,powered:0,insulationChanges:0,inputTypes:[],pendingFault:null
    });
    const startSession=(existingId?:string,results:string[]=[],partialLevel=-1)=>{
        charge();current=undefined;running=false;gesture=undefined;session=undefined;
        if(existingId){try{
            const saved=JSON.parse(options.storage?.getItem(prefix+existingId)||'null');
            if(saved?.version===1&&saved.id===existingId&&JSON.stringify(saved.order)===JSON.stringify(options.order)&&
                Array.isArray(saved.rounds)&&saved.rounds.length===options.order.length&&saved.rounds.every((r:WireRoundMetric,i:number)=>
                    r&&r.level===i+1&&r.originalLevel===options.order[i]&&
                    ['not_started','playing','paused','solved','skipped'].includes(r.outcome)&&
                    Array.isArray(r.pathKeys)&&Array.isArray(r.inputTypes)&&
                    ['activeMs','attempts','resets','faults','recoveries','drags','responseEpisodes','maxPowered'].every(k=>
                        typeof (r as any)[k]==='number'&&Number.isFinite((r as any)[k])&&(r as any)[k]>=0)))session=saved;
        }catch{/* A bad developer record must never invalidate the playable save. */}}
        if(!session){
            const id=options.id(),startedAt=options.wallNow();
            session={version:1,id,startedAt,updatedAt:startedAt,order:options.order.slice(),context:options.context,captureState:'Not started',
                rounds:options.order.map((original,i)=>{
                    const round=blank(i+1,original);
                    if(results[i]==='solved'||results[i]==='skipped')round.outcome=results[i] as WireMetricOutcome;
                    round.partial=i===partialLevel;return round;
                })};
            try{
                const value=JSON.parse(options.storage?.getItem(indexKey)||'[]');
                const list=Array.isArray(value)?value.filter(x=>typeof x==='string'):[];
                options.storage?.setItem(indexKey,JSON.stringify([id,...list.filter(x=>x!==id)].slice(0,40)));
            }catch{available=false;}
        }
        flush();return session.id;
    };
    const beginRound=(index:number,totalNodes:number)=>{
        charge();if(!session)return;
        current=session.rounds[index];current.observed=true;current.totalNodes=totalNodes;current.outcome='playing';
        if(!current.attempts)current.attempts=1;
        running=true;menu=false;baseline=true;lastFault=false;lastIns='';lastRoute='';gesture=undefined;last=options.now();flush();
    };
    const respond=()=>{
        if(current?.pendingFault&&!current.pendingFault.responded){current.pendingFault.responded=true;current.responseEpisodes++;}
    };
    const endDrag=()=>{
        charge();if(!current||!gesture)return;
        const g=gesture;gesture=undefined;
        if(g.distance<35)return;
        current.drags++;
        if(current.firstDragMs===null)current.firstDragMs=g.at;
        const key=g.cells.join('|')+'@'+lastRoute;
        if(current.pathKeys.includes(key))current.repeatedPaths++;
        else{current.distinctPaths++;if(current.pathKeys.length<128)current.pathKeys.push(key);}
        flush();
    };
    const beginDrag=(x:number,y:number)=>{
        charge();if(!current||!running||!visible||!focused||menu||debug)return;
        current.grabs++;gesture={distance:0,cells:[Math.floor(x/96)+','+Math.floor(y/96)],at:current.activeMs,startX:x,startY:y,lastX:x,lastY:y};
    };
    const moveDrag=(x:number,y:number)=>{
        charge();if(!current||!gesture||!running||!visible||!focused||menu||debug)return;
        const g=gesture;g.distance+=Math.hypot(x-g.lastX,y-g.lastY);g.lastX=x;g.lastY=y;
        const cell=Math.floor(x/96)+','+Math.floor(y/96);
        if(cell!==g.cells[g.cells.length-1]&&g.cells.length<96)g.cells.push(cell);
        if(g.distance>=35&&current.pendingFault&&Math.hypot(x-g.startX,y-g.startY)>=35)respond();
    };
    const observe=(fault:boolean,powered:number,insulators:string,route:string)=>{
        charge();if(!current||!running||!visible||!focused||menu||debug)return;
        current.powered=powered;current.maxPowered=Math.max(current.maxPowered,powered);
        if(baseline){baseline=false;lastFault=fault;lastIns=insulators;lastRoute=route;return;}
        if(insulators!==lastIns)current.insulationChanges++;
        const newFault=fault&&!lastFault&&!current.pendingFault;
        if(newFault){
            current.faults++;current.pendingFault={at:current.activeMs,responded:false,changed:false};
            if(gesture){gesture.startX=gesture.lastX;gesture.startY=gesture.lastY;}
        }
        if(!newFault&&current.pendingFault&&route!==lastRoute&&!current.pendingFault.changed){
            current.pendingFault.changed=true;current.changedAfterFault++;respond();
        }
        if(!fault&&lastFault&&current.pendingFault){
            current.recoveries++;current.recoveryMs+=current.activeMs-current.pendingFault.at;
            respond();current.pendingFault=null;
        }
        lastFault=fault;lastIns=insulators;lastRoute=route;
    };
    const reset=()=>{
        endDrag();charge();if(!current)return;
        current.resets++;current.attempts++;
        if(current.pendingFault){respond();current.faultResets++;current.unresolvedFaults++;current.pendingFault=null;}
        baseline=true;lastFault=false;flush();
    };
    const finish=(outcome:'solved'|'skipped'|'paused')=>{
        endDrag();charge();if(!current||!running)return;
        if(outcome!=='paused'&&current.pendingFault){current.unresolvedFaults++;current.pendingFault=null;}
        current.outcome=outcome;running=false;flush();
    };
    const setPresence=(kind:'visible'|'focused'|'menu'|'debug',value:boolean)=>{
        if((kind==='visible'?visible:kind==='focused'?focused:kind==='menu'?menu:debug)===value)return;
        charge();if(kind==='menu'||kind==='debug'?value:!value)endDrag();
        if(kind==='visible')visible=value;else if(kind==='focused')focused=value;else if(kind==='menu')menu=value;else debug=value;
        last=options.now();flush();
    };
    return {startSession,beginRound,beginDrag,moveDrag,endDrag,observe,reset,finish,flush,setPresence,
        input:(type:string)=>{if(current&&running&&!current.inputTypes.includes(type))current.inputTypes.push(type);},
        inspect:()=>{charge();return session?JSON.parse(JSON.stringify(session)) as WireMetricSession:undefined;},
        get id(){return session?.id;},get storageAvailable(){return available;}
    };
};
