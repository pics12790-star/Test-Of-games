import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source = name => readFileSync(new URL('../game-sources/tower/src/game/' + name, import.meta.url), 'utf8')
  .replace(/^import .*;\r?\n/gm, '').replace(/^export /gm, '');
const code = ['Entity.js','enemies/Enemy.js','enemies/E001_Swarm.js','enemies/E002_Basic.js','enemies/E003_Fast.js',
  'enemies/E004_Splitter.js','enemies/E005_Rage.js','enemies/E006_Tank.js','enemies/E042_GiantSolidCircle.js','enemies/SiegeBoss.js','Tower.js','Projectile.js','ChainLightning.js','Levels.js','Game.js'].map(source).join('\n') +
  '\n;({Tower,Projectile,ChainLightning,SiegeBoss,BOSS_BALANCE,REINFORCEMENT_STAGES,E001_Swarm,E004_Splitter,Game,getLevelConfig,DIFFICULTY_LEVELS})';
function fixture() {
  const scope={reducedMotion:()=>true,drawEnemyArt:()=>true,enemyHealthBarY:()=>0,drawFrost:()=>{},resolveEnemyArtRole:e=>e.isBoss?'warden':'skitter',
    EnemyList:Array.from({length:57},()=>class {}),performance:{now:()=>0},window:{dispatchEvent(){}},
    clearTimeout,setTimeout,CustomEvent:class {constructor(type,options){this.type=type;this.detail=options.detail}}};
  const api=runInNewContext(code,scope);
  const g=Object.assign(Object.create(api.Game.prototype),{
    state:'PLAYING',width:1600,height:900,spawnAngle:0,level:6,difficulty:'MEDIUM',roundSpeedMult:1,time:0,
    tower:{x:800,y:450,radius:36,damage:24,range:170,cooldown:250,projectileSpeed:400},
    currency:123,score:10,lives:3,enemies:[],projectiles:[],deathEffects:[],levelEvents:[{time:1},{time:2}],totalWaves:4,
    upgrades:[{id:'damage',level:4,cost:26,intensity:2}],canvas:{style:{}},finalBoss:api.SiegeBoss,
    uiManager:{updateHUD(){},renderState(){}},audioManager:{playSound(){},playExplosion(){}},spawnSplashEffect(){},spawnImpact(){},spawnDeath(){},spawnFlash(){},spawnShockwave(){}
  });
  return {...api,g};
}
function atMoat(api){const {g,SiegeBoss}=api;const boss=new SiegeBoss({x:g.tower.x+g.tower.range+18,y:g.tower.y,targetX:g.tower.x,targetY:g.tower.y});g.enemies=[boss];boss.update(1/60,g);return boss}

