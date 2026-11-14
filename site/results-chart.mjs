import {GAMES} from './catalog.mjs';
import {scoreSummary} from './score-policy.mjs';

export function chartRows(run){return GAMES.map((game,index)=>{const summary=scoreSummary(run,game.id);return {...game,index:index+1,...summary,value:Number.isFinite(summary.weighted)?Math.max(0,Math.min(1000,summary.weighted)):null};});}
export function radarGeometry(rows){
 const point=(i,value)=>{const angle=-Math.PI/2+i*Math.PI/3,r=192*value/1000;return {x:260+Math.cos(angle)*r,y:260+Math.sin(angle)*r};};
 const points=rows.map((r,i)=>r.value===null?null:point(i,r.value));
 const allMeasured=points.every(Boolean),segments=[];
 if(!allMeasured)for(let i=0;i<6;i++){const next=(i+1)%6;if(points[i]&&points[next])segments.push([points[i],points[next]]);}
 return {point,points,allMeasured,segments};
}
const ns='http://www.w3.org/2000/svg';
function svgNode(tag,attrs={},text){const node=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))node.setAttribute(k,String(v));if(text!==undefined)node.textContent=text;return node;}
const xy=points=>points.map(p=>`${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(' ');
const number=value=>value===null?'Not measured':String(Math.round(value));

export function renderResultsChart(container,run){
 const rows=chartRows(run),g=radarGeometry(rows),count=rows.filter(r=>r.value!==null).length;
 container.replaceChildren();
 const heading=document.createElement('div');heading.className='performance-heading';
 const title=document.createElement('h2');title.id='performance-title';title.textContent='Performance across six games';
 const note=document.createElement('p');note.textContent='Weighted scores · 0–1,000';heading.append(title,note);container.append(heading);
 const layout=document.createElement('div');layout.className='performance-layout';container.append(layout);
 const figure=document.createElement('figure');figure.className='radar-figure';layout.append(figure);
 const svg=svgNode('svg',{viewBox:'0 0 520 520',role:'img','aria-labelledby':'radar-title radar-description'});
 svg.append(svgNode('title',{id:'radar-title'},'Weighted performance across six games'),svgNode('desc',{id:'radar-description'},rows.map(r=>`${r.index}. ${r.name}: ${r.value===null?'not measured':r.value.toFixed(1)+' out of 1000'}`).join('. ')+'. Missing scores are gaps, not zero.'));
 for(const value of [200,400,600,800,1000])svg.append(svgNode('polygon',{points:xy(rows.map((_,i)=>g.point(i,value))),class:'radar-grid'}));
 rows.forEach((r,i)=>{const p=g.point(i,1000);svg.append(svgNode('line',{x1:260,y1:260,x2:p.x,y2:p.y,class:'radar-axis'+(r.value===null?' is-missing':'')}));const label=g.point(i,1170);svg.append(svgNode('text',{x:label.x,y:label.y,'text-anchor':'middle','dominant-baseline':'central',class:'radar-axis-number'},String(r.index).padStart(2,'0')));});
 for(const value of [0,500,1000]){const p=g.point(0,value);svg.append(svgNode('text',{x:p.x+9,y:p.y+5,class:'radar-scale'},String(value)));}
 if(g.allMeasured)svg.append(svgNode('polygon',{points:xy(g.points),class:'radar-area'}));
 else for(const segment of g.segments)svg.append(svgNode('polyline',{points:xy(segment),class:'radar-segment'}));
 const dots=[];rows.forEach((r,i)=>{const p=g.points[i];if(p){const dot=svgNode('circle',{cx:p.x,cy:p.y,r:4,class:'radar-point'});svg.append(dot);dots[i]=dot;}});
 figure.append(svg);const caption=document.createElement('figcaption');caption.textContent=count===6?'All six games measured. Each axis uses its own scoring rules.':`${count} of 6 games measured. Missing axes stay open; they do not count as zero.`;figure.append(caption);
 const side=document.createElement('div');side.className='performance-scores';layout.append(side);
 const list=document.createElement('ol');list.className='radar-legend';list.setAttribute('aria-label','Weighted score by game');side.append(list);
 const detail=document.createElement('p');detail.className='radar-detail';detail.setAttribute('aria-live','polite');detail.textContent='Select a game to compare its first, latest and best scores.';
 const buttons=[];
 const select=index=>{const r=rows[index];buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));dots.forEach((dot,i)=>{if(dot){dot.classList.toggle('is-selected',i===index);dot.setAttribute('r',i===index?'7':'4');}});detail.textContent=r.value===null?`${r.name}: not measured. No eligible score is available for this game.`:`${r.name} · First ${number(r.first)} · Latest ${number(r.latest)} · Best ${number(r.best)} · ${r.eligibleAttempts} comparable ${r.eligibleAttempts===1?'attempt':'attempts'}${r.excludedAttempts?` · ${r.excludedAttempts} excluded or unmeasured`:''}.`;};
 rows.forEach((r,i)=>{const li=document.createElement('li'),button=document.createElement('button');button.type='button';button.className='radar-game';button.setAttribute('aria-pressed','false');const index=document.createElement('span');index.className='radar-index';index.textContent=String(r.index).padStart(2,'0');const name=document.createElement('span');name.className='radar-name';name.textContent=r.name;const genre=document.createElement('small');genre.textContent=r.genre;name.append(genre);const score=document.createElement('span');score.className='radar-value'+(r.value===null?' is-missing':'');score.textContent=number(r.value);button.append(index,name,score);button.onclick=()=>select(i);button.onfocus=()=>select(i);buttons.push(button);li.append(button);list.append(li);});side.append(detail);
 const explanation=document.createElement('p');explanation.className='performance-note';explanation.textContent='Replays contribute to the weighted score and can lower it. These scores describe performance in this run, not a preferred genre or an enjoyment rating.';container.append(explanation);
}
