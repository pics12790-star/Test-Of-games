import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
const sharp = (await import(process.env.FPS_SHARP_MODULE || 'sharp')).default;
const root = resolve(process.argv[2] || 'public/models');
async function visit(folder) {
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) { await visit(path); continue; }
    if (!entry.name.endsWith('.glb')) continue;
    const data = await readFile(path);
    const jsonLength = data.readUInt32LE(12);
    const json = JSON.parse(data.subarray(20, 20 + jsonLength).toString());
    const bin = data.subarray(28 + jsonLength);
    const images = [];
    for (const image of json.images || []) {
      if (image.bufferView === undefined) continue;
      const view = json.bufferViews[image.bufferView];
      const meta = await sharp(bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength)).metadata();
      images.push({ name: image.name, width: meta.width, height: meta.height, format: meta.format, KiB: Math.round(view.byteLength / 1024) });
    }
    console.log(JSON.stringify({ file: path.slice(root.length + 1), MiB: +(data.length / 1048576).toFixed(3), vertices: (json.meshes || []).reduce((n,m) => n+m.primitives.reduce((n,p) => n+(json.accessors[p.attributes.POSITION]?.count || 0),0),0), animations: json.animations?.length || 0, images }));
  }
}
await visit(root);
