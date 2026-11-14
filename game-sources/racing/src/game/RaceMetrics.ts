import type {IKart,RaceSettings,ItemType} from '../core/types';
import {events} from '../core/events';
import {BASE_TOP_SPEED,CHECKPOINT_COUNT} from '../core/constants';
import {racingScore,RACING_SCORE_VERSION,ROSTER_SEED,type RaceSession} from './RaceAssessment';

/** Legacy result shape retained for the native results screen and prior integrations. */
export interface RaceResult {
  schemaVersion:1;genre:'racing';gameId:'turbo-kart-rush';trialVersion:string;
  resultId:string;completedAt:string;status:'completed';durationSeconds:number;
  difficulty:RaceSettings['difficulty'];kartClass:string;characterId:string;trackId:string;
  metrics:{finishPosition:number;racerCount:number;laps:number;lapTimesSeconds:number[];itemBoxesCollected:number;itemUses:number;
    itemsAwardedByType:Partial<Record<ItemType,number>>;itemUsesByType:Partial<Record<ItemType,number>>;
    drifts:number;driftBoosts:number;boostPads:number;hitsDealt:number;hitsTaken:number;respawns:number;offroadSeconds:number;wrongWaySeconds:number};
}
type Options={trackLength?:number;checkpointCount?:number;roster?:string[];karts?:readonly IKart[];automated?:boolean;
  now?:()=>number;wallNow?:()=>number;id?:()=>string;storage?:Pick<Storage,'getItem'|'setItem'>|null;search?:string};

export class RaceMetrics {
  result:RaceResult|null=null;
  readonly session:RaceSession;
  readonly key:string;
  private sessions:RaceSession[]=[];
  private unsubs:(()=>void)[]=[];
  private readonly storage:Options['storage'];
  private readonly now:()=>number;
  private readonly wallNow:()=>number;
  private readonly checkpointCount:number;
  private readonly neighbors:readonly IKart[];
  private playing=false;
  private visible=true;
  private focused=true;
  private lastClock=0;
  private lastSave=0;
  private lastLapAt=0;
  private lastCheckpointAt=0;
  private lastSampleAt=-1;
  private lastPosition:{x:number;z:number}|null=null;
  private checkpointKeys=new Set<string>();
  private collisionAt=new Map<string,number>();
  private lastExternalIncident=-Infinity;
  private offroadEpisode=false;
  private recovery:RaceSession['recoveries'][number]|null=null;

