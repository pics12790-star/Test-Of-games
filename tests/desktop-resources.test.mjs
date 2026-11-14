import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {publicDesktopConfig,buildPublicDesktop} from '../tools/public-desktop.mjs';

test('desktop configuration permits only public GitHub URLs and never exports secrets',()=>{
 assert.deepEqual(publicDesktopConfig({GITHUB_REPO_URL:' https://github.com/example/game ',PRIVATE_KEY:'secret'}),{githubRepoUrl:'https://github.com/example/game'});
 assert.deepEqual(publicDesktopConfig({}),{githubRepoUrl:'https://github.com/spiderkd/Test-Of-games'});
 for(const value of ['javascript:alert(1)','https://github.com.attacker.test/repo','http://github.com/a/b','https://user:pass@github.com/a/b'])assert.throws(()=>publicDesktopConfig({GITHUB_REPO_URL:value}));
});
test('desktop build reads .env, honors hosting overrides, and indexes every retained notice',async()=>{
 const root=await mkdtemp(join(tmpdir(),'desktop-resources-'));
 try{
  const out=join(root,'dist');await mkdir(join(out,'desktop'),{recursive:true});await mkdir(join(root,'LICENSES'));
  for(const name of ['FPS-Audio-Credits.md','STOMPER-MIT.txt','Lora-OFL.txt','WinBox-Apache-2.0.txt'])await writeFile(join(root,'LICENSES',name),'Original notice');
  await writeFile(join(root,'.env'),'GITHUB_REPO_URL="https://github.com/example/from-env"\nPRIVATE_TOKEN=do-not-export\n');
  await buildPublicDesktop(root,out,{});
  assert.deepEqual(JSON.parse(await readFile(join(out,'desktop/public-config.json'),'utf8')),{githubRepoUrl:'https://github.com/example/from-env'});
  await buildPublicDesktop(root,out,{GITHUB_REPO_URL:'https://github.com/example/hosted'});
  assert.deepEqual(JSON.parse(await readFile(join(out,'desktop/public-config.json'),'utf8')),{githubRepoUrl:'https://github.com/example/hosted'});
  const {documents}=JSON.parse(await readFile(join(out,'desktop/licenses-manifest.json'),'utf8'));
  assert.equal(documents.length,7);assert.equal(documents.find(d=>d.name==='FPS-Audio-Credits.md').group,'Audio');
  assert.equal(documents.find(d=>d.name==='STOMPER-MIT.txt').group,'Games');
 }finally{await rm(root,{recursive:true,force:true});}
});
