const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const groups=['Overview','Games','Audio','Assets','Fonts','Libraries and index'];
const githubMark='<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#20242b"/><path fill="#fff" d="M13 20 12 10l9 5h6l9-5-1 10c3 3 3 8 0 11-2 2-5 3-8 3v9h-6v-9c-4 0-7-1-9-4-3-3-2-7 1-10Z"/><path d="M21 37c-8 3-9-6-13-5" fill="none" stroke="#fff" stroke-width="3"/></svg>';

export async function mountDesktopLinks({openWindow,icon}){
 const desktop=document.querySelector('.desktop-icons');
 let config={};try{const r=await fetch(new URL('./public-config.json',import.meta.url));if(r.ok)config=await r.json();}catch{}
 let repo;
 try{const u=new URL(config.githubRepoUrl);if(u.protocol==='https:'&&u.hostname==='github.com'&&!u.username&&!u.password&&!u.port)repo=u.href;}catch{}
 function shortcut(label,mark,action){const b=el('button','desktop-shortcut resource-shortcut');b.type='button';b.dataset.resource=label.toLowerCase();const art=el('span','resource-icon');art.innerHTML=mark;b.append(art,el('span','',label));b.onclick=action;desktop.append(b);}
 shortcut('GitHub',githubMark,()=>{
  if(repo){window.open(repo,'_blank','noopener,noreferrer');return;}
  const note=el('article','simple-note');note.append(el('h1','','GitHub shortcut'),el('p','','The repository link has not been set yet.'),el('p','','Add GITHUB_REPO_URL=https://github.com/your-name/your-repo to .env, then run npm run build. You can also set it in your hosting provider’s environment variables and redeploy.'));
  openWindow('github-setup','GitHub',note,{width:560,height:340,x:300,y:140});
 });
 shortcut('Licenses',icon('folder'),openLicenses);
 async function openLicenses(){
  const root=el('div','curio-explorer license-explorer');
  const top=el('div','curio-explorer-top'),crumb=el('div','curio-address-path');crumb.innerHTML=icon('folder');crumb.append(el('span','','Desktop'),el('span','','›'),el('strong','','Licenses'));
  const search=el('input','curio-folder-search');search.type='search';search.placeholder='Search licenses';search.setAttribute('aria-label','Search licenses');top.append(crumb,search);
  const note=el('p','license-note','Bundled license texts and credits. Individual assets retain their own terms; unresolved permissions are listed in Third-party notices.');
  const body=el('div','curio-explorer-body'),nav=el('nav','curio-explorer-sidebar');nav.setAttribute('aria-label','License categories');const main=el('section','curio-files-main'),list=el('div','license-file-list');main.append(list);body.append(nav,main);
  const footer=el('footer','curio-app-status','Loading bundled notices…');footer.setAttribute('role','status');root.append(top,note,body,footer);
  openWindow('licenses','Licenses',root,{width:960,height:620,x:200,y:70});
  let documents=[],active='Overview';
  function render(){
   list.replaceChildren();nav.querySelectorAll('button').forEach(b=>{const on=b.textContent===active;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on));});
   const rows=documents.filter(d=>d.group===active&&d.name.toLowerCase().includes(search.value.toLowerCase()));
   list.append(el('h1','license-group-title',active));
   for(const d of rows){const b=el('button','license-file');b.type='button';const art=el('span');art.innerHTML=icon('archive');const label=el('span');label.append(el('strong','',d.name),el('small','','Open full notice'));b.append(art,label);b.onclick=()=>openDocument(d);list.append(b);}
   if(!rows.length)list.append(el('p','curio-empty','No notices match this search.'));
   footer.textContent=rows.length+' documents · Read-only originals';
  }
  for(const name of groups){const b=el('button','',name);b.type='button';b.onclick=()=>{active=name;render();};nav.append(b);}
  search.oninput=render;
  try{const r=await fetch(new URL('./licenses-manifest.json',import.meta.url));if(!r.ok)throw Error('Missing notices');documents=(await r.json()).documents;render();}
  catch{list.append(el('p','curio-empty','Could not load the notices. Close and reopen this folder to retry.'));footer.textContent='Notices unavailable';}
 }
 async function openDocument(doc){
  const url=new URL('../'+doc.path,import.meta.url),root=el('article','license-document');
  const toolbar=el('div','license-document-toolbar');toolbar.append(el('strong','',doc.name));
  const download=el('a','','Download original');download.href=url.href;download.download=doc.name;toolbar.append(download);
  const text=el('pre','license-document-text','Loading notice…');root.append(toolbar,text);
  openWindow('license-'+doc.path.replace(/\W/g,'-'),doc.name+' — License notice',root,{width:830,height:610,x:300,y:95});
  try{const r=await fetch(url);if(!r.ok)throw Error('Missing notice');text.textContent=await r.text();}
  catch{text.textContent='Could not load this notice. Close and reopen it to retry, or use Download original.';}
 }
}
