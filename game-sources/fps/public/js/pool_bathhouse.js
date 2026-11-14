import * as THREE from 'three';

function canvasTexture(c) {
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;t.magFilter=THREE.LinearFilter;t.anisotropy=4;
  t.userData.pool11Retro=true;return t;
}

// Small original prints: flat artwork, rather than an expensive scenery texture.
export function bathhousePrint(variant=0) {
  const c=document.createElement('canvas');c.width=512;c.height=768;const x=c.getContext('2d');
  const paper='#e6d7b7',ink='#49392e',water='#547e80',red='#ae5549';
  x.fillStyle=paper;x.fillRect(0,0,512,768);x.strokeStyle=ink;x.lineWidth=6;x.strokeRect(18,18,476,732);
  x.fillStyle=ink;x.font='bold 23px Arial';x.fillText('POOL 11  /  BATH HOUSE',42,66);
  x.fillStyle='#c5d1c6';x.fillRect(42,96,428,440);
  x.fillStyle=red;x.beginPath();x.arc(355,198,63,0,Math.PI*2);x.fill();
  if(variant!==1) {
    x.fillStyle=water;x.beginPath();x.moveTo(42,460);x.lineTo(257,210);x.lineTo(470,460);x.fill();
    x.fillStyle='#f1e8d5';x.beginPath();x.moveTo(201,275);x.lineTo(257,210);x.lineTo(311,274);x.lineTo(275,263);x.lineTo(253,284);x.lineTo(233,264);x.fill();
  }
  x.fillStyle=water;x.fillRect(42,460,428,76);x.strokeStyle=paper;x.lineWidth=7;
  for(let row=0;row<3;row++){x.beginPath();for(let i=0;i<=12;i++){const px=42+i*36,py=477+row*20+(i%2?6:0);i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()}
  x.fillStyle=ink;x.font='bold 53px Arial';x.fillText(['MOUNTAIN BATH','WASH & REST','BATH HOUSE'][variant],42,611,428);
  x.font='bold 23px Arial';x.fillText(['WARM WOOD / CLEAR WATER','RINSE BEFORE ENTERING','REST BETWEEN ROUNDS'][variant],44,658,425);
  x.fillStyle=red;x.fillRect(44,697,55,31);x.fillStyle=ink;x.font='bold 18px Arial';x.fillText('POOL 11',117,720);
  return canvasTexture(c);
}

export function bathBadge(number) {
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
  x.fillStyle='#ded0b1';x.fillRect(0,0,256,256);x.strokeStyle='#604c3a';x.lineWidth=7;x.strokeRect(9,9,238,238);
  x.fillStyle='#49392e';x.textAlign='center';x.font='bold 120px Arial';x.fillText(number,128,160);x.font='bold 28px Arial';x.fillText('BATH',128,213);
  return canvasTexture(c);
}

// Clone per-world materials; cached GLB templates and their source textures stay intact.
export function cedarRecolourer() {
  const cache=new Map();
  return object=>object.traverse(node=>{
    if(!node.isMesh)return;
    const convert=source=>{
      if(cache.has(source))return cache.get(source);
      const m=source.clone();m.userData.pool11RetroMaterial=true;
      if(source.map?.image) {
        const img=source.map.image,c=document.createElement('canvas');c.width=img.width;c.height=img.height;
        const x=c.getContext('2d');x.drawImage(img,0,0);const pixels=x.getImageData(0,0,c.width,c.height);
        for(let i=0;i<pixels.data.length;i+=4){const d=pixels.data,l=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255,k=.25+.9*l;d[i]=184*k;d[i+1]=146*k;d[i+2]=105*k;}
        x.putImageData(pixels,0,0);const t=source.map.clone();t.source=new THREE.Source(c);t.userData.pool11Retro=true;t.needsUpdate=true;m.map=t;m.color.set(0xffffff);
      } else m.color.set(0x9f7a55);
      if('roughness' in m)m.roughness=.85;if('metalness' in m)m.metalness=0;
      cache.set(source,m);return m;
    };
    node.material=Array.isArray(node.material)?node.material.map(convert):convert(node.material);
  });
}

export {disposeRetro as disposeBathhouse} from './pool_retro.js';
