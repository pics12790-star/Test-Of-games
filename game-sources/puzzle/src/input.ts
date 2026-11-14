type Mouse = { pos: Vec2, leftDown: boolean; }
type InputCallback = (() => void) | undefined;
type InputCallbacks = {
    mouseOver?: InputCallback;
    mouseOut?: InputCallback;
    mouseDown?: InputCallback;
    mouseUp?: InputCallback;
    mouseDownUpdate?: InputCallback;
}

interface InputControl {
    mousePos: Vec2;
    isMouseDown: ()=>boolean;

    targets: [MouseDragEntity, InputCallbacks][];

    shutdown(): void;

    update(): void;

    dragControl(target: MouseDragEntity, callbacks: InputCallbacks): void;
}

const createInputControl = (canvas: Canvas): InputControl => {
    let mouseDown: boolean = false;
    let activePointer: number | undefined;
    const mousePos: Vec2 = {x: 0, y: 0};

    const mouseOverTargets: [MouseDragEntity, InputCallbacks][] = [];
    const mouseOutTargets: [MouseDragEntity, InputCallbacks][] = [];
    const mouseDownTargets: [MouseDragEntity, InputCallbacks][] = [];

    const setPointerPosition = (e: PointerEvent) => {
        let rect = canvas.getBoundingClientRect();
        mousePos.x = (e.clientX - rect.left) * Number(canvas.dataset.logicalWidth||canvas.width) / rect.width - Number(canvas.dataset.worldOffsetX || 0);
        mousePos.y = (e.clientY - rect.top) * Number(canvas.dataset.logicalHeight||canvas.height) / rect.height - Number(canvas.dataset.worldOffsetY || 0);
    };
    const mouseMoveListener = (e: PointerEvent) => {
        if (activePointer !== undefined && activePointer !== e.pointerId) return;
        setPointerPosition(e);
        if (mouseDown) e.preventDefault();
    };
    const mouseDownListener = (e: PointerEvent) => {
        if (!e.isPrimary || e.button !== 0 || mouseDown) return;
        wireMetrics.input(e.pointerType||'mouse');
        setPointerPosition(e);
        update();
        activePointer = e.pointerId;
        canvas.setPointerCapture(e.pointerId);
        mouseDown = true;
        mouseOverTargets.forEach(watch => {
            const mouseDownCallback = watch[1].mouseDown;
            mouseDownCallback && mouseDownCallback();
            mouseDownTargets.push(watch);
        });
        e.preventDefault();
    };
    const mouseUpListener = () => {
        mouseDown = false;
        if (activePointer !== undefined && canvas.hasPointerCapture(activePointer)) canvas.releasePointerCapture(activePointer);
        activePointer = undefined;
        mouseDownTargets.forEach(watch => {
            const mouseUpCallback = watch[1].mouseUp;
            mouseUpCallback && mouseUpCallback();
        });
        mouseDownTargets.length = 0;
    };
    const pointerUpListener = (e: PointerEvent) => {
        if (e.pointerId === activePointer) mouseUpListener();
    };

    document.addEventListener('pointermove', mouseMoveListener);
    canvas.addEventListener('pointerdown', mouseDownListener);
    document.addEventListener('pointerup', pointerUpListener);
    document.addEventListener('pointercancel', pointerUpListener);
    window.addEventListener('blur', mouseUpListener);

    const dragControl = (target: MouseDragEntity, callbacks: InputCallbacks) => {
        mouseOutTargets.push([target, callbacks]);
    };

    const update = () => {
        for (let i = mouseOutTargets.length - 1; i >= 0; --i) {
            const watch = mouseOutTargets[i];
            const callbacks = watch[1];
            if (distV(mousePos, watch[0].pos) <= watch[0].mouseDrag.size) {
                callbacks.mouseOver && callbacks.mouseOver();
                mouseOutTargets.splice(i, 1);
                mouseOverTargets.push(watch);
            }
        }
        for (let i = mouseOverTargets.length - 1; i >= 0; --i) {
            const watch = mouseOverTargets[i];
            const callbacks = watch[1];

            mouseDown && callbacks.mouseDownUpdate && callbacks.mouseDownUpdate();
            if (distV(mousePos, watch[0].pos) > watch[0].mouseDrag.size) {
                callbacks.mouseOut && callbacks.mouseOut();
                mouseOverTargets.splice(i, 1);
                mouseOutTargets.push(watch);
            }
        }
    };
    const shutdown = () => {
        mouseUpListener();
        document.removeEventListener('pointermove', mouseMoveListener);
        canvas.removeEventListener('pointerdown', mouseDownListener);
        document.removeEventListener('pointerup', pointerUpListener);
        document.removeEventListener('pointercancel', pointerUpListener);
        window.removeEventListener('blur', mouseUpListener);
    };

    return {
        update,
        dragControl,
        mousePos,
        isMouseDown: () => (mouseDown),
        shutdown,
        targets:mouseOverTargets
    };
};



