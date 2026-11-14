import {readFile,stat} from 'node:fs/promises';import {execFileSync} from 'node:child_process';import {resolve,dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
const findings=[];let bytes=0,max={bytes:0,path:''};
for(const file of files){const path=join(root,file),info=await stat(path);bytes+=info.size;if(info.size>max.bytes)max={bytes:info.size,path:file};if(info.size>=100*1024*1024)findings.push({file,issue:'Exceeds ordinary GitHub file limit'});
 if(/(?:^|\/)(?:node_modules|dist|\.cache|\.npm-cache|\.import|music_data|backups|_backups)(?:\/|$)/.test(file))findings.push({file,issue:'Generated/cache/backup file in publish set'});
 if(/\.(?:mjs|js|ts|gd|cfg)$/.test(file)){const text=await readFile(path,'utf8');if(/[Kk]:[\\/]|C:[\\/]Users[\\/]/.test(text))findings.push({file,issue:'Machine-specific runtime/build path'});}
 if(/\.(?:mjs|js|ts|gd|json|cfg|ya?ml|txt|md)$/.test(file)&&info.size<2e6){const text=await readFile(path,'utf8');if(/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\bAKIA[A-Z0-9]{16}\b|\bgh[pousr]_[A-Za-z0-9]{30,}\b/.test(text))findings.push({file,issue:'Potential credential; manual review required'});}
}
for(const required of ['game-sources/stomper/Build/index.wasm','game-sources/stomper/Build/index.pck','game-sources/stomper/export_presets.cfg','package-lock.json'])if(!files.includes(required))findings.push({file:required,issue:'Required portable-build file is ignored or absent'});
console.log(JSON.stringify({files:files.length,sourceBytes:bytes,largest:max,findings},null,2));if(findings.length)process.exitCode=1;
