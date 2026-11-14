import { Enemy } from './Enemy.js';
import { E001_Swarm } from './E001_Swarm.js';
import { E002_Basic } from './E002_Basic.js';
import { E003_Fast } from './E003_Fast.js';
import { E004_Splitter } from './E004_Splitter.js';
import { E005_Rage } from './E005_Rage.js';
import { E006_Tank } from './E006_Tank.js';

export const BOSS_BALANCE = Object.freeze({baseHealth:5600, approachSpeed:8, warningMs:1500, hitSlowMs:650, hitSpeedMultiplier:.5,
  batchGapMs:800, maximumActiveMinions:30, chargeThreshold:.35});
// Whole-enemy rounding: 85 escorts instead of 78 (+9.0% overall).
export const REINFORCEMENT_STAGES = Object.freeze([
  {health:.9,count:24,role:'skitter',name:'Skitters',Type:E001_Swarm},
  {health:.8,count:19,role:'soldier',name:'Ashen soldiers',Type:E002_Basic},
  {health:.7,count:14,role:'hound',name:'War hounds',Type:E003_Fast},
  {health:.6,count:12,role:'carrier',name:'Carriers',Type:E004_Splitter},
  {health:.5,count:9,role:'berserker',name:'Berserkers',Type:E005_Rage},
  {health:.4,count:7,role:'shieldbearer',name:'Shieldbearers',Type:E006_Tank}
]);

export class SiegeBoss extends Enemy {
  constructor({x,y,targetX,targetY}) {
    super({x,y,targetX,targetY,radius:28,maxHealth:BOSS_BALANCE.baseHealth,speed:BOSS_BALANCE.approachSpeed,color:'#984336',shape:'hexagon',isBoss:true});
    this.attackableFromSpawn=true;this.hitSlowRemaining=0;
    this.phase=1;this.hitSlowed=false;this.charging=false;this.facingX=this.vx;this.facingY=this.vy;
    this.summonCount=0;this.summonWarning=false;this.reinforcementPlan=null;
    this.stageIndex=0;this.stageQueue=[];this.pendingStage=null;this.nextSummonAt=Infinity;this.lastSummonAt=-Infinity;
  }
  // Direct impacts halve movement until the final advance; poison alone does not slow it.
  onHit(){
    if(this.charging||this.health/this.maxHealth<=BOSS_BALANCE.chargeThreshold){
      this.hitSlowRemaining=0;this.hitSlowed=false;this.updateVelocity();return;
    }
    this.hitSlowRemaining=BOSS_BALANCE.hitSlowMs/1000;
    this.hitSlowed=true;this.updateVelocity();
  }
  updateVelocity(){super.updateVelocity();if(this.hitSlowed){this.vx*=BOSS_BALANCE.hitSpeedMultiplier;this.vy*=BOSS_BALANCE.hitSpeedMultiplier;}}
  update(dt,game){
    if(this.markedForDeletion)return;
    if(this.health<=0){super.update(dt,game);return}
    const ratio=this.health/this.maxHealth;
    while(this.stageIndex<REINFORCEMENT_STAGES.length&&ratio<=REINFORCEMENT_STAGES[this.stageIndex].health){
      this.stageQueue.push(REINFORCEMENT_STAGES[this.stageIndex++]);
    }
    if(!this.charging&&ratio<=BOSS_BALANCE.chargeThreshold){
      this.charging=true;this.hitSlowRemaining=0;this.hitSlowed=false;
      this.speed=this.originalSpeed*(this.slowDuration>0?1-this.slowIntensity:1);this.updateVelocity();
      game.metrics?.event('boss-charge',{healthFraction:ratio});
    }
    this.phase=this.charging?3:ratio<=.5?2:1;
    this.hitSlowed=!this.charging&&this.hitSlowRemaining>0;
    this.updateVelocity();
    this.facingX=this.vx;this.facingY=this.vy;
    super.update(dt,game);
    this.hitSlowRemaining=Math.max(0,this.hitSlowRemaining-dt);
    if(this.markedForDeletion||game.state!=='PLAYING')return;
    const active=game.enemies.filter(enemy=>enemy.bossSummon&&!enemy.markedForDeletion).length;
    if(!this.pendingStage&&this.stageQueue.length){
      const stage=this.stageQueue[0];
      if(active+stage.count<=BOSS_BALANCE.maximumActiveMinions){
        this.pendingStage=this.stageQueue.shift();this.reinforcementPlan=this.planReinforcements(game,this.pendingStage);
        this.nextSummonAt=Math.max(game.time+BOSS_BALANCE.warningMs,this.lastSummonAt+BOSS_BALANCE.batchGapMs);
      }
    }
    this.summonWarning=!!this.pendingStage;
    if(this.pendingStage&&game.time>=this.nextSummonAt){
      const stage=this.pendingStage;
      for(const {Type,x,y}of this.reinforcementPlan){
        game.spawnEnemy(Type);const minion=game.enemies.at(-1);minion.x=x;minion.y=y;minion.bossSummon=true;minion.metricsWave=null;minion.updateVelocity();
      }
      game.metrics?.event('boss-reinforcements',{healthFraction:ratio,role:stage.role,count:stage.count});
      this.summonCount++;this.lastSummonAt=game.time;this.pendingStage=null;this.reinforcementPlan=null;this.summonWarning=false;
    }
  }
  planReinforcements(game,stage=this.pendingStage||this.stageQueue[0]||REINFORCEMENT_STAGES[0]){
    const direction=Math.atan2(this.y-game.tower.y,this.x-game.tower.x),distance=Math.max(400,game.tower.range+180);
    return Array.from({length:stage.count},(_,index)=>{
      const side=index%3,base=side===0?Math.PI/2:side===1?-Math.PI/2:Math.PI;
      const spread=(Math.floor(index/3)-(Math.ceil(stage.count/3)-1)/2)*.11;
      const radius=distance+(index%2)*24+Math.floor(index/3)*32;
      return {Type:stage.Type,x:game.tower.x+Math.cos(direction+base+spread)*radius,y:game.tower.y+Math.sin(direction+base+spread)*radius};
    });
  }
  drawReinforcementWarnings(ctx,game){
    if(!this.summonWarning||!this.reinforcementPlan)return;
    for(const point of this.reinforcementPlan){
      ctx.save();ctx.translate(point.x,point.y);ctx.rotate(Math.atan2(game.tower.y-point.y,game.tower.x-point.x));
      ctx.fillStyle='#292923e6';ctx.strokeStyle='#d18b6d';ctx.lineWidth=1.8;
      ctx.beginPath();ctx.arc(0,0,11,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.strokeStyle='#f3e7cd';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(-5,-6);ctx.lineTo(3,0);ctx.lineTo(-5,6);ctx.stroke();ctx.restore();
    }
  }
  getCurrencyValue(){return 100}
  getScoreValue(){return 1000}
}