  constructor(private settings:RaceSettings,private player:IKart,private racerCount:number,private raceTime:()=>number,options:Options={}){
    this.now=options.now||(()=>performance.now());this.wallNow=options.wallNow||(()=>Date.now());
    this.checkpointCount=options.checkpointCount||CHECKPOINT_COUNT;this.neighbors=options.karts||[];
    const params=new URLSearchParams(options.search??(typeof location==='undefined'?'':location.search));
    this.key='racing:metrics:v1'+(params.get('qa')==='1'?':qa':'');
    let storage=options.storage;if(storage===undefined){try{storage=localStorage;}catch{storage=null;}}this.storage=storage;
    try{const old=JSON.parse(storage?.getItem(this.key)||'null');if(Array.isArray(old?.sessions))this.sessions=old.sessions.filter((s:RaceSession)=>s&&typeof s.id==='string'&&Array.isArray(s.checkpoints)).slice(-100);}catch{}
    const runId=params.get('suiteRun'),prior=[...this.sessions].reverse().find(s=>s.runId===runId);
    const counts={itemBoxesCollected:0,itemUses:0,drifts:0,driftBoosts:0,boostPads:0,hitsDealt:0,hitsTaken:0,defenses:0,respawns:0,offroadSeconds:0,wrongWaySeconds:0,wallCollisions:0,contactCollisions:0,soloWallImpulse:0,associatedWallImpulse:0,wallImpulse:0,contactImpulse:0,offroadIncidents:0,positionsGained:0,positionsLost:0,stationarySeconds:0,distanceWorldUnits:0};
    this.session={version:RACING_SCORE_VERSION,id:(options.id||(()=>crypto.randomUUID()))(),runId,attemptId:params.get('suiteAttempt'),replayId:params.get('replay'),previousId:prior?.id||null,
      startedAt:this.wallNow(),endedAt:null,status:'grid',difficulty:settings.difficulty,characterId:settings.characterId,kartClass:player.state.character.weightClass,
      trackId:settings.trackId,laps:settings.laps,racerCount,trackLength:options.trackLength||0,baseSpeed:BASE_TOP_SPEED*(.93+.14*player.state.character.stats.speed),
      configuration:`${settings.trackId}|laps=${settings.laps}|kart=${settings.characterId}|racers=${racerCount}|roster-v1|physics-v1|items-v1|reference-v1`,
      roster:[...(options.roster||[])],rosterSeed:ROSTER_SEED,automated:options.automated===true,hasStarted:false,activeMs:0,raceSeconds:0,place:player.state.place,progress:0,rawProgress:0,
      finishTime:null,itemRemaining:'none',counters:counts,awarded:{},used:{},lapTimes:[],checkpoints:[],recoveries:[],samples:[],events:[],truncated:false,storageAvailable:!!storage};
    this.sessions.push(this.session);this.sessions=this.sessions.slice(-100);this.lastClock=this.now();
    if(typeof document!=='undefined'){this.visible=!document.hidden;this.focused=document.hasFocus();}
    const active=()=>this.session.hasStarted&&this.session.endedAt===null;
    const own=(id:number)=>id===player.state.id&&active();
    const add=(key:string,value=1)=>{this.session.counters[key]=(this.session.counters[key]||0)+value;};
    this.unsubs.push(
      events.on('race:start',()=>{if(this.session.hasStarted)return;this.session.hasStarted=true;this.session.status='racing';this.playing=true;this.lastClock=this.now();this.log('race-started');this.persist();}),
      events.on('game:stateChange',e=>{this.clock();this.playing=e.to==='racing'&&active();if(active())this.log('state-change',{from:e.from,to:e.to});this.persist();}),
      events.on('item:pickup',e=>{if(own(e.kartId)){add('itemBoxesCollected');this.log('item-picked-up');}}),
      events.on('item:rouletteEnd',e=>{if(own(e.kartId)){this.session.awarded[e.item]=(this.session.awarded[e.item]||0)+1;this.log('item-awarded',{item:e.item});}}),
      events.on('item:use',e=>{if(own(e.kartId)){add('itemUses');this.session.used[e.item]=(this.session.used[e.item]||0)+1;this.log('item-used',{item:e.item});}}),
      events.on('kart:driftStart',e=>{if(own(e.kartId))add('drifts');}),
      events.on('kart:driftEnd',e=>{if(own(e.kartId)&&e.boostStage>0){add('driftBoosts');this.log('drift-boost',{stage:e.boostStage});}}),
      events.on('kart:boost',e=>{if(own(e.kartId)&&e.source==='pad')add('boostPads');}),
      events.on('kart:respawn',e=>{if(own(e.kartId)){add('respawns');this.lastPosition=null;this.incident('respawn');}}),
      events.on('kart:collision',e=>{if(!own(e.kartId))return;const key=e.otherId===null?'wall':'contact:'+e.otherId;
        const time=raceTime(),last=this.collisionAt.get(key)??-Infinity;if(time-last<.3-1e-8)return;this.collisionAt.set(key,time);
        const impulse=Math.max(0,e.impulse);if(e.otherId===null){add('wallCollisions');add('wallImpulse',impulse);add(time-this.lastExternalIncident<1.5?'associatedWallImpulse':'soloWallImpulse',impulse);}else{add('contactCollisions');add('contactImpulse',impulse);this.lastExternalIncident=time;}
        this.log('collision',{otherKartId:e.otherId,impulse,associatedWithRecentExternalIncident:e.otherId===null&&time-this.lastExternalIncident<1.5});this.incident(e.otherId===null?'wall':'kart-contact');}),
      events.on('item:hit',e=>{if(own(e.kartId)){add('hitsTaken');this.lastExternalIncident=raceTime();this.log('item-hit-received',{item:e.item,sourceKartId:e.sourceKartId});this.incident('item-hit');}if(own(e.sourceKartId)&&e.kartId!==player.state.id){add('hitsDealt');this.log('item-hit-dealt',{item:e.item,targetKartId:e.kartId});}}),
      events.on('item:defended',e=>{if(own(e.kartId)){add('defenses');this.log('item-defended',{item:e.item,sourceKartId:e.sourceKartId,reason:e.reason});}}),
      events.on('race:positionChange',e=>{if(own(e.kartId)){add(e.to<e.from?'positionsGained':'positionsLost',Math.abs(e.to-e.from));this.log('position-change',{from:e.from,to:e.to});}}),
      events.on('race:checkpoint',e=>{if(!own(e.kartId))return;const key=e.lap+':'+e.checkpointIndex;if(this.checkpointKeys.has(key))return;this.checkpointKeys.add(key);
        const lapProgress=e.checkpointIndex===0?e.lap:e.lap-1+e.checkpointIndex/this.checkpointCount;
        this.session.progress=Math.max(this.session.progress,Math.max(0,Math.min(1,lapProgress/this.settings.laps)));
        const record={lap:e.lap,index:e.checkpointIndex,raceTime:e.time,segmentSeconds:Math.max(0,e.time-this.lastCheckpointAt),place:player.state.place};this.lastCheckpointAt=e.time;this.session.checkpoints.push(record);this.log('checkpoint',record);this.persist();}),
      events.on('race:lap',e=>{if(own(e.kartId)&&e.lap>1){const time=raceTime();this.session.lapTimes.push(Math.max(0,time-this.lastLapAt));this.lastLapAt=time;}}),
      events.on('race:finish',e=>{if(own(e.kartId))this.finish(e.place,e.time);}),
    );
    if(typeof window!=='undefined'){
      const focus=()=>this.presence('focused',true),blur=()=>this.presence('focused',false),visibility=()=>this.presence('visible',!document.hidden),hide=()=>this.finishPartial('interrupted');
      window.addEventListener('focus',focus);window.addEventListener('blur',blur);window.addEventListener('pagehide',hide);document.addEventListener('visibilitychange',visibility);
      this.unsubs.push(()=>{window.removeEventListener('focus',focus);window.removeEventListener('blur',blur);window.removeEventListener('pagehide',hide);document.removeEventListener('visibilitychange',visibility);});
    }
    this.log('campaign-created',{previousId:this.session.previousId});this.persist();
  }
  private clock():void{const now=this.now(),dt=Math.max(0,now-this.lastClock);this.lastClock=now;if(this.playing&&this.visible&&this.focused&&this.session.endedAt===null)this.session.activeMs+=dt;}
  presence(kind:'visible'|'focused',value:boolean):void{this.clock();if(kind==='visible')this.visible=value;else this.focused=value;this.persist();}
  private log(type:string,data:Record<string,unknown>={}):void{if(this.session.events.length<600)this.session.events.push({type,raceTime:this.raceTime(),activeMs:this.session.activeMs,...data});else this.session.truncated=true;}
  private incident(cause:string):void{if(!this.recovery){this.recovery={startedAt:this.raceTime(),endedAt:null,causes:[cause]};this.session.recoveries.push(this.recovery);}else if(!this.recovery.causes.includes(cause))this.recovery.causes.push(cause);}
  update(dt:number):void{
    this.clock();const s=this.session;if(!s.hasStarted||s.endedAt!==null||!this.playing||!this.visible||!this.focused)return;
    const p=this.player.state;s.raceSeconds=this.raceTime();s.place=p.place;s.rawProgress=p.raceProgress;s.itemRemaining=p.item;
    if(p.surface==='offroad'){s.counters.offroadSeconds+=dt;if(!this.offroadEpisode){s.counters.offroadIncidents++;this.offroadEpisode=true;this.incident('offroad');}}else this.offroadEpisode=false;
    if(p.wrongWay)s.counters.wrongWaySeconds+=dt;
    if(Math.abs(p.speed)<.5)s.counters.stationarySeconds+=dt;
    if(this.lastPosition)s.counters.distanceWorldUnits+=Math.hypot(p.position.x-this.lastPosition.x,p.position.z-this.lastPosition.z);
    this.lastPosition={x:p.position.x,z:p.position.z};
    if(this.recovery&&Math.abs(p.speed)>=.6*s.baseSpeed&&!p.wrongWay&&(p.surface==='road'||p.surface==='boost')&&!p.isSpinning){this.recovery.endedAt=this.raceTime();this.log('recovered',{seconds:this.recovery.endedAt-this.recovery.startedAt,causes:this.recovery.causes});this.recovery=null;}
    if(s.raceSeconds-this.lastSampleAt>=1){let ahead:number|null=null,behind:number|null=null;for(const kart of this.neighbors){if(kart===this.player)continue;const gap=(kart.state.raceProgress-p.raceProgress)*s.trackLength;if(gap>0&&(ahead===null||gap<ahead))ahead=gap;if(gap<0&&(behind===null||-gap<behind))behind=-gap;}
      if(s.samples.length<600)s.samples.push({raceTime:s.raceSeconds,progress:s.progress,place:p.place,speed:p.speed,gapAhead:ahead,gapBehind:behind});else s.truncated=true;this.lastSampleAt=s.raceSeconds;}
    if(this.now()-this.lastSave>2000)this.persist();
  }
  private score(){
    const s=this.session;return racingScore({finished:s.status==='completed',place:s.place,racerCount:s.racerCount,progress:s.progress,time:s.finishTime??s.raceSeconds,
      courseDistance:s.trackLength*s.laps,baseSpeed:s.baseSpeed,offroadSeconds:s.counters.offroadSeconds,wrongWaySeconds:s.counters.wrongWaySeconds,soloWallImpulse:s.counters.soloWallImpulse,respawns:s.counters.respawns});
  }
  performance(){
    this.clock();const s=this.session,score=this.score();
    return {version:RACING_SCORE_VERSION,difficulty:s.difficulty,configuration:s.configuration,score:score.total,
      components:{achievement:score.achievement,time:score.time,control:score.control},activeMs:s.activeMs,metricsId:s.id,retriesAfterDefeat:0,
      eligible:s.hasStarted&&!s.automated&&s.trackLength>0&&s.status!=='interrupted',measurementStatus:s.automated?'automated':s.trackLength<=0?'missing-track-context':s.status==='interrupted'?'interrupted':'measured',
      racing:{finished:s.status==='completed',place:s.place,racerCount:s.racerCount,laps:s.laps,progress:s.progress,raceSeconds:s.raceSeconds,finishTime:s.finishTime,
        kartClass:s.kartClass,characterId:s.characterId,trackId:s.trackId,fastReferenceSeconds:score.fastReferenceSeconds,slowReferenceSeconds:score.slowReferenceSeconds,...s.counters}};
  }
  finishPartial(status:'partial'|'interrupted'='partial'){
    this.clock();const s=this.session;if(s.endedAt!==null)return this.performance();s.raceSeconds=this.raceTime();s.place=this.player.state.place;s.rawProgress=this.player.state.raceProgress;s.itemRemaining=this.player.state.item;
    s.status=status;s.endedAt=this.wallNow();this.playing=false;this.log('campaign-ended',{status,lap:this.player.state.lap,place:s.place,progress:s.progress,lastIncident:this.session.events.filter(e=>['collision','item-hit-received'].includes(e.type)).slice(-1)});this.persist();return this.performance();
  }
  private finish(place:number,time:number):void{
    if(this.session.endedAt!==null)return;this.clock();const s=this.session;s.status='completed';s.place=place;s.progress=1;s.finishTime=time;s.raceSeconds=time;s.endedAt=this.wallNow();s.itemRemaining=this.player.state.item;this.playing=false;
    if(s.lapTimes.length<this.settings.laps)s.lapTimes.push(Math.max(0,time-this.lastLapAt));
    const n=s.counters,round=(x:number)=>Math.round(x*1000)/1000;
    this.result={schemaVersion:1,genre:'racing',gameId:'turbo-kart-rush',trialVersion:RACING_SCORE_VERSION,resultId:s.id,completedAt:new Date(s.endedAt).toISOString(),status:'completed',durationSeconds:round(time),difficulty:this.settings.difficulty,kartClass:s.kartClass,characterId:s.characterId,trackId:s.trackId,
      metrics:{finishPosition:place,racerCount:this.racerCount,laps:this.settings.laps,lapTimesSeconds:s.lapTimes.map(round),itemBoxesCollected:n.itemBoxesCollected,itemUses:n.itemUses,itemsAwardedByType:{...s.awarded},itemUsesByType:{...s.used},drifts:n.drifts,driftBoosts:n.driftBoosts,boostPads:n.boostPads,hitsDealt:n.hitsDealt,hitsTaken:n.hitsTaken,respawns:n.respawns,offroadSeconds:round(n.offroadSeconds),wrongWaySeconds:round(n.wrongWaySeconds)}};
    Object.freeze(this.result.metrics.lapTimesSeconds);Object.freeze(this.result.metrics.itemsAwardedByType);Object.freeze(this.result.metrics.itemUsesByType);Object.freeze(this.result.metrics);Object.freeze(this.result);
    this.log('campaign-ended',{status:'completed',place,time});this.persist();
    const qa=this.key.endsWith(':qa');try{this.storage?.setItem('gamer-profile:results:racing'+(qa?':qa':''),JSON.stringify(this.result));}catch{s.storageAvailable=false;}
    if(typeof document!=='undefined')document.dispatchEvent(new CustomEvent('gamer-profile:result',{detail:this.result}));
    if(typeof window!=='undefined'&&window.parent!==window)window.parent.postMessage({type:'gamer-profile:trial-result',result:this.result},location.origin);
  }
  persist():void{this.lastSave=this.now();this.session.assessment=this.score();try{this.storage?.setItem(this.key,JSON.stringify({version:1,sessions:this.sessions}));}catch{this.session.storageAvailable=false;}}
  dispose():void{if(this.session.endedAt===null)this.finishPartial('interrupted');this.unsubs.forEach(off=>off());this.unsubs=[];}
}

