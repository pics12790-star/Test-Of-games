import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {resolve,join,sep,extname} from 'node:path';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.webp':'image/webp','.avif':'image/avif','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.md':'text/plain; charset=utf-8','.txt':'text/plain; charset=utf-8'};
export function preferredEncoding(value=''){
 const values=new Map(value.split(',').map(part=>{const [name,...parameters]=part.trim().split(';');const q=parameters.find(p=>p.trim().startsWith('q='));return [name.toLowerCase(),q?Number(q.trim().slice(2)):1];}));
 return ['br','gzip'].map(name=>({name,q:values.get(name)??values.get('*')??0})).filter(e=>e.q>0).sort((a,b)=>b.q-a.q).map(e=>e.name);
}
export function createStaticHandler(root,{development=false}={}){
 root=resolve(root);
 return async(req,res)=>{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
  try{
   const url=new URL(req.url,'http://localhost'),pathname=decodeURIComponent(url.pathname);
   let file=resolve(root,'.'+pathname);
   if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end();return;}
   let original=await stat(file);if(original.isDirectory()){file=join(file,'index.html');original=await stat(file);}
   if(!original.isFile())throw Error('Not a file');
   let selected=file,info=original,encoding;
   if(!development)for(const candidate of preferredEncoding(req.headers['accept-encoding'])){
    try{const encoded=file+(candidate==='br'?'.br':'.gz'),value=await stat(encoded);if(value.isFile()&&value.mtimeMs>=original.mtimeMs){selected=encoded;info=value;encoding=candidate;break;}}catch{}
   }
   const etag=`W/"${original.size.toString(16)}-${Math.trunc(original.mtimeMs).toString(16)}"`;
   const versioned=/^[a-f0-9]{16}$/.test(url.searchParams.get('v')||'');
   const headers={'Content-Type':mime[extname(file)]||'application/octet-stream','Content-Length':info.size,'Cache-Control':development?'no-store':versioned?'public, max-age=31536000, immutable':'public, max-age=0, must-revalidate',ETag:etag,Vary:'Accept-Encoding','X-Content-Type-Options':'nosniff'};
   if(encoding)headers['Content-Encoding']=encoding;
   if(!development&&req.headers['if-none-match']===etag){delete headers['Content-Length'];res.writeHead(304,headers).end();return;}
   res.writeHead(200,headers);if(req.method==='HEAD')res.end();else createReadStream(selected).on('error',()=>res.destroy()).pipe(res);
  }catch{res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'}).end('Not found');}
 };
}
