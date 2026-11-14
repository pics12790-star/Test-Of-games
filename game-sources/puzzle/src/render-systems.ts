const createSpoolRenderSystem = (_resources: Resources): RenderSystem & { renderLayer:(context:Context,time:number,pass:'static'|'fans')=>void;renderConnectors: (context: Context) => void } => {
    const entities: Entity[] = [];
    const cables: CableEntity[] = [];
    const draw=(context:Context,time:number,pass:'static'|'fans'|'all')=>{
            let channel = 0;
            entities.forEach(entity => {
                const { x, y } = entity.pos;
                if(pass==='fans'&&entity.render.type!==NodeType.block)return;
                if (entity.render.type === NodeType.spool || entity.render.type === NodeType.isolator || entity.render.type === NodeType.block) {
                    const isChannel = entity.render.type === NodeType.spool;
                    const isBlock = entity.render.type === NodeType.block;
                    const radius = isBlock ? entity.block.size : entity.spool.size;
                    const sprite = createStudioDial(radius, isBlock ? 'block' : isChannel ? 'channel' : 'insulator');
                    if (isBlock) {
                        if(pass!=='fans')context.drawImage(sprite,x-sprite.width/2,y-sprite.height/2);
                        if(pass!=='static'&&!studioReducedMotion.matches) {
                            context.save();context.beginPath();context.arc(x,y,radius*.7,0,Math.PI*2);context.clip();
                            context.translate(x,y);context.rotate(time*(wireGraphics.low?.35:.65));context.drawImage(sprite,-sprite.width/2,-sprite.height/2);context.restore();
                        }
                        if(pass!=='fans'){context.fillStyle='#dbceb0';context.font='600 '+Math.min(13,radius*.2)+'px Console, sans-serif';context.textAlign='center';context.textBaseline='middle';context.fillText('KEEP CLEAR',x,y+radius*.77);}
                    } else context.drawImage(sprite,x-sprite.width/2,y-sprite.height/2);
                    if (!isBlock) {
                        const fault = !!entity.spool.overpowered || cables.some(c => c.cable.attachments.some(a => a.entity === entity && a.overlap));
                        if(isChannel)drawStudioJack(context,x+radius*.43,y+radius*.4,!!entity.spool.powered&&!fault,fault,Math.max(3,radius*.11));
                        context.fillStyle='#d7cbaa';
                        context.font='600 '+Math.min(16,radius*.27)+'px Console, sans-serif';context.textAlign='center';context.textBaseline='middle';
                        context.fillText(isChannel?'P'+String(++channel):'INS',x,y+radius*.71);
                    }
                } else if (entity.render.type === NodeType.start) {
                    drawStudioTerminal(context, x, y, 'OUT', true);
                } else if (entity.render.type === NodeType.finish) {
                    drawStudioTerminal(context, x, y, 'IN', !!entity.finish.connected, !!entity.finish.attracting);
                }
            });
    };
    return {
        addEntity: entity => { if (entity.render) entities.push(entity); if (entity.cable) cables.push(entity); },
        render:(context,time)=>draw(context,time,'all'),
        renderLayer:(context,time,pass)=>draw(context,time,pass),
        renderConnectors: (context: Context) => {
            entities.forEach(entity => {
                if (entity.render.type === NodeType.end) {
                    const attachments=cables[0]?.cable.attachments;
                    const from=attachments?.[attachments.length-2]?.outPos;
                    const docked=entities.some(e=>e.finish?.connected);
                    drawStudioPlug(context,entity.pos.x,entity.pos.y,!!entity.render.hover,from?Math.atan2(entity.pos.y-from.y,entity.pos.x-from.x):0,docked);
                }
            });
        }
    };
};

