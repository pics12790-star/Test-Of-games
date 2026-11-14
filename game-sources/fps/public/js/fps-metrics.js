export const FPS_VERSION='fps-pool-v1';
// Provisional engineering references per projectile, not empirical skill percentiles.
export const AIM_REFERENCE=Object.freeze({ak:.3,m4:.3,scar:.3,mp5:.25,shotgun:.2,awp:.5,pistol:.35});
const clamp=x=>Math.max(0,Math.min(1,x));
export function fpsScore(s){
 const coverage=clamp(s.counters.contributionDamage/1200);
 const rounds=s.rounds.filter(r=>r.ended).reduce((n,r)=>n+(r.outcome==='win'?100:r.outcome==='draw'?50:0),0);
 const achievement=Math.min(500,rounds+(s.status==='completed'?(s.outcome==='win'?200:s.outcome==='draw'?100:0):0));
 const rows=Object.entries(s.weapons).filter(([w,r])=>AIM_REFERENCE[w]&&r.projectiles>0);
 const projectiles=rows.reduce((n,[,r])=>n+r.projectiles,0);
 const aim=projectiles?rows.reduce((n,[w,r])=>n+r.projectiles*clamp(r.hits/r.projectiles/AIM_REFERENCE[w]),0)/projectiles:0;
 const contribution=300*coverage,accuracy=150*coverage*aim;
 const survival=50*coverage*(s.counters.contributionDamage/(s.counters.contributionDamage+s.counters.damageReceived||1));
 return {achievement,contribution,accuracy,survival,total:achievement+contribution+accuracy+survival};
}
export class FPSMetrics{
 constructor(game,{storage,now=()=>performance.now(),wallNow=()=>Date.now(),search=location.search,id=()=>crypto.randomUUID()}={}){
  this.game=game;this.now=now;this.wallNow=wallNow;this.last=now();this.lastSave=0;this.open=new Map();this.lives=new Map();this.serial=new Map();this.ids=new Map();this.unsubs=[];
  const p=new URLSearchParams(search);this.key='fps:metrics:v1'+(p.get('qa')==='1'?':qa':'');try{this.storage=storage===undefined?localStorage:storage;}catch{this.storage=null;}
  this.history=[];try{this.history=JSON.parse(this.storage?.getItem(this.key)||'null')?.sessions?.filter(s=>s?.version===FPS_VERSION).slice(-99)||[];}catch{}
  [game.player,...game.bots].forEach((e,i)=>this.ids.set(e,i));const previous=[...this.history].reverse().find(s=>s.runId===p.get('suiteRun'));
  this.session={version:FPS_VERSION,id:id(),runId:p.get('suiteRun'),attemptId:p.get('suiteAttempt'),replayId:p.get('replay'),previousId:previous?.id||null,startedAt:wallNow(),endedAt:null,status:'playing',outcome:null,hasStarted:false,activeMs:0,aliveMs:0,simulationSeconds:0,
   configuration:'pool|4v4|3x60|normal-hard-expert|hard-allies|ak-pistol-knife|fixed-bot-loadout-v1|combat-v1|aim-v1',difficulty:'normal-hard-expert',automated:p.get('auto')==='1',input:game.mobile?'touch':'keyboard-mouse',
   roster:game.bots.map(b=>({id:this.ids.get(b),team:b.team,weapon:b.weapon,difficulty:b.difficulty})),weapons:{},rounds:[],encounters:[],events:[],truncated:false,storageAvailable:!!this.storage,
   counters:{shots:0,projectiles:0,hits:0,headHits:0,kills:0,headshotKills:0,deaths:0,assists:0,effectiveDamage:0,contributionDamage:0,damageReceived:0,friendlyDamage:0,reloads:0,weaponChanges:0,movingMs:0,stationaryMs:0,distance:0}};
  this.session.tuningChanged=[...p.keys()].some(k=>!['qa','auto','collection','suiteRun','suiteAttempt','replay','q','v'].includes(k));
  this.session.references={version:'engineering-aim-v1',provisional:true,aimByWeapon:{...AIM_REFERENCE},contributionDamage:1200,enemyLifeCredit:100};
  this.history.push(this.session);this.visible=typeof document==='undefined'||!document.hidden;this.focused=typeof document==='undefined'||document.hasFocus();this.lastPos=null;this.lastWeapon=game.player.weapon;
  if(typeof window!=='undefined'){const focus=()=>this.presence('focused',true),blur=()=>this.presence('focused',false),vis=()=>this.presence('visible',!document.hidden),hide=()=>this.finish('interrupted');window.addEventListener('focus',focus);window.addEventListener('blur',blur);window.addEventListener('pagehide',hide);document.addEventListener('visibilitychange',vis);this.unsubs.push(()=>{window.removeEventListener('focus',focus);window.removeEventListener('blur',blur);window.removeEventListener('pagehide',hide);document.removeEventListener('visibilitychange',vis);});}
  this.persist();
 }
 active(){return this.session.endedAt===null&&this.game.state==='live'&&!this.game.paused&&this.visible&&this.focused;}
 clock(){const n=this.now(),dt=Math.max(0,n-this.last);this.last=n;if(this.active()&&dt>0){this.session.hasStarted=true;this.session.activeMs+=dt;if(this.game.player.alive)this.session.aliveMs+=dt;}}
 presence(k,v){this.clock();this[k]=v;this.persist();}
 log(type,data={}){const s=this.session;if(s.events.length<800)s.events.push({type,time:this.game.time,activeMs:s.activeMs,round:this.game.roundNum,...data});else s.truncated=true;}
 weapon(w){return this.session.weapons[w]??={shots:0,projectiles:0,hits:0,headHits:0,effectiveDamage:0,reloads:0};}
 shot(w,pellets=1){if(!this.active())return;this.session.hasStarted=true;const r=this.weapon(w),c=this.session.counters;r.shots++;r.projectiles+=pellets;c.shots++;c.projectiles+=pellets;this.log('shot',{weapon:w,pellets});}
 hit(w,head){if(!this.active()||!AIM_REFERENCE[w])return;const r=this.weapon(w);if(r.hits>=r.projectiles)return;r.hits++;this.session.counters.hits++;if(head){r.headHits++;this.session.counters.headHits++;}}
 reload(w,remaining){if(!this.active())return;this.weapon(w).reloads++;this.session.counters.reloads++;this.log('reload',{weapon:w,remaining});}
 encounter(other,direction){const id=this.ids.get(other);let e=this.open.get(id);if(e&&this.game.time-e.lastAt>8){this.close(id,'quiet');e=null;}if(!e){e={id:this.session.encounters.length+1,opponent:id,round:this.game.roundNum,life:this.serial.get(other)||0,startedAt:this.game.time,lastAt:this.game.time,firstExchange:direction,endedAt:null,outcome:null,dealt:0,received:0};if(this.session.encounters.length<800)this.session.encounters.push(e);else this.session.truncated=true;this.open.set(id,e);}e.lastAt=this.game.time;return e;}
 close(id,outcome){const e=this.open.get(id);if(e){e.endedAt=this.game.time;e.outcome=outcome;this.open.delete(id);}}
 damage(target,amount,attacker,weapon,head){if(!this.active()||!target.alive||amount<=0)return;const p=this.game.player,c=this.session.counters,d=Math.min(Math.max(0,target.hp),amount),enemy=attacker&&attacker.team!==target.team;
  if(!enemy){if(attacker===p)c.friendlyDamage+=d;return;}
  if(target.team!==p.team){let life=this.lives.get(target);if(!life){life={total:0,player:0};this.lives.set(target,life);}const credit=Math.min(d,Math.max(0,100-life.total));life.total+=credit;if(attacker===p){life.player+=credit;c.contributionDamage+=credit;c.effectiveDamage+=d;this.weapon(weapon).effectiveDamage+=d;this.encounter(target,'dealt').dealt+=d;}}
  if(target===p){c.damageReceived+=d;this.encounter(attacker,'received').received+=d;}
  if(attacker===p||target===p){this.session.hasStarted=true;this.log('damage',{target:this.ids.get(target),attacker:this.ids.get(attacker),weapon,head,effective:d});}
 }
 kill(target,attacker,head=false){if(!this.active())return;const p=this.game.player,c=this.session.counters,enemy=attacker&&attacker.team!==target.team;
  if(target===p){c.deaths++;for(const id of [...this.open.keys()])this.close(id,'player-death');this.log('death',{attacker:this.ids.get(attacker)});}
  else if(target.team!==p.team){if(attacker===p&&enemy){c.kills++;if(head)c.headshotKills++;}else if(attacker?.team===p.team&&(this.lives.get(target)?.player||0)>0)c.assists++;this.close(this.ids.get(target),attacker===p?'kill':'opponent-death');}
  this.lives.delete(target);this.serial.set(target,(this.serial.get(target)||0)+1);
 }
 roundStart(number){if(this.session.endedAt!==null)return;this.lives.clear();this.lastPos=null;this.session.rounds.push({number,startedAt:this.game.time,activeAtStart:this.session.activeMs,baseline:{...this.session.counters},ended:false,outcome:null,enemies:this.game.bots.filter(b=>b.team!==this.game.playerTeam).map(b=>({id:this.ids.get(b),difficulty:b.difficulty,weapon:b.weapon}))});this.log('round-start');this.persist();}
 roundEnd(number,winner,scores){this.clock();const r=this.session.rounds.find(r=>r.number===number);if(!r||r.ended)return;r.ended=true;r.endedAt=this.game.time;r.activeMs=this.session.activeMs-r.activeAtStart;r.counters=Object.fromEntries(Object.entries(this.session.counters).map(([k,v])=>[k,v-(r.baseline[k]||0)]));r.scores={...scores};r.outcome=winner===null?'draw':winner===this.game.playerTeam?'win':'loss';for(const id of [...this.open.keys()])this.close(id,'round-end');this.log('round-end',{outcome:r.outcome,scores:r.scores});this.persist();}
 tick(dt){this.clock();if(!this.active())return;const p=this.game.player,s=this.session;s.simulationSeconds+=dt;if(this.lastWeapon!==p.weapon){s.counters.weaponChanges++;this.log('weapon-change',{from:this.lastWeapon,to:p.weapon});this.lastWeapon=p.weapon;}if(p.alive){if(this.lastPos){const d=Math.hypot(p.pos.x-this.lastPos.x,p.pos.z-this.lastPos.z);s.counters.distance+=d;s.counters[d>.002?'movingMs':'stationaryMs']+=dt*1000;}this.lastPos={x:p.pos.x,z:p.pos.z};}else this.lastPos=null;for(const [id,e]of this.open)if(this.game.time-e.lastAt>8)this.close(id,'quiet');if(this.now()-this.lastSave>2000)this.persist();}
 performance(){this.clock();const s=this.session,c=fpsScore(s);return {version:FPS_VERSION,difficulty:s.difficulty,configuration:s.configuration+'|input='+s.input,eligible:s.hasStarted&&!s.automated&&!s.tuningChanged&&s.status!=='interrupted',measurementStatus:s.automated?'automated':s.tuningChanged?'modified-query':s.status==='interrupted'?'interrupted':s.hasStarted?'measured':'not-started',score:c.total,components:{achievement:c.achievement,contribution:c.contribution,accuracy:c.accuracy,survival:c.survival},activeMs:s.activeMs,metricsId:s.id,fps:{...s.counters,finished:s.status==='completed',roundsCompleted:s.rounds.filter(r=>r.ended).length,aliveMs:s.aliveMs}};}
 finish(status='partial',outcome=null){this.clock();const s=this.session;if(s.endedAt!==null)return this.performance();s.status=status;s.outcome=outcome;s.endedAt=this.wallNow();s.exit={round:this.game.roundNum,timeLeft:this.game.timeLeft,alive:this.game.player.alive,hp:this.game.player.hp,weapon:this.game.player.weapon,roundKills:{...this.game.roundKills},recentIncident:s.events.findLast(e=>['damage','death'].includes(e.type))||null};for(const id of [...this.open.keys()])this.close(id,status);this.log('campaign-ended',{status,outcome});this.persist();return this.performance();}
 persist(){this.lastSave=this.now();this.session.assessment=fpsScore(this.session);try{this.storage?.setItem(this.key,JSON.stringify({version:1,sessions:this.history}));}catch{this.session.storageAvailable=false;}}
 dispose(){if(this.session.endedAt===null)this.finish('interrupted');this.unsubs.forEach(f=>f());this.unsubs=[];}
}



