import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,writeFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {createStaticHandler,preferredEncoding} from '../tools/static-handler.mjs';
import {compressTextTree} from '../tools/wire-build.mjs';
test('compression honours encoding preferences and explicit exclusions',()=>{
 assert.deepEqual(preferredEncoding('gzip;q=1, br;q=0'),['gzip']);
 assert.deepEqual(preferredEncoding('gzip, br'),['br','gzip']);
 assert.deepEqual(preferredEncoding('identity'),[]);
});
test('production serves compressed text, immutable versioned assets and conditional 304s',async()=>{
 const root=await mkdtemp(join(tmpdir(),'wire-http-'));
 const text='const message="canvas cache test";\n'.repeat(80);await writeFile(join(root,'app.js'),text);await compressTextTree(root);
 const server=createServer(createStaticHandler(root));await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const url='http://127.0.0.1:'+server.address().port+'/app.js?v=abcdef1234567890';
  const first=await fetch(url,{headers:{'accept-encoding':'br'}});assert.equal(await first.text(),text);assert.equal(first.headers.get('content-encoding'),'br');
  assert.match(first.headers.get('cache-control'),/immutable/);assert.equal(first.headers.get('vary'),'Accept-Encoding');
  const unchanged=await fetch(url,{headers:{'if-none-match':first.headers.get('etag')}});assert.equal(unchanged.status,304);
  const ordinary=await fetch(url.split('?')[0],{headers:{'accept-encoding':'gzip'}});assert.equal(ordinary.headers.get('content-encoding'),'gzip');assert.match(ordinary.headers.get('cache-control'),/must-revalidate/);
  const head=await fetch(url,{method:'HEAD',headers:{'accept-encoding':'br'}});assert.equal(head.status,200);assert.equal(Number(head.headers.get('content-length')),(await stat(join(root,'app.js.br'))).size);
  const denied=await fetch(url,{method:'POST'});assert.equal(denied.status,405);
 }finally{await new Promise(resolve=>server.close(resolve));if(!resolve(root).startsWith(resolve(tmpdir())+sep))throw Error('Unsafe temporary cleanup');await rm(root,{recursive:true,force:true});}
});