test('only round four receives the 5.5 percent speed reduction',()=>{
  const {getLevelConfig}=fixture();
  for(let round=1;round<=6;round++)assert.equal(getLevelConfig(round).enemySpeedMult,round===4?.945:1);
});
test('round-four slowdown covers splitters and the two soldiers they release',()=>{
  const {g,E004_Splitter}=fixture();g.level=4;g.roundSpeedMult=.945;g.spawnEnemy(E004_Splitter);
  const parent=g.enemies[0];assert.ok(Math.abs(parent.speed/(40*Math.pow(1.02,3))-.945)<1e-10);
  parent.die(g);assert.deepEqual(g.enemies.slice(-2).map(e=>e.speed),[47.25,47.25]);
  assert.ok(g.enemies.slice(-2).every(e=>e.originalSpeed===e.speed));
});
test('hits halve Warden movement even after Frost expires, then wear off',()=>{
  const api=fixture(),boss=atMoat(api),{g}=api;const x=boss.x;boss.onHit();
  assert.equal(boss.hitSlowed,true);assert.ok(Math.hypot(boss.x-g.tower.x,boss.y-g.tower.y)-boss.radius<g.tower.range);
  boss.slowDuration=.01;boss.slowIntensity=.5;boss.update(.1,g);
  assert.ok(Math.abs((x-boss.x)-boss.originalSpeed*.5*.1)<1e-9);
  assert.equal(boss.vx,-boss.originalSpeed*.5);assert.equal(boss.vy,0);
  boss.update(.6,g);const before=boss.x;boss.update(.1,g);
  assert.ok(Math.abs((before-boss.x)-boss.originalSpeed*.1)<1e-9);
});
test('health thresholds summon each catalogue family in exact requested counts with warnings',()=>{
 const api=fixture(),boss=atMoat(api),{g,REINFORCEMENT_STAGES,BOSS_BALANCE}=api;
 assert.equal(boss.summonCount,0);
 for(const stage of REINFORCEMENT_STAGES){
   for(const e of g.enemies.filter(e=>e.bossSummon))e.markedForDeletion=true;
   boss.health=boss.maxHealth*(stage.health-.001);boss.update(0,g);
   assert.equal(boss.pendingStage.role,stage.role);assert.equal(boss.summonWarning,true);
   const before=g.enemies.length;g.time+=BOSS_BALANCE.warningMs-1;boss.update(0,g);assert.equal(g.enemies.length,before);
   g.time++;boss.update(0,g);assert.equal(g.enemies.length-before,stage.count);
   assert.ok(g.enemies.slice(before).every(e=>e.bossSummon&&e.metricsWave===null));
 }
 assert.equal(boss.summonCount,6);
});
test('large hits queue thresholds without skipping stages and respect a 30-minion cap',()=>{
 const api=fixture(),boss=atMoat(api),{g,BOSS_BALANCE}=api;boss.health=boss.maxHealth*.39;
 boss.update(0,g);assert.equal(boss.stageIndex,6);assert.equal(boss.stageQueue.length,5);
 g.time+=BOSS_BALANCE.warningMs;boss.update(0,g);assert.equal(boss.summonCount,1);
 boss.update(0,g);assert.equal(boss.pendingStage,null);assert.equal(boss.stageQueue[0].role,'soldier');
 g.enemies.filter(e=>e.bossSummon).forEach(e=>e.markedForDeletion=true);boss.update(0,g);assert.equal(boss.pendingStage.role,'soldier');
 assert.ok(boss.nextSummonAt>=g.time+BOSS_BALANCE.warningMs);
});
test('final advance at 35 percent clears existing hit slowdown and keeps moving through hits',()=>{
 const api=fixture(),boss=atMoat(api),{g}=api;const x=boss.x;boss.onHit();boss.health=boss.maxHealth*.35;boss.update(.1,g);
 assert.equal(boss.charging,true);assert.equal(boss.phase,3);assert.ok(boss.x<x);
 boss.onHit();const held=boss.x;boss.update(.1,g);assert.ok(boss.x<held);assert.equal(boss.hitSlowed,false);assert.equal(boss.hitSlowRemaining,0);
 boss.slowDuration=.01;boss.slowIntensity=.5;const before=boss.x;boss.update(.1,g);assert.ok(boss.x<before);assert.ok(boss.speed>0);
});
test('defeated escorts still award coins and the defeated boss never summons',()=>{
 const api=fixture(),boss=atMoat(api),{g,BOSS_BALANCE}=api;boss.health=boss.maxHealth*.89;boss.update(0,g);g.time+=BOSS_BALANCE.warningMs;boss.update(0,g);
 const escort=g.enemies.find(e=>e.bossSummon),coins=g.currency;escort.health=0;escort.update(0,g);assert.ok(g.currency>coins);
 boss.health=0;g.time+=100000;boss.update(0,g);assert.equal(g.bossDefeated,true);assert.equal(boss.summonCount,1);
});
test('boss retry restores entry coins and upgrades while keeping the lost life spent',()=>{
  const {g}=fixture();g.startBossEncounter();const checkpoint=g.bossCheckpoint;
  g.currency=0;g.tower.damage=99;g.upgrades[0].level=20;g.lives=2;g.state='LIFE_LOST';g.retryLevel();
  assert.equal(g.bossCheckpoint,checkpoint);assert.equal(g.currency,123);assert.equal(g.tower.damage,24);assert.equal(g.upgrades[0].level,4);
  assert.equal(g.lives,2);assert.equal(g.enemies.length,1);assert.equal(g.enemies[0].isBoss,true);
  assert.equal(g.currentEventIndex,g.levelEvents.length);assert.equal(g.currentWave,4);
});
test('an ordinary round retry still uses the round checkpoint',()=>{
  const {g}=fixture();g.levelSnapshot=g.getSnapshot();g.levelSnapshot.currency=77;g.bossSpawned=false;g.bossCheckpoint=null;
  let roundRetry=false;g.startLevel=retry=>{roundRetry=retry};g.retryLevel();assert.equal(roundRetry,true);assert.equal(g.currency,77);
});

