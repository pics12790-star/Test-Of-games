import * as THREE from 'three';

function canvasTexture(c) {
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;t.magFilter=THREE.LinearFilter;t.anisotropy=4;
  t.userData.pool11Retro=true;return t;
}

// Original flat-print artwork, made locally for the fictional POOL 11 club.
export function sportsPoster(variant=0) {
  const c=document.createElement('canvas');c.width=512;c.height=768;const x=c.getContext('2d');
  const cream='#f2e5c9',teal='#318c8c',ink='#153f4b',gold='#d7a63f';
  x.fillStyle=cream;x.fillRect(0,0,512,768);x.strokeStyle=ink;x.lineWidth=7;x.strokeRect(18,18,476,732);
  x.fillStyle=ink;x.font='bold 23px Arial';x.fillText('POOL 11  /  SPORTS CLUB',44,66);
  x.fillStyle=teal;x.fillRect(42,96,428,440);
  x.fillStyle=gold;x.beginPath();x.arc(367,200,71,0,Math.PI*2);x.fill();
  if(variant===1) {
    // Starting blocks and sweeping lane ribbons.
    for(let i=0;i<4;i++){x.fillStyle=i%2?cream:ink;x.beginPath();x.moveTo(54+i*89,515);x.lineTo(156+i*65,255);x.lineTo(187+i*65,255);x.lineTo(92+i*89,515);x.fill()}
    x.fillStyle=cream;x.fillRect(89,225,250,16);
  } else if(variant===2) {
    // A diving silhouette with simple shapes, rather than an imported illustration.
    x.strokeStyle=cream;x.lineWidth=29;x.lineCap='round';x.beginPath();x.moveTo(135,251);x.lineTo(229,318);x.lineTo(348,363);x.moveTo(229,318);x.lineTo(335,255);x.stroke();
    x.fillStyle=ink;x.beginPath();x.arc(142,239,28,0,Math.PI*2);x.fill();
    x.fillStyle=gold;x.fillRect(42,460,428,14);
  } else {
    // A swimmer and three broad water strokes.
    x.fillStyle=ink;x.beginPath();x.arc(196,286,32,0,Math.PI*2);x.fill();
    x.strokeStyle=cream;x.lineWidth=29;x.lineCap='round';x.beginPath();x.moveTo(133,366);x.lineTo(260,313);x.lineTo(344,249);x.stroke();
  }
  x.strokeStyle=cream;x.lineWidth=10;
  for(let row=0;row<3;row++){x.beginPath();for(let i=0;i<=8;i++){const px=42+i*54,py=465+row*25+(i%2?10:0);i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()}
  x.fillStyle=ink;x.font='900 61px "Arial Black",Arial';x.fillText(['SWIM CLUB','CLUB MEET','TAKE A DIP'][variant],42,611);
  x.font='bold 28px Arial';x.fillText(['FIND YOUR OWN PACE','SPRINT  /  25 METRES','MAKE EVERY LAP COUNT'][variant],44,657);
  x.fillStyle=gold;x.fillRect(44,691,278,12);x.fillStyle=ink;x.font='bold 20px Arial';x.fillText('LANES OPEN DAILY',44,735);
  return canvasTexture(c);
}

export function laneBadge(number) {
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
  x.fillStyle='#d5a640';x.fillRect(0,0,256,256);x.strokeStyle='#173f49';x.lineWidth=8;x.strokeRect(9,9,238,238);
  x.fillStyle='#173f49';x.textAlign='center';x.font='900 122px "Arial Black",Arial';x.fillText(number,128,161);x.font='bold 29px Arial';x.fillText('DECK',128,215);
  return canvasTexture(c);
}

export function disposeRetro(root) {
  const mats=new Set(),textures=new Set();
  root.traverse(o=>{for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[])if(m.userData.pool11RetroMaterial)mats.add(m)});
  for(const m of mats){if(m.map?.userData.pool11Retro)textures.add(m.map);m.dispose()}
  for(const t of textures)t.dispose();
}
