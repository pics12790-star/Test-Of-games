/// <reference path="canvas.ts" />
/// <reference path="vector.ts" />
const studioReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const studioCircle = (context: Context, x: number, y: number, radius: number, fill: FillStyle, stroke?: string, width = 1) => {
    context.beginPath();context.arc(x,y,radius,0,Math.PI*2);context.fillStyle=fill;context.fill();
    if(stroke){context.strokeStyle=stroke;context.lineWidth=width;context.stroke();}
};
const studioMetal = (context: Context,x:number,y:number,radius:number) => {
    const gradient=context.createLinearGradient(x-radius,y-radius,x+radius,y+radius);
    gradient.addColorStop(0,'#c8c2aa');gradient.addColorStop(.25,'#555b51');gradient.addColorStop(.5,'#a7aa91');gradient.addColorStop(1,'#40473c');
    return gradient;
};
let submarineHull: HTMLImageElement | undefined;
const consoleHardware: {[key:string]:HTMLImageElement} = {};
const hardwareGeometry = {
    channel:{asset:'power',cx:328,cy:307,rim:194},
    insulator:{asset:'reel',cx:303,cy:307,rim:194},
    block:{asset:'blade',cx:323,cy:281,rim:234}
};
const studioDialCache:{[key:string]:Canvas}={};
const createStudioDial=(radius:number,kind:'channel'|'insulator'|'block')=>{
    const key=kind+radius;
    if(studioDialCache[key])return studioDialCache[key];
    const geometry=hardwareGeometry[kind],image=consoleHardware[geometry.asset];
    // Include the existing rusty collar, but keep all mount art inside the
    // original circular physics footprint rather than its old square plate.
    const scale=radius/(geometry.rim+18);
    const size=Math.ceil(radius*2+4);
    const [canvas,context]=createCanvas(size,size),c=size/2;
    context.save();context.beginPath();context.arc(c,c,radius,0,Math.PI*2);context.clip();
    if(image){
        context.drawImage(image,c-geometry.cx*scale,c-geometry.cy*scale,image.width*scale,image.height*scale);
    }else{
        studioCircle(context,c,c,radius,'#26382f','#8d815b',3);
        studioCircle(context,c,c,radius*.82,kind==='insulator'?'#b8b198':'#697061','#30382b',3);
    }
    context.restore();
    studioDialCache[key]=canvas;
    return canvas;
};
// Small pilot light inset into the circular housing, independent of the roller.
const drawStudioJack=(context:Context,x:number,y:number,powered:boolean,error:boolean,radius=10)=>{
    context.save();
    studioCircle(context,x,y,radius+3,'#202a1c','#978454',2);
    const lens=context.createRadialGradient(x-radius*.3,y-radius*.4,.5,x,y,radius);
    lens.addColorStop(0,error?'#ffd29a':powered?'#e0ffaf':'#70834a');
    lens.addColorStop(.32,error?'#df8050':powered?'#8de334':'#344823');
    lens.addColorStop(1,error?'#702d1a':powered?'#326618':'#14220e');
    studioCircle(context,x,y,radius,lens,'#0f170b',1);
    studioCircle(context,x-radius*.28,y-radius*.35,Math.max(1,radius*.15),powered?'#efffc2':'#a7b286');
    context.restore();
};
const drawStudioTerminal=(context:Context,x:number,y:number,label:string,connected:boolean,attracting=false)=>{
    context.save();
    const image=consoleHardware.socket,scale=.30;
    if(image)context.drawImage(image,x-303*scale,y-281*scale,image.width*scale,image.height*scale);
    else {studioCircle(context,x,y,52,studioMetal(context,x,y,52),'#333a28',3);studioCircle(context,x,y,33,'#080e0a');}
    if(connected||attracting){
        context.beginPath();context.arc(x,y,36,0,Math.PI*2);
        context.strokeStyle=connected?'#9cba76':'#d3ba7e';context.lineWidth=connected?2:1.5;context.stroke();
        if(label==='IN'&&connected)drawStudioJack(context,x+58,y+56,true,false,5);
    }
    context.fillStyle='#dfd7b0';context.font='600 18px Console, sans-serif';context.textAlign='center';context.textBaseline='middle';
    context.fillText(label,x,y-88);
    context.restore();
};
const drawStudioPlug=(context:Context,x:number,y:number,hover:boolean,angle=0,docked=false)=>{
    context.save();context.translate(x,y);context.rotate(angle);
    if(docked)context.scale(.62,.62);
    context.shadowColor='#081008b0';context.shadowBlur=3;context.shadowOffsetY=3;
    const jacket=context.createLinearGradient(0,-10,0,10);
    jacket.addColorStop(0,'#a3aa83');jacket.addColorStop(.3,'#6e7756');jacket.addColorStop(1,'#293b26');
    context.fillStyle=jacket;context.beginPath();context.roundRect(-39,-11,33,22,4);context.fill();
    context.shadowColor='transparent';context.strokeStyle='#35472c';context.lineWidth=1.5;
    for(let px=-34;px<-9;px+=4){context.beginPath();context.moveTo(px,-9);context.lineTo(px,9);context.stroke();}
    context.fillStyle=studioMetal(context,0,0,13);context.beginPath();context.roundRect(-11,-12,18,24,3);context.fill();
    context.strokeStyle=hover?'#e2d6a4':'#8c8360';context.lineWidth=2;context.stroke();
    studioCircle(context,4,0,8,'#626b51','#b0a47b',2);
    context.restore();
};
const createGameBackground=():Canvas=>{
    const [canvas,context]=createCanvas(1440,810);
    context.fillStyle='#245c62';context.fillRect(0,0,1440,810);
    if(submarineHull)context.drawImage(submarineHull,0,0,1440,810);
    return canvas;
};
const drawCableWarning=(context:Context,x:number,y:number)=>{
    context.save();context.beginPath();context.moveTo(x,y-12);context.lineTo(x+12,y+9);context.lineTo(x-12,y+9);context.closePath();
    context.fillStyle='#e9c289';context.fill();context.strokeStyle='#873c24';context.lineWidth=2;context.stroke();
    context.fillStyle='#672616';context.font='600 17px Console, sans-serif';context.textAlign='center';context.textBaseline='middle';context.fillText('!',x,y+2);context.restore();
};
