// Offline only: the browser still uses local GLTFLoader and requires no packages.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const sharp = (await import(process.env.FPS_SHARP_MODULE || 'sharp')).default;
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const originalRoot = resolve(process.argv[2] || join(root, 'source-assets/models'));
const outputRoot = join(root, 'public/models');
const files = ['ak','awp','knife','m4','mp5','pistol','scar','shotgun'].map(id => `animated/${id}.glb`)
  .concat(['props/bath_stool_bucket.glb','props/shoji_screen.glb','fparms/wrad-arms.glb']);
const hash = data => createHash('sha256').update(data).digest('hex');
const align = n => Math.ceil(n / 4) * 4;
const report = { mode: 'lossless WebP; original dimensions; geometry and animation bytes preserved', assets: [] };
function parse(data) {
  assert.equal(data.readUInt32LE(0), 0x46546c67);
  assert.equal(data.readUInt32LE(4), 2);
  assert.equal(data.readUInt32LE(8), data.length);
  const jsonLength = data.readUInt32LE(12);
  assert.equal(data.readUInt32LE(16), 0x4e4f534a);
  assert.equal(data.readUInt32LE(24 + jsonLength), 0x004e4942);
  const json = JSON.parse(data.subarray(20, 20 + jsonLength).toString());
  assert.equal(json.buffers.length, 1);
  assert(!json.buffers[0].uri);
  return { json, bin: data.subarray(28 + jsonLength) };
}
for (const file of files) {
  const data = await readFile(join(originalRoot, file));
  const { json, bin } = parse(data);
  const originalJson = structuredClone(json);
  const replacements = new Map();
  const imageMetrics = [];
  for (let index = 0; index < (json.images || []).length; index++) {
    const image = json.images[index];
    if (image.bufferView === undefined || image.mimeType === 'image/webp') continue;
    const view = json.bufferViews[image.bufferView];
    const original = bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
    // Lossless and exact preserve RGB under transparent pixels as well as alpha.
    const encoded = await sharp(original).webp({ lossless: true, effort: 6, exact: true }).toBuffer();
    if (encoded.length >= original.length) continue;
    const before = await sharp(original).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const after = await sharp(encoded).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual(after.info, before.info, `Image dimensions/channels changed: ${file} #${index}`);
    assert(before.data.equals(after.data), `Image pixels changed: ${file} #${index}`);
    replacements.set(image.bufferView, encoded);
    image.mimeType = 'image/webp';
    // WebP is an existing local-loader dependency (characters already use it).
    for (const texture of json.textures || []) if (texture.source === index) {
      texture.extensions = { ...texture.extensions, EXT_texture_webp: { source: index } };
      delete texture.source;
    }
    imageMetrics.push({ index, before: original.length, after: encoded.length, decodedSHA256: hash(before.data) });
  }
  if (replacements.size) {
    json.extensionsUsed = [...new Set([...(json.extensionsUsed || []), 'EXT_texture_webp'])];
    json.extensionsRequired = [...new Set([...(json.extensionsRequired || []), 'EXT_texture_webp'])];
  }
  let length = 0;
  const chunks = [];
  for (let index = 0; index < json.bufferViews.length; index++) {
    const view = json.bufferViews[index];
    const bytes = replacements.get(index) || bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
    view.byteOffset = length;
    view.byteLength = bytes.length;
    const padded = Buffer.alloc(align(bytes.length)); bytes.copy(padded);
    chunks.push(padded); length += padded.length;
  }
  json.buffers[0].byteLength = length;
  const jsonBytes = Buffer.from(JSON.stringify(json));
  const jsonChunk = Buffer.alloc(align(jsonBytes.length), 0x20); jsonBytes.copy(jsonChunk);
  const output = Buffer.alloc(28 + jsonChunk.length + length);
  output.writeUInt32LE(0x46546c67, 0); output.writeUInt32LE(2, 4); output.writeUInt32LE(output.length, 8);
  output.writeUInt32LE(jsonChunk.length, 12); output.writeUInt32LE(0x4e4f534a, 16); jsonChunk.copy(output, 20);
  output.writeUInt32LE(length, 20 + jsonChunk.length); output.writeUInt32LE(0x004e4942, 24 + jsonChunk.length);
  Buffer.concat(chunks).copy(output, 28 + jsonChunk.length);
  const verified = parse(output);
  for (const key of ['asset','accessors','animations','skins','meshes','materials','nodes','scenes','scene']) {
    assert.deepEqual(verified.json[key], originalJson[key], `Model structure changed: ${file} ${key}`);
  }
  for (let index = 0; index < verified.json.bufferViews.length; index++) {
    if (replacements.has(index)) continue;
    const originalView = originalJson.bufferViews[index];
    const view = verified.json.bufferViews[index];
    assert(bin.subarray(originalView.byteOffset || 0, (originalView.byteOffset || 0) + originalView.byteLength)
      .equals(verified.bin.subarray(view.byteOffset, view.byteOffset + view.byteLength)), `Non-image data changed: ${file} #${index}`);
  }
  await mkdir(dirname(join(outputRoot, file)), { recursive: true });
  await writeFile(join(outputRoot, file), output);
  report.assets.push({ file, before: data.length, after: output.length, originalSHA256: hash(data), optimizedSHA256: hash(output), images: imageMetrics });
  console.log(`${file}: ${(data.length/1048576).toFixed(2)} -> ${(output.length/1048576).toFixed(2)} MiB`);
}
report.before = report.assets.reduce((n,a) => n+a.before, 0);
report.after = report.assets.reduce((n,a) => n+a.after, 0);
await writeFile(join(root, 'asset-optimization-report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`Total: ${(report.before/1048576).toFixed(2)} -> ${(report.after/1048576).toFixed(2)} MiB (${(100*(1-report.after/report.before)).toFixed(1)}% smaller)`);
