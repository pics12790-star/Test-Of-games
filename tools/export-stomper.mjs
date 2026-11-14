import {spawnSync} from 'node:child_process';import {resolve,dirname} from 'node:path';import {fileURLToPath} from 'node:url';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../game-sources/stomper');
const binary=process.env.GODOT_BIN||'godot';
const result=spawnSync(binary,['--no-window','--path',project,'--export','HTML5','Build/index.html'],{cwd:project,stdio:'inherit'});
if(result.error){console.error('Install Godot 3.5.3 and set GODOT_BIN to its executable. The tested Build/ export is already included for npm run build.');process.exit(1);}process.exit(result.status??1);
