import { reducedMotion } from './Art.js';
export class SplashEffect {
  constructor(x,y,color,radius,duration,intensity=1) {
    Object.assign(this,{x,y,radius:Math.max(18,radius),duration:.55,life:.55,intensity});
    this.debris=Array.from({length:12},(_,i)=>({a:i*2.399,r:.6+(i%5)*.1}));
  }
  update(dt){this.life-=dt;this.markedForDeletion=this.life<=0;}
  draw(ctx){
    const t=1-Math.max(0,this.life/this.duration),fade=1-t;
    const radius=this.radius*(reducedMotion()?.65:1-Math.pow(1-t,3));
    ctx.save();ctx.translate(this.x,this.y);ctx.globalAlpha=fade*this.intensity;
    if(t<.28){ctx.fillStyle='#e2b968';ctx.beginPath();ctx.arc(0,0,Math.max(.1,12*(1-t/.28)),0,Math.PI*2);ctx.fill();}
    ctx.strokeStyle='#a78049';ctx.lineWidth=4*fade+.5;ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle='#ead5a2';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,Math.max(.1,radius-3),0,Math.PI*2);ctx.stroke();
    for(const [i,p]of this.debris.entries()){
      const x=Math.cos(p.a)*radius*p.r,y=Math.sin(p.a)*radius*p.r;
      ctx.globalAlpha=fade*this.intensity*.28;ctx.fillStyle='#69604b';ctx.beginPath();ctx.ellipse(x,y,4+t*10,3+t*5,p.a,0,Math.PI*2);ctx.fill();
      ctx.globalAlpha=fade*this.intensity;ctx.fillStyle=i%2?'#564a36':'#bc9c65';ctx.fillRect(x,y-Math.sin(t*Math.PI)*8,2,2);
    }
    ctx.restore();
  }
}