type CablePoint = {x:number;y:number;nx:number;ny:number};
const strokeCircuitCable = (context: Context, draw:()=>void, sample:(t:number)=>CablePoint, length:number, isolated:boolean, fault:boolean, live:boolean) => {
    context.save();context.lineCap='round';context.lineJoin='round';
    const stroke=(width:number,colour:string,dash:number[]=[])=>{
        context.setLineDash(dash);context.beginPath();draw();context.lineWidth=width;context.strokeStyle=colour;context.stroke();
    };
    stroke(isolated?19:13,'#1e302bd9');
    if(isolated){
        // An opaque, continuous rubber jacket, with a highlight and small moulded seams.
        stroke(15,'#263222');stroke(11,'#4d5940');stroke(5,'#798369');
        context.globalAlpha=.3;stroke(13,'#243e37',[1,15]);context.globalAlpha=1;
    }else{
        stroke(10,'#68442e');
        const colours=wireGraphics.low?['#d6ad7a','#8a5b3c','#e4bd89']:['#d6ad7a','#8a5b3c','#e4bd89','#b57d4d','#c99d68'];
        const steps=Math.max(2,Math.ceil(length/(wireGraphics.low?9:4)));
        for(let strand=0;strand<colours.length;strand++){
            context.beginPath();
            for(let step=0;step<=steps;step++){
                const t=step/steps, p=sample(t), offset=Math.sin(t*length*.27+strand*Math.PI*2/colours.length)*3.5;
                const x=p.x+p.nx*offset,y=p.y+p.ny*offset;
                if(step===0)context.moveTo(x,y);else context.lineTo(x,y);
            }
            context.lineWidth=1.7;context.strokeStyle=colours[strand];context.stroke();
        }
    }
    if(live&&!fault){context.globalAlpha=.55;stroke(1.2,'#b0ce83',[3,26]);context.globalAlpha=1;}
    if(fault)stroke(5,'#ec9573',[10,9]);
    context.restore();
};
const createCableRenderSystem = (): RenderSystem => {
    const entities: Entity[] = [];
    return {
        addEntity:entity=>{if(entity.cable)entities.push(entity);},
        render:context=>entities.forEach(entity=>{
            const attachments=entity.cable.attachments;
            let live=true;
            updateCableFeedback(!!entity.cable.overpowered || attachments.some(a=>a.overlap));
            for(let i=0;i<attachments.length-1;i++){
                const a=attachments[i],b=attachments[i+1];
                const fault=!!a.overlap,from=a.outPos!,to=b.inPos!;
                const dx=to.x-from.x,dy=to.y-from.y,length=Math.hypot(dx,dy);
                strokeCircuitCable(context,()=>{context.moveTo(from.x,from.y);context.lineTo(to.x,to.y);},
                    t=>({x:from.x+dx*t,y:from.y+dy*t,nx:-dy/(length||1),ny:dx/(length||1)}),length,!!a.isolated,fault,live);
                if(i>0 && a.entity.spool.size && a.inPos && a.outPos){
                    const pos=a.entity.pos,radius=a.entity.spool.size;
                    const start=Math.atan2(a.inPos.y-pos.y,a.inPos.x-pos.x),end=Math.atan2(a.outPos.y-pos.y,a.outPos.x-pos.x);
                    let sweep=end-start;
                    if(a.side===Side.right){while(sweep>0)sweep-=Math.PI*2;}else{while(sweep<0)sweep+=Math.PI*2;}
                    // Incoming material continues around the reel; the sleeve starts on its outgoing cable.
                    strokeCircuitCable(context,()=>context.arc(pos.x,pos.y,radius,start,end,a.side===Side.right),
                        t=>{const angle=start+sweep*t;return {x:pos.x+Math.cos(angle)*radius,y:pos.y+Math.sin(angle)*radius,nx:Math.cos(angle),ny:Math.sin(angle)};},
                        Math.abs(sweep)*radius,!!attachments[i-1].isolated,false,live);
                }
                if(fault){drawCableWarning(context,(from.x+to.x)/2,(from.y+to.y)/2);live=false;}
            }
        })
    };
};
