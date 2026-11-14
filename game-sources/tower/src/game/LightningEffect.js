import { reducedMotion } from './Art.js';
export class LightningEffect {
  constructor(x1,y1,x2,y2,color,duration=.28) {
    Object.assign(this,{x1,y1,x2,y2,life:duration,maxLife:duration});
    const dx=x2-x1,dy=y2-y1,distance=Math.hypot(dx,dy)||1;
    this.points=[{x:x1,y:y1}];this.branches=[];
    const count=Math.max(3,Math.ceil(distance/14));
    for(let i=1;i<=count;i++) {
      const t=i/count,offset=i===count?0:(Math.random()-.5)*18;
      const p={x:x1+dx*t-dy/distance*offset,y:y1+dy*t+dx/distance*offset};this.points.push(p);
      if(i%2===0&&i<count) this.branches.push([p,{x:p.x+dx/distance*10-dy/distance*16,y:p.y+dy/distance*10+dx/distance*16},{x:p.x+dx/distance*22-dy/distance*20,y:p.y+dy/distance*22+dx/distance*20}]);
    }
  }
  update(dt) { this.life-=dt;this.markedForDeletion=this.life<=0; }
  draw(ctx) {
    const fade=Math.max(0,this.life/this.maxLife),elapsed=1-fade;
    ctx.save();ctx.lineJoin='miter';ctx.lineCap='round';
    const line=(points,color,width,alpha)=>{ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();};
    line(this.points,'#453f31',3.5,fade*.4);
    if(elapsed<.65) {
      line(this.points,'#bb9452',4,fade*.75);line(this.points,'#f7eacb',1.6,fade);
      if(!reducedMotion())this.branches.forEach(b=>line(b,'#e2c98e',1,fade*.8));
    }
    ctx.restore();
  }
}
