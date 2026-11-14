type WireQuality='high'|'low';
const wireAssetURL=(path:string)=>'assets/'+path+'?v=__WIRE_BUILD_ID__';
const wireGraphics=(()=>{
    const key='gamer-profile:circuit-link:graphics:v1'+(new URLSearchParams(location.search).get('qa')==='1'?':qa':'');
    let quality:WireQuality='high';
    try{if(localStorage.getItem(key)==='low')quality='low';}catch{}
    return {get quality(){return quality;},get low(){return quality==='low';},
        set:(value:WireQuality)=>{if(value===quality)return;quality=value;try{localStorage.setItem(key,value);}catch{}
            window.dispatchEvent(new Event('wire:graphicschange'));}
    };
})();
