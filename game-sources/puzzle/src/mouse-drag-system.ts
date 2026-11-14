const createMouseDragSystem = (inputControl:InputControl): UpdateSystem => {

    const sp: Vec2 = {x: 0, y: 0};
    const spools: Entity[] = [];
    let dragEntity: MouseDragEntity;
    let finishEntity: FinishEntity;
    let isDragging = false;
    let isOver = false;
    let previousTime=0;
    return {
        addEntity: entity => {
            // we need the spools to check if we collide
            if (entity.spool && (entity.spool.type === NodeType.spool || entity.spool.type === NodeType.isolator)) {
                spools.push(entity);
            }
            if (entity.finish) {
                finishEntity = entity;
            }

            if (entity.mouseDrag) {
                inputControl.dragControl(entity, {
                    mouseOver: () => {
                        isOver = true;
                        if (inputControl.isMouseDown()) {
                            return;
                        }
                        document.body.style.cursor = 'pointer';
                        dragEntity = entity;
                        entity.render.hover = true;

                    },
                    mouseOut: () => {
                        document.body.style.cursor = 'default';
                        isOver = false;
                        if (!isDragging) {
                            entity.render.hover = false;
                        }

                    },
                    mouseDown: () => {
                        isDragging = true;
                        wireMetrics.beginDrag(entity.pos.x,entity.pos.y);
                        wireAudio.unlock();wireAudio.play('grab');
                        copyIntoV(sp, subV(inputControl.mousePos, entity.pos));
                    },
                    mouseUp:()=> {
                        isDragging = false;
                        wireMetrics.endDrag();
                        wireAudio.stopDrag();
                        if (!isOver) {
                            entity.render.hover = false;
                        }

                    },
                    mouseDownUpdate: () => {
                    }

                });
            }
        },
        update: (time: number) => {
            inputControl.update();
            if (!dragEntity) {
                return;
            }

            const beforeDrag={...dragEntity.pos};
            isDragging && copyIntoV(dragEntity.pos, subV(inputControl.mousePos, sp));
            if(isDragging)wireAudio.moveDrag(distV(beforeDrag,dragEntity.pos),Math.max(.008,time-previousTime));
            previousTime=time;

            const v1 = dragEntity.pos;

            // push away from border
            v1.x = clamp(v1.x, 0, 1280);
            v1.y = clamp(v1.y, 0, 720);

            // push end node away from spools
            spools.forEach(spool => {
                if (spool === dragEntity) {
                    return;
                }
                const v2 = spool.pos;
                const dist = 10 + spool.spool.size;
                if (distV(v1, v2) < dist) {
                    const dir = normalizeV(subV(v1, v2));
                    if (dir.x == 0 && dir.y == 0) {
                        dir.x = 1;
                    }
                    const v = mulVS(dir, dist);
                    dragEntity.pos = addV(v2, v);

                }
            });
            if(isDragging)wireMetrics.moveDrag(dragEntity.pos.x,dragEntity.pos.y);

            // A larger capture zone and a separate release zone keep docking steady.
            const wasDocked=!!finishEntity.finish.connected;
            const distanceToSocket = distV(dragEntity.pos, finishEntity.pos);
            finishEntity.finish.attracting = isDragging && distanceToSocket < 100;
            const snapDistance = finishEntity.finish.connected ? 84 : 54;
            if (distanceToSocket < snapDistance) {
                finishEntity.finish.connected = true;
                if(!wasDocked)wireAudio.play('dock');
                copyIntoV(dragEntity.pos, finishEntity.pos);
            } else {
                finishEntity.finish.connected = false;
            }

        }
    };
};
