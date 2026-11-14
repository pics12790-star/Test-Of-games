const createGame = () => {



    const createLevel = (levelData: LevelData, resources: Resources, onLevelFinish: () => void, saved?: SavedCircuit) => {

        const [canvas, context] = createCanvas(1440, 810,true);
        canvas.dataset.worldOffsetX='80';canvas.dataset.worldOffsetY='45';
        canvas.dataset.logicalWidth='1440';canvas.dataset.logicalHeight='810';
        const space = createSpace();

        let cancelFrameLoop: () => void;
        const inputControl = createInputControl(canvas);
        const spoolRenderSystem = createSpoolRenderSystem(resources);
        const cableRenderSystem = createCableRenderSystem();

        let stopped = false,disposed=false;
        const shutdown = function () {
            if (stopped) return;
            stopped = true;
            cancelFrameLoop();
            inputControl.shutdown();
            space.shutdown();
            document.body.style.cursor = 'default';
        };
        const spoolSystem = createSpoolSystem(() => {
            shutdown();
            onLevelFinish();
        });
        const mouseDragSystem = createMouseDragSystem(inputControl);


        // uncomment this lines and the line at the bottom to enable editor mode
        // const levelEditorSystem = createLevelEditorSystem(space, inputControl);
        // space.registerSystem(levelEditorSystem);


        space.registerSystem(spoolRenderSystem);
        space.registerSystem(spoolSystem);
        space.registerSystem(cableRenderSystem);
        space.registerSystem(mouseDragSystem);


        levelData.spools.forEach((spoolData) => {
            const spoolEntity: SpoolNodeEntity = {
                pos: {x: spoolData[0], y: spoolData[1]},
                spool: {size: spoolData[2], type: NodeType.spool},
                render: {type: NodeType.spool},
            };

            space.addEntity(spoolEntity);
        });

        levelData.blocks.forEach((block) => {
            const blockEntity: BlockNodeEntity = {
                pos: {x: block[0], y: block[1]},
                block: {size: block[2]},
                render: {type: NodeType.block}
            };
            space.addEntity(blockEntity);
        });

        levelData.isolators.forEach((isolator) => {
            const blockEntity: SpoolNodeEntity = {
                pos: {x: isolator[0], y: isolator[1]},
                spool: {size: isolator[2], type: NodeType.isolator},
                render: {type: NodeType.isolator}
            };
            space.addEntity(blockEntity);
        });

        const start: StartNodeEntity = {
            pos: {x: levelData.start[0], y: levelData.start[1]},
            spool: {size: 0, type: NodeType.start},
            render: {type: NodeType.start}
        };

        const end: EndNodeEntity = {
            pos: {x: levelData.end[0], y: levelData.end[1]},
            spool: {size: 0, type: NodeType.end},
            render: {type: NodeType.end},
            mouseDrag: {size: 30}
        };

        const cable: CableEntity = {
            cable: {attachments: [{entity: start as SpoolEntity, side: Side.left}, {entity: end as SpoolEntity, side: Side.left}]}
        };

        const finish: FinishEntity = {
            finish: {},
            render: {type: NodeType.finish},
            pos: {x: levelData.finish[0], y: levelData.finish[1]}
        };

        //TODO: render layers
        space.addEntity(start);
        space.addEntity(finish);
        space.addEntity(end);
        space.addEntity(cable);

        // Store stable node indices, not object references or derived tangent coordinates.
        const circuitNodes = space.entities.filter(entity => entity.spool) as SpoolEntity[];
        const snapshot = (): SavedCircuit => ({end:{...end.pos},attachments:cable.cable.attachments.map(a=>({node:circuitNodes.indexOf(a.entity),side:a.side}))});
        if(saved && saved.end && Number.isFinite(saved.end.x) && Number.isFinite(saved.end.y) &&
            saved.end.x>=0 && saved.end.x<=1280 && saved.end.y>=0 && saved.end.y<=720 &&
            Array.isArray(saved.attachments) && saved.attachments.length>=2 && saved.attachments.length<=circuitNodes.length &&
            saved.attachments.every(a=>a && Number.isInteger(a.node) && circuitNodes[a.node] && (a.side===Side.left||a.side===Side.right)) &&
            new Set(saved.attachments.map(a=>a.node)).size===saved.attachments.length &&
            circuitNodes[saved.attachments[0].node]===start && circuitNodes[saved.attachments[saved.attachments.length-1].node]===end) {
            copyIntoV(end.pos,saved.end);
            cable.cable.attachments=saved.attachments.map(a=>({entity:circuitNodes[a.node],side:a.side}));
            cable.cable.attachments.forEach(a=>a.entity.spool.isAttached=true);
            finish.finish.connected=distV(end.pos,finish.pos)<30;
        }

        // Font readiness or a quality toggle can request a paint before the
        // first animation frame, so establish the cable's tangent coordinates.
        calculateTangents(cable.cable.attachments);
        let lastPhysics='',lastMotion=0,previousEnd={x:NaN,y:NaN};
        const counts={frames:0,physics:0,fittings:0,cables:0,fans:0};
        const update = (time: number) => {
            mouseDragSystem.update(time);
            if(end.pos.x!==previousEnd.x||end.pos.y!==previousEnd.y){lastMotion=time;previousEnd={...end.pos};}
            const key=end.pos.x+','+end.pos.y+','+finish.finish.connected;
            if(key!==lastPhysics){lastPhysics=key;counts.physics++;spoolSystem.update(time);}
            // levelEditorSystem.update(time);
        };

        const fittings=createCanvas(1440,810),fans=createCanvas(1440,810),wire=createCanvas(1440,810);
        let lastFittings='',lastWire='',lastFan=-1,lastRender=-Infinity,scale=1;
        const clear=(layer:[Canvas,Context])=>{layer[1].setTransform(1,0,0,1,0,0);layer[1].clearRect(0,0,layer[0].width,layer[0].height);layer[1].setTransform(scale,0,0,scale,80*scale,45*scale);};
        const resizeLayers=()=>{
            scale=wireGraphics.low?2/3:1;
            for(const layer of [canvas,fittings[0],fans[0],wire[0]]){layer.width=Math.round(1440*scale);layer.height=Math.round(810*scale);}
            lastFittings='';lastWire='';lastFan=-1;lastRender=-Infinity;
        };
        const render = (time: number,force=false) => {
            if(!force&&wireGraphics.low&&time-lastRender<1/30-.002)return;
            const fittingsKey=space.entities.map(e=>e.spool?[!!e.spool.powered,!!e.spool.overpowered,cable.cable.attachments.some(a=>a.entity===e&&a.overlap)]:e.finish?[!!e.finish.connected,!!e.finish.attracting]:[]).join('|');
            const wireKey=JSON.stringify(cable.cable.attachments.map(a=>[a.entity.pos.x,a.entity.pos.y,a.side,!!a.overlap,!!a.isolated,!!a.entity.spool.powered]))+','+!!end.render.hover+','+!!finish.finish.connected;
            const idle=time-lastMotion>1;
            const fanRate=wireGraphics.low?(idle?4:12):(idle?8:30);
            const fanKey=studioReducedMotion.matches||!levelData.blocks.length?0:Math.floor(time*fanRate);
            let changed=force;
            if(fittingsKey!==lastFittings){clear(fittings);spoolRenderSystem.renderLayer(fittings[1],time,'static');lastFittings=fittingsKey;counts.fittings++;changed=true;}
            if(fanKey!==lastFan){clear(fans);spoolRenderSystem.renderLayer(fans[1],fanKey/fanRate,'fans');lastFan=fanKey;counts.fans++;changed=true;}
            if(wireKey!==lastWire){clear(wire);cableRenderSystem.render(wire[1],time);spoolRenderSystem.renderConnectors(wire[1]);lastWire=wireKey;counts.cables++;changed=true;}
            if(!changed)return;
            context.setTransform(1,0,0,1,0,0);
            context.drawImage(resources.background,0,0,canvas.width,canvas.height);
            context.drawImage(fittings[0],0,0);context.drawImage(fans[0],0,0);context.drawImage(wire[0],0,0);
            lastRender=time;counts.frames++;
        };
        const changeGraphics=()=>{resizeLayers();render(performance.now()/1000,true);};
        window.addEventListener('wire:graphicschange',changeGraphics);
        resizeLayers();
        void document.fonts.ready.then(()=>{if(!disposed){lastFittings='';lastWire='';render(performance.now()/1000,true);}});
        cancelFrameLoop = startFrameLoop(time => {
            update(time);
            render(time);
        });
        return {
            canvas,
            shutdown,
            snapshot,
            dispose:()=>{disposed=true;shutdown();window.removeEventListener('wire:graphicschange',changeGraphics);},
            renderStats:()=>({...counts,quality:wireGraphics.quality,width:canvas.width,height:canvas.height})
        };
    };

    return {
        createLevel
    };
};