test('reinforcements use three flanks, warn at actual entry positions and the boss approach is halved',()=>{
 const api=fixture(),boss=atMoat(api),{g,BOSS_BALANCE}=api;boss.health=boss.maxHealth*.89;boss.update(0,g);const plan=boss.reinforcementPlan;
 assert.equal(plan.length,24);assert.ok(Math.hypot(plan[0].x-plan[1].x,plan[0].y-plan[1].y)>500);
 for(const p of plan)assert.ok(Math.hypot(p.x-g.tower.x,p.y-g.tower.y)>g.tower.range+100);
 g.time+=BOSS_BALANCE.warningMs;boss.update(0,g);assert.ok(g.enemies.slice(1).every((e,i)=>Math.hypot(e.x-plan[i].x,e.y-plan[i].y)<.001));
 const normal=fixture();normal.g.spawnEnemy(normal.SiegeBoss,true);const full=Math.hypot(normal.g.enemies[0].x-normal.g.tower.x,normal.g.enemies[0].y-normal.g.tower.y);
 const shortened=fixture();shortened.g.startBossEncounter();const enemy=shortened.g.enemies[0],distance=Math.hypot(enemy.x-shortened.g.tower.x,enemy.y-shortened.g.tower.y),stop=shortened.g.tower.range+enemy.radius-8;
 assert.ok(Math.abs((distance-stop)/(full-stop)-.5)<1e-8);
});

test('Warden is targetable from entry, while ordinary enemies still require range',()=>{
 const {g,Tower,SiegeBoss,E001_Swarm}=fixture();g.tower=new Tower(800,450);g.time=1000;
 const boss=new SiegeBoss({x:1200,y:450,targetX:800,targetY:450});g.enemies=[boss];g.tower.update(0,g);
 assert.equal(g.projectiles[0].target,boss);
 const escort=new E001_Swarm({x:900,y:450,targetX:800,targetY:450});g.enemies.push(escort);g.time+=1000;g.tower.update(0,g);assert.equal(g.projectiles.at(-1).target,escort);
 g.enemies=[new E001_Swarm({x:1200,y:450,targetX:800,targetY:450})];const n=g.projectiles.length;g.time+=1000;g.tower.update(0,g);assert.equal(g.projectiles.length,n);
});
test('arrow, chain and splash impacts halve Warden speed; warning and reinforcement budget match',()=>{
 const api=fixture(),boss=atMoat(api),{g,Projectile,ChainLightning,BOSS_BALANCE,REINFORCEMENT_STAGES}=api;
 assert.equal(BOSS_BALANCE.warningMs,1500);assert.equal(REINFORCEMENT_STAGES.reduce((n,s)=>n+s.count,0),85);
 for(const Type of [Projectile,ChainLightning]){
  boss.hitSlowRemaining=0;boss.hitSlowed=false;
  const attack=Type===Projectile?new Type(800,450,boss,1,400,g.tower):new Type(800,450,1,g.tower,[],1,0);
  attack.applyDamageAndEffects(boss,g);assert.equal(boss.vx,-boss.originalSpeed*.5);assert.equal(boss.hitSlowRemaining,.65);
  boss.hitSlowRemaining=0;boss.hitSlowed=false;
  const escort={x:boss.x+10,y:boss.y,health:100,radius:8};g.tower.splashRadius=40;g.enemies=[boss,escort];
  attack.applyDamageAndEffects(escort,g);assert.equal(boss.vx,-boss.originalSpeed*.5);assert.equal(boss.hitSlowRemaining,.65);g.tower.splashRadius=0;
 }
});


test('a hit crossing the final threshold cannot slow the Warden before its next update',()=>{
 const api=fixture(),boss=atMoat(api),{g,Projectile}=api;boss.health=boss.maxHealth*.35+1;boss.onHit();assert.equal(boss.hitSlowed,true);
 new Projectile(800,450,boss,2,400,g.tower).applyDamageAndEffects(boss,g);
 assert.equal(boss.hitSlowed,false);assert.equal(boss.hitSlowRemaining,0);assert.ok(boss.vx<0);
 boss.update(.1,g);assert.equal(boss.charging,true);
});
