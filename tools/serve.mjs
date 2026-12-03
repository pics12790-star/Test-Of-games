import {createServer} from 'node:http';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createStaticHandler} from './static-handler.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../dist');
const port=Number(process.env.PORT||process.argv[2]||42884);
const host=process.env.HOST||(process.env.PORT?'0.0.0.0':'127.0.0.1');
createServer(createStaticHandler(root,{development:process.argv.includes('--dev')})).listen(port,host,()=>console.log('Gamer Profile: http://'+host+':'+port+'/'));
