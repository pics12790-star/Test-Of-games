/// <reference path="gfx-generator.ts" />
type Resources={background:Canvas};
const generateResources=(onProgress:(percent:number)=>void,onDone:(resources:Resources)=>void)=>{
    const sources=['submarine-hull.webp','console/power.webp','console/reel.webp','console/blade.webp','console/socket.webp'];
    let count=0;
    const load=(path:string)=>new Promise<void>(resolve=>{
        const image=new Image();
        const ready=()=>{
            if(image.naturalWidth){
                if(path==='submarine-hull.webp')submarineHull=image;
                else consoleHardware[path.split('/')[1].replace('.webp','')]=image;
            }
            onProgress(++count/sources.length*100);resolve();
        };
        image.onload=ready;image.onerror=ready;image.src=wireAssetURL(path);
    });
    Promise.all(sources.map(load)).then(()=>{
        // Reuse the exact circular game art in the three legend thumbnails.
        for(const [selector,kind]of [['.legend-node.channel','channel'],['.legend-node.insulator','insulator'],['.legend-node.obstacle','block']] as const){
            const element=document.querySelector<HTMLElement>(selector);
            if(element)element.style.backgroundImage='url('+createStudioDial(60,kind).toDataURL()+')';
        }
        onDone({background:createGameBackground()});
    });
};
