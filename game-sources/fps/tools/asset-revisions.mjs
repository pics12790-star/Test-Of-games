import { readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
export async function updateAssetRevisions(publicRoot) {
  const revisions = {};
  async function visit(relative) {
    for (const entry of (await readdir(join(publicRoot, relative), { withFileTypes:true })).sort((a,b)=>a.name.localeCompare(b.name))) {
      const path = relative + '/' + entry.name;
      if (entry.isDirectory()) await visit(path);
      else if (entry.isFile()) revisions[path] = createHash('sha256').update(await readFile(join(publicRoot, path))).digest('hex').slice(0,12);
    }
  }
  await visit('models'); await visit('audio'); await visit('img');
  await writeFile(join(publicRoot, 'js/data/assetver.js'),
    'export const ASSET_REV = Object.freeze(' + JSON.stringify(revisions) + ');\nexport const revDe = path => ASSET_REV[path];\n');
}
