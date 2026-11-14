// ============================================================================
// PISCINA DA TRETA — homenagem ao piscina_treta do CS 1.6.
//
// POR QUE ESTE ARQUIVO VOLTOU (31/07)
// A versão temática "Piscinão de Ramos" (1.887 linhas, agora em map_piscinao_ramos.js)
// foi reprovada pelo dono depois de jogar: "é o pior mapa de todos. Muito poluído,
// não dá pra entender nada, a água está feia, o mapa está feio... tudo em volta e
// as coisas no meio do mapa estão tudo confuso". Decisão dele: voltar para a
// piscina anterior, sem tema.
//
// Este é o mapa original (commit 7871a7b): um salão FECHADO de piscina azulejado —
// paredes de azulejo branco com faixa azul-marinho, piso branco, uma piscina funda
// e ciano que domina a sala, armários de metal como cobertura, espreguiçadeiras,
// trampolim, boxes de chuveiro e uma clarabóia. Compacto, legível, um material por
// superfície. É exatamente o que a régua nova pede (BAR-CONSISTENCIA §2/§3):
// consistência e leitura de espaço acima de riqueza visual.
//
// A versão do Piscinão NÃO foi apagada — está em map_piscinao_ramos.js, fora do
// registro de mapas. Se um dia for refeita com o espaço de jogo limpo, é só
// registrar de volta em maps.js.
// ============================================================================
// piscina_treta homage — the classic CS 1.6 "full weapons" map, rebuilt from the
// real map: a COMPACT INDOOR tiled swimming-pool hall. White-tile walls with a
// navy accent band, white-tile floor, a big recessed cyan pool that dominates the
// room, banks of metal lockers as cover, blue lounge chairs, a white diving board,
// shower stalls, a glass skylight roof — and rows of weapons on the deck.
// Same buildWorld contract as map.js.
import * as THREE from 'three';
import {bathhousePrint,bathBadge,cedarRecolourer,disposeBathhouse} from './pool_bathhouse.js';
import { superficieGrafitavel } from './graffiti_surface.js';
import { setMapSky } from './map_sky.js';
import { createWater } from './water.js';
import { aplicaSombraSol } from './mapquality.js';
import { hasProp, placeProp } from './mapprops.js';

/* Mobiliário Mint (procedência em public/models/props/FONTE.md). Sem o GLB (node, falha de
   rede ou ?piscinaProps=0) as caixas de sempre continuam; o colisor nunca muda. */
export const PISCINA_PROPS = ['piscina_armarios', 'piscina_banco', 'piscina_espreguicadeira', 'piscina_escada', 'shoji_screen', 'bath_stool_bucket'];

const HALF_X = 17, HALF_Z = 25;   // interior half-extents (walls sit just outside)
const WALL_H = 7, CEIL = 7;
const SERVICE = { minX: -21, maxX: -17, minZ: -15, maxZ: 15, axisX: -19 };
const EAST_SERVICE = { minX: 17, maxX: 21, minZ: -15, maxZ: 15, axisX: 19 };
const SIDE_CORRIDORS = [SERVICE, EAST_SERVICE];
const SIDE_PORTALS = [-11, 0, 11];
const SPAWN_WALL_Z = 15;
const SPAWN_PORTALS = [-12, 0, 12];

export function piscinaTrimLayout({ coplanar = false } = {}) {
  return {
    minimumGap: 0.04,
    portal: {
      halfWidth: 1.5,
      height: 3.1,
      wallDepth: 0.6,
      jamb: { width: 0.12, height: 3.1, depth: coplanar ? 0.68 : 0.8, offset: coplanar ? 1.56 : 1.52, bottom: 0 },
      header: { width: 3.24, height: 0.12, depth: coplanar ? 0.68 : 0.8, bottom: coplanar ? 3.1 : 3.06 },
    },
    band: { thickness: coplanar ? 0.12 : 0.06, height: 0.6, decalOffset: 0.08 },
    render: { collide: false, castShadow: false },
  };
}

/* A antiga pilha importava `map_uv.js`, que não existe na main. Mantemos a régua
   métrica somente neste mapa para o PR continuar isolado, sem reintroduzir helper
   ou material compartilhado. */
function poolGeometryFactories(cache = new Map(), texelTarget = 128) {
  const metric = (material) => {
    const map = material?.map;
    if (!map?.image?.width) return null;
    const repeats = (wrap) => wrap === THREE.RepeatWrapping || wrap === THREE.MirroredRepeatWrapping;
    if (!repeats(map.wrapS) || !repeats(map.wrapT)) return null;
    return {
      u: (map.image.width * (map.repeat?.x || 1)) / texelTarget,
      v: ((map.image.height || map.image.width) * (map.repeat?.y || 1)) / texelTarget,
      elevation: Boolean(material.userData?.uvElevacao),
    };
  };
  const key = (m) => m ? `${m.u.toFixed(4)}:${m.v.toFixed(4)}:${m.elevation ? 'e' : 't'}` : '0';
  const scaleFaces = (geometry, pairs, m) => {
    const uv = geometry.attributes?.uv;
    if (!m || !uv) return geometry;
    for (let face = 0; face < pairs.length; face++) {
      const [spanU, spanV] = pairs[face];
      for (let i = face * 4; i < face * 4 + 4 && i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * spanU / m.u, m.elevation ? uv.getY(i) : uv.getY(i) * spanV / m.v);
      }
    }
    uv.needsUpdate = true;
    return geometry;
  };
  const box = (w, h, d, material) => {
    const m = metric(material), id = `b:${w}:${h}:${d}:${key(m)}`;
    if (!cache.has(id)) cache.set(id, scaleFaces(new THREE.BoxGeometry(w, h, d), [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], m));
    return cache.get(id);
  };
  const plano = (w, h, material) => {
    const m = metric(material), id = `p:${w}:${h}:${key(m)}`;
    if (!cache.has(id)) cache.set(id, scaleFaces(new THREE.PlaneGeometry(w, h), [[w, h]], m));
    return cache.get(id);
  };
  const cilindro = (r, h, segments, material) => {
    const m = metric(material), id = `c:${r}:${h}:${segments}:${key(m)}`;
    if (!cache.has(id)) {
      const geometry = new THREE.CylinderGeometry(r, r, h, segments);
      const uv = geometry.attributes?.uv;
      if (m && uv) {
        const trunk = (segments + 1) * 2;
        const scaleU = 2 * Math.PI * r / m.u, scaleV = h / m.v, scaleTop = 2 * r / m.u;
        for (let i = 0; i < uv.count; i++) {
          if (i < trunk) uv.setXY(i, uv.getX(i) * scaleU, m.elevation ? uv.getY(i) : uv.getY(i) * scaleV);
          else uv.setXY(i, .5 + (uv.getX(i) - .5) * scaleTop, .5 + (uv.getY(i) - .5) * scaleTop);
        }
        uv.needsUpdate = true;
      }
      cache.set(id, geometry);
    }
    return cache.get(id);
  };
  return { box, plano, cilindro };
}

/* ---------- inline procedural tile textures ---------- */
function mkTex(c, rx = 1, rz = 1, clamp = false) {
  const t = new THREE.CanvasTexture(c);
  let query;
  try { query = new URLSearchParams(location.search); } catch (e) { query = new URLSearchParams(''); }
  t.anisotropy = query.get('texel') === '0' ? 1 : query.get('q') === 'low' ? 4 : 8;
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter;
  t.userData.pool11Retro = true;
  t.wrapS = t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.repeat.set(rx, rz);
  return t;
}
function tileTex(base, line, n, rx, rz) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 128, 128);
  x.strokeStyle = line; x.lineWidth = 1.1;
  const s = 128 / n;
  for (let i = 0; i <= n; i++) {
    x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, 128); x.stroke();
    x.beginPath(); x.moveTo(0, i * s); x.lineTo(128, i * s); x.stroke();
  }
  for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(120,140,160,${Math.random() * 0.05})`; x.fillRect(Math.random() * 128, Math.random() * 128, 4, 4); }
  return mkTex(c, rx, rz);
}
function woodTex() {
  const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
  x.fillStyle='#886747';x.fillRect(0,0,128,128);
  for(let i=0;i<32;i++){x.fillStyle=i%3?'rgba(47,30,16,.08)':'rgba(233,203,160,.12)';x.fillRect((i*37)%128,0,1,128)}
  x.fillStyle='#624a34';x.fillRect(0,0,2,128);return mkTex(c);
}
function lockerTex(base = '#ac8c65', dark = '#62503d') {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#74573c'); g.addColorStop(0.08, base);
  g.addColorStop(0.52, '#c4a67d'); g.addColorStop(0.92, base); g.addColorStop(1, '#6f5239');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = dark; x.lineWidth = 6; x.strokeRect(7, 5, 242, 246);
  x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 2; x.strokeRect(14, 12, 228, 232);
  x.fillStyle = dark;
  for (const y of [42, 50, 58, 66]) x.fillRect(58, y, 140, 5);
  x.fillRect(204, 116, 13, 48); x.fillRect(197, 134, 27, 7);
  x.fillStyle = 'rgba(42,55,63,.28)'; x.fillRect(17, 205, 222, 24);
  for (let i = 0; i < 34; i++) {
    const px = (i * 73 + 19) % 238 + 9, py = (i * 47 + 31) % 224 + 10;
    x.fillStyle = `rgba(45,59,68,${0.035 + (i % 4) * 0.012})`;
    x.fillRect(px, py, 2 + (i % 7), 1);
  }
  return mkTex(c, 1, 1);
}
function utilityTex(base, seam, accent) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  x.fillStyle = accent; x.fillRect(0, 194, 256, 62);
  x.strokeStyle = seam; x.lineWidth = 3;
  for (let p = 0; p <= 256; p += 64) { x.beginPath(); x.moveTo(p, 0); x.lineTo(p, 256); x.stroke(); }
  for (let p = 0; p <= 256; p += 48) { x.beginPath(); x.moveTo(0, p); x.lineTo(256, p); x.stroke(); }
  for (let i = 0; i < 48; i++) {
    const px = (i * 91 + 23) % 256, py = (i * 53 + 11) % 256;
    x.fillStyle = `rgba(20,30,34,${0.025 + (i % 5) * 0.012})`; x.fillRect(px, py, 10 + i % 18, 2);
  }
  return mkTex(c, 1.25, 1.25);
}
function signTexture(bg, fg, title, sub) {
  if(bg==='#1b3566'||bg==='#e8eff0'||bg==='#263f52'){bg='#e8dbc1';fg='#49392e';}
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 512, 128);
  x.strokeStyle = fg; x.lineWidth = 4; x.strokeRect(6, 6, 500, 116);
  x.fillStyle='#94704e';x.fillRect(18,109,476,6);
  x.textAlign = 'center'; x.fillStyle = fg;
  x.font = 'bold 44px "Arial Black",Impact,sans-serif'; x.fillText(title, 256, 60);
  if (sub) { x.font = 'bold 20px Arial,sans-serif'; x.fillText(sub, 256, 96); }
  return mkTex(c, 1, 1, true);
}

export function buildPoolDay(scene, T) {
  const colliders = [];
  const occluders = [];
  const pickups = [];
  const root = new THREE.Group();
  const trimLayout = piscinaTrimLayout();
  /* O mutante existe só para a régua Node: mantém a declaração boa acima, mas devolve
     a geometria antiga ao MESMO caminho que chama addBox. Assim a contraprova pega uma
     regressão de construção mesmo quando alguém deixa piscinaTrimLayout() intacto. */
  const trimConstructionMutant = globalThis.process?.env?.PISCINA_TRIM_MUTANT || null;
  const trimConstructionLayout = piscinaTrimLayout({ coplanar: trimConstructionMutant === 'coplanar' });
  const trimEvidence = [];
  const trimReferenceEvidence = [];
  scene.add(root);

  const lam = (opts) => { const m=new THREE.MeshLambertMaterial(opts);m.userData.pool11RetroMaterial=true;return m; };
  /* UV em metros: densidade de texel pelo tamanho no mundo. */
  const { box: geoBox, plano: geoPlano, cilindro: geoCil } = poolGeometryFactories();
  function addBox(w, h, d, mat, x, y, z, opts = {}) {
    const m = new THREE.Mesh(geoBox(w, h, d, mat), mat);
    m.position.set(x, y + h / 2, z);
    m.castShadow = opts.cast !== false; m.receiveShadow = true;
    if (opts.ry) m.rotation.y = opts.ry;
    if (opts.rx) m.rotation.x = opts.rx;
    if (opts.rz) m.rotation.z = opts.rz;
    m.userData.piscinaStaticBox = true;
    root.add(m);
    if (opts.collide !== false) {
      const pad = opts.pad || 0;
      const ex = (opts.ry || opts.rz) ? Math.max(w, d) / 2 : w / 2;
      const ez = (opts.ry || opts.rz) ? Math.max(w, d) / 2 : d / 2;
      colliders.push({ minX: x - ex - pad, maxX: x + ex + pad, minY: y, maxY: y + h, minZ: z - ez - pad, maxZ: z + ez + pad });
      if (mat.colorWrite !== false) occluders.push(m);
    } else if ((opts.bala || opts.occlude === true) && mat.colorWrite !== false) occluders.push(m);   // visível dentro de colisor alheio: a bala para nele (BUG-54)
    return m;
  }

  function actualBox(id, m) {
    const p = m.geometry.parameters;
    return {
      id, w: p.width, h: p.height, d: p.depth,
      x: m.position.x, y: m.position.y - p.height / 2, z: m.position.z,
    };
  }

  function addTrimBox(id, w, h, d, x, y, z) {
    const before = colliders.length;
    const m = addBox(w, h, d, MAT.navy, x, y, z,
      { collide: trimConstructionLayout.render.collide, cast: trimConstructionLayout.render.castShadow });
    if(id==='portal-header')m.material=MAT.mustard;
    trimEvidence.push({ ...actualBox(id, m), colliderDelta: colliders.length - before, castShadow: m.castShadow });
    return m;
  }

  function recordTrimReference(id, m) {
    trimReferenceEvidence.push(actualBox(id, m));
    return m;
  }

  function recordTrimPlaneReference(id, m) {
    const p = m.geometry.parameters;
    trimReferenceEvidence.push({
      id, w: p.width, h: p.height,
      x: m.position.x, y: m.position.y, z: m.position.z, ry: m.rotation.y,
    });
    return m;
  }

  function batchStaticBoxes() {
    let enabled = true;
    try { enabled = new URLSearchParams(location.search).get('piscinaBatch') !== '0'; } catch { /* node */ }
    if (!enabled) return { meshes: 0, batches: 0 };

    const groups = new Map();
    for (const mesh of [...root.children]) {
      if (!mesh.isMesh || !mesh.userData?.piscinaStaticBox || Array.isArray(mesh.material)) continue;
      const key = [mesh.geometry.uuid, mesh.material.uuid, mesh.castShadow ? 1 : 0,
        mesh.receiveShadow ? 1 : 0, mesh.renderOrder || 0, mesh.visible ? 1 : 0,
        superficieGrafitavel(mesh) ? 1 : 0].join(':');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(mesh);
    }

    let meshes = 0, batches = 0;
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const first = list[0];
      const batch = new THREE.InstancedMesh(first.geometry, first.material, list.length);
      batch.castShadow = first.castShadow;
      batch.receiveShadow = first.receiveShadow;
      batch.renderOrder = first.renderOrder;
      batch.name = 'piscina:static-batch';
      batch.visible = first.visible;
      // O lote perde nomes e ancestrais dos membros; preserva a permissão de
      // pintura separadamente, sem alterar a colisão física.
      batch.userData.graffitiSupportExcluded = !superficieGrafitavel(first);
      list.forEach((mesh, i) => {
        mesh.updateMatrix();
        batch.setMatrixAt(i, mesh.matrix);
      });
      batch.instanceMatrix.needsUpdate = true;

      const occludes = list.some((mesh) => occluders.includes(mesh));
      const members = new Set(list);
      for (let i = occluders.length - 1; i >= 0; i--)
        if (members.has(occluders[i])) occluders.splice(i, 1);
      if (occludes) occluders.push(batch);

      for (const mesh of list) root.remove(mesh);
      root.add(batch);
      meshes += list.length;
      batches++;
    }
    root.userData.piscinaBatch = { meshes, batches };
    return root.userData.piscinaBatch;
  }
  function batchAuthoredProps() {
    let enabled = true;
    try { enabled = new URLSearchParams(location.search).get('piscinaBatch') !== '0'; } catch { /* node */ }
    if (!enabled) return { meshes: 0, batches: 0 };
    root.updateMatrixWorld(true);
    const rootInverse = root.matrixWorld.clone().invert();
    const groups = new Map();
    for (const child of [...root.children]) {
      if (!/^piscina:/.test(child.name || '')) continue;
      const meshes = [];
      child.traverse((node) => { if (node.isMesh) meshes.push(node); });
      if (meshes.length !== 1 || Array.isArray(meshes[0].material)) continue;
      const mesh = meshes[0];
      const key = `${child.name}:${mesh.geometry.uuid}:${mesh.material.uuid}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ child, mesh });
    }
    let meshes = 0, batches = 0;
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const first = list[0].mesh;
      const batch = new THREE.InstancedMesh(first.geometry, first.material, list.length);
      batch.name = `${list[0].child.name}:batch`;
      const matrix = new THREE.Matrix4();
      list.forEach(({ child, mesh }, index) => {
        mesh.updateWorldMatrix(true, false);
        matrix.multiplyMatrices(rootInverse, mesh.matrixWorld);
        batch.setMatrixAt(index, matrix);
        root.remove(child);
      });
      batch.instanceMatrix.needsUpdate = true;
      batch.computeBoundingBox();
      batch.computeBoundingSphere();
      root.add(batch);
      meshes += list.length;
      batches++;
    }
    root.userData.piscinaAuthoredBatch = { meshes, batches };
    return root.userData.piscinaAuthoredBatch;
  }
  function addPlane(w, h, mat, x, y, z, ry = 0, rx = 0) {
    if (mat.isTexture) mat = lam({ map: mat, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geoPlano(w, h, mat), mat);
    m.position.set(x, y, z); m.rotation.y = ry; m.rotation.x = rx;
    m.receiveShadow = true; root.add(m); return m;
  }
  function addBoxInstances(w, h, d, mat, items) {
    if (!items.length) return null;
    const m = new THREE.InstancedMesh(geoBox(w, h, d, mat), mat, items.length);
    const q = new THREE.Object3D();
    items.forEach((p, i) => {
      q.position.set(p.x, p.y + h / 2, p.z); q.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0);
      q.scale.set(p.sx || 1, p.sy || 1, p.sz || 1); q.updateMatrix(); m.setMatrixAt(i, q.matrix);
    });
    m.castShadow = false; m.receiveShadow = true; root.add(m); return m;
  }

  const TEX = {
    wall: tileTex('#dfd2b9', '#bdb39e', 4, 8, 3),
    floor: tileTex('#d8c8ab', '#b4a994', 4, 12, 16),
    pool: tileTex('#72c5c1', '#a5d7ce', 4, 4, 5),
  };
  const MAT = {
    wall: lam({ map: TEX.wall }), floor: lam({ map: TEX.floor }), pool: lam({ map: TEX.pool }),
    navy: lam({ map: woodTex() }),
    white: lam({ map: tileTex('#f2ead7', '#d1cbbb', 4, 2, 2) }),
    mustard: lam({color:0x9b7955}),
    locker: lam({ map: lockerTex() }), lockerDark: lam({ map: lockerTex('#886d50', '#4b3b2e') }),
    chair: lam({ map: woodTex() }),
    steel: lam({ map: utilityTex('#89949c', '#505b63', '#707b83') }),
    service: lam({ map: woodTex() }),
    warning: lam({ map: woodTex() }),
    /* TEX1 — o forro eram 4 lajes de 105 a 180 m² de cor CHAPADA (0xe4ebef, luminância de
       albedo 0,82): quatro retângulos brancos lisos ocupando o topo inteiro do quadro, que é
       literalmente o "retângulo branco grande e liso" que o dono descreveu. O caminho certo
       já existia neste arquivo desde sempre — `tileTex`, o mesmo gerador do piso e das
       paredes; o forro é que nunca tinha passado por ele. Placa de forro modular de 60 cm com
       junta: n=4 divisões no canvas de 128², repeat 10×6 no maior painel (~0,6 m por placa).
       Custo: UM canvas 128² a mais no boot do mapa (os outros três já existiam). */
    ceil: lam({ map: tileTex('#e8e2d3', '#cecbbc', 4, 10, 6) }),
  };

  let propsOn = true;
  try { propsOn = new URLSearchParams(location.search).get('piscinaProps') !== '0'; } catch { /* node */ }
  const temProp = (id) => propsOn && hasProp(id);
  const recolourCedar=cedarRecolourer();
  // Caixa que só colide: o GLB por cima é a imagem, ela é o contrato físico.
  const OCULTO = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  // GLB esticado na caixa w×h×d (largura X, frente +Z). Sombra só na escada: em tudo
  // custava +150 mil tris e estourava PIS5 (números no commit).
  function encaixa(id, x, y, z, w, h, d, ry = 0) {
    const o = placeProp(id, { x: 0, y: 0, z: 0, targetH: h });
    if (!o) return null;
    if (id !== 'piscina_escada') o.traverse((m) => { if (m.isMesh) m.castShadow = false; });
    const size = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
    o.scale.multiply(new THREE.Vector3(w / (size.x || 1), 1, d / (size.z || 1)));
    o.position.x = x; o.position.y += y; o.position.z = z; o.rotation.y = ry;
    if(id!=='piscina_escada')recolourCedar(o);
    o.name = `piscina:${id}`;
    root.add(o);
    return o;
  }

  /* ENTORNO DO CLUBE — cenário puro, 18 cm abaixo do salão. Antes as paredes externas
     terminavam diretamente no céu e o mapa aéreo lia como uma caixa branca flutuante.
     Estes dois planos não têm collider nem waypoint; servem apenas de chão para o horizonte. */
  {
    const grassTex = T.grass.clone(); grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping; grassTex.repeat.set(18, 22);
    const courtTex = T.concreteDark.clone(); courtTex.wrapS = courtTex.wrapT = THREE.RepeatWrapping; courtTex.repeat.set(10, 20);
    const grassMat = lam({ map: grassTex, color: 0x77935d });
    const courtMat = lam({ map: courtTex, color: 0xa7aaa8 });
    const patch = (w, d, x, z, y, mat) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
      m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; root.add(m);
    };
    // Anéis, nunca planos inteiros: o miolo precisa ficar vazio porque a piscina desce 1,5 m.
    for (const sz of [-1, 1]) patch(72, 20, 0, sz * 36, -0.20, grassMat);
    for (const sx of [-1, 1]) patch(18, 52, sx * 27, 0, -0.20, grassMat);
    for (const sz of [-1, 1]) patch(46, 9, 0, sz * 30.5, -0.16, courtMat);
    for (const sx of [-1, 1]) patch(5, 52, sx * 20.5, 0, -0.16, courtMat);
    // Coqueiros e coroas de folhas dão escala de clube tropical à caixa vista do exterior.
    const trunk = lam({ color: 0x76552f });
    const leaf = new THREE.MeshBasicMaterial({ color: 0x285b38, side: THREE.DoubleSide });
    for (const [px, pz] of [[-27, -31], [27, -31], [-27, 31], [27, 31]]) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 5.8, 8), trunk);
      t.position.set(px, 2.7, pz); t.castShadow = true; root.add(t);
      for (let i = 0; i < 6; i++) {
        const f = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.65), leaf);
        f.position.set(px, 5.65, pz); f.rotation.x = -Math.PI / 2; f.rotation.z = i * Math.PI / 3; root.add(f);
      }
    }
  }

  /* ---------------- pool basin (recessed, sloped sides) ----------------
     GEOMETRIA REFEITA (04/08) — pedido do dono: "o respawn tinha que ser maior, assim como
     os corredores laterais".

     CAUSA RAIZ das duas queixas é a mesma e não está no respawn nem no corredor: o salão tem
     tamanho FIXO (34 × 50 m). Corredor e deck são o que SOBRA da piscina. Com o basin antigo
     (cz=-1, hx=9, hz=11 → OUTX 11,5 / OUTZ 13,5) sobrava:
       · corredor lateral   17 − 11,5 = 5,50 m  — e 1,8 m disso era box de chuveiro
       · deck do PET (sul)  25 − 14,5 = 10,50 m
       · deck do BOL (norte) 25 − 12,5 = 12,50 m  ← 2,00 m A MAIS que o adversário
     O `cz: -1` era vantagem de lado num mapa competitivo, e aparecia medida em MAP2
     (exposição 37,0% PET × 36,3% BOL, visada 47,8 m × 48,5 m).

     Piscina CENTRADA (cz 0) e 1,5 m menor em cada semi-eixo (hx 9→7,5, hz 11→9,5):
       · corredor lateral   17 − 10 = 7,00 m   (+1,50 m por lado, +27%)
       · deck dos DOIS      25 − 12 = 13,00 m  (PET +2,50 m, BOL +0,50 m, e agora IGUAIS)
     A lâmina d'água continua 20 × 24 m dentro de um salão de 34 × 50 m: a piscina segue
     dominando a sala, que é a identidade deste arquivo (ver cabeçalho). */
  const POOL = { cx: 0, cz: 0, hx: 7.5, hz: 9.5, m: 2.5, depth: 1.5 };
  const OUTX = POOL.hx + POOL.m, OUTZ = POOL.hz + POOL.m;
  const nX = POOL.cx + OUTX, sX = POOL.cx - OUTX, nZ = POOL.cz + OUTZ, sZ = POOL.cz - OUTZ;
  function poolDepth(x, z) {
    const ox = Math.abs(x - POOL.cx), oz = Math.abs(z - POOL.cz);
    if (ox > OUTX || oz > OUTZ) return 0;
    const penX = Math.min(1, Math.max(0, (OUTX - ox) / POOL.m));
    const penZ = Math.min(1, Math.max(0, (OUTZ - oz) / POOL.m));
    return -POOL.depth * Math.min(penX, penZ);
  }

  /* ---------------- floor tiles framing the pool hole ---------------- */
  const addFloor = (w, d, x, z) => { const m = new THREE.Mesh(geoPlano(w, d, MAT.floor), MAT.floor); m.rotation.x = -Math.PI / 2; m.position.set(x, 0, z); m.receiveShadow = true; root.add(m); };
  addFloor(HALF_X * 2, HALF_Z - nZ, 0, (nZ + HALF_Z) / 2);
  addFloor(HALF_X * 2, sZ + HALF_Z, 0, (sZ - HALF_Z) / 2);
  addFloor(HALF_X - nX, nZ - sZ, (nX + HALF_X) / 2, POOL.cz);
  addFloor(sX + HALF_X, nZ - sZ, (sX - HALF_X) / 2, POOL.cz);
  // Duas rotas laterais fechadas, espelhadas, sem invadir o salão central.
  for (const corridor of SIDE_CORRIDORS)
    addFloor(corridor.maxX - corridor.minX, corridor.maxZ - corridor.minZ,
      (corridor.minX + corridor.maxX) / 2, 0);

  /* ---------------- the pool ---------------- */
  {
    const fl = new THREE.Mesh(geoPlano(POOL.hx * 2, POOL.hz * 2, MAT.pool), MAT.pool);
    fl.rotation.x = -Math.PI / 2; fl.position.set(POOL.cx, -POOL.depth + 0.02, POOL.cz); fl.receiveShadow = true; root.add(fl);
    const ang = Math.atan2(POOL.depth, POOL.m), L = Math.hypot(POOL.depth, POOL.m);
    addBox(POOL.hx * 2, 0.1, L, MAT.pool, POOL.cx, -POOL.depth / 2, POOL.cz + POOL.hz + POOL.m / 2, { collide: false, rx: -ang, cast: false });
    addBox(POOL.hx * 2, 0.1, L, MAT.pool, POOL.cx, -POOL.depth / 2, POOL.cz - POOL.hz - POOL.m / 2, { collide: false, rx: ang, cast: false });
    addBox(L, 0.1, POOL.hz * 2, MAT.pool, POOL.cx + POOL.hx + POOL.m / 2, -POOL.depth / 2, POOL.cz, { collide: false, rz: ang, cast: false });
    addBox(L, 0.1, POOL.hz * 2, MAT.pool, POOL.cx - POOL.hx - POOL.m / 2, -POOL.depth / 2, POOL.cz, { collide: false, rz: -ang, cast: false });
    const agua = createWater(scene, T, 'piscina_treta', { nivel: -0.4, centro: [POOL.cx, POOL.cz],
      tamanho: [OUTX * 2 - 0.3, OUTZ * 2 - 0.3], segmentos: 8, raso: 0x62d1cc, fundo: 0x258b9d,
      profEscala: 3.5, espumaFaixa: 0.04, espumaMiolo: 0.01, profFallback: 0.6, ampEscala: 0.05, parent: root });
    agua.mesh.userData.nonSolidSurface = true;
    agua.material.uniforms.uCeuCor.value.set(0xdff3fb);   // salão coberto: reflete forro/claraboia, não o horizonte do LOOK
    agua.material.side = THREE.DoubleSide;   // piscina é entrável: de dentro o fundo lê a película
    // navy tile border
    addBox(OUTX * 2 + 0.7, 0.16, 0.5, MAT.navy, POOL.cx, 0, nZ + 0.15, { collide: false });
    addBox(OUTX * 2 + 0.7, 0.16, 0.5, MAT.navy, POOL.cx, 0, sZ - 0.15, { collide: false });
    addBox(0.5, 0.16, OUTZ * 2 + 0.7, MAT.navy, nX + 0.15, 0, POOL.cz, { collide: false });
    addBox(0.5, 0.16, OUTZ * 2 + 0.7, MAT.navy, sX - 0.15, 0, POOL.cz, { collide: false });
    for (const lx of [-6, -2, 2, 6])
      addPlane(0.2, POOL.hz * 2 - 1, MAT.navy, POOL.cx + lx, -POOL.depth + 0.04, POOL.cz, 0, -Math.PI / 2);
    const drains = [];
    for (let x = -8.4; x <= 8.4; x += 1.4) {
      drains.push({ x, y: 0.01, z: nZ + 0.52 }, { x, y: 0.01, z: sZ - 0.52 });
    }
    for (let z = -10.5; z <= 10.5; z += 1.4) {
      drains.push({ x: nX + 0.52, y: 0.01, z, ry: Math.PI / 2 },
        { x: sX - 0.52, y: 0.01, z, ry: Math.PI / 2 });
    }
    addBoxInstances(1.08, 0.025, 0.16, MAT.steel, drains);
    const depthMat = lam({ map: signTexture('#edf6f8', '#183f72', '1.50 M', 'WATER DEPTH') });
    for (const x of [-5.4, 5.4]) {
      addPlane(2.15, 0.62, depthMat, x, 0.035, nZ + 0.88, 0, -Math.PI / 2);
      addPlane(2.15, 0.62, depthMat, -x, 0.035, sZ - 0.88, Math.PI, -Math.PI / 2);
    }
    // ladders
    for (const sx of [1, -1]) {
      const lx = POOL.cx + sx * (OUTX - 0.1);
      // z = sx*3: as duas escadas ficam simétricas pela ROTAÇÃO DE 180° em torno do centro,
      // que é a simetria real do mapa (TIME E em -z, BOL em +z). Antes as duas estavam em z=+3,
      // ou seja, o lado do BOL tinha as duas saídas da piscina mais perto.
      if (temProp('piscina_escada')) { encaixa('piscina_escada', lx, -0.55, POOL.cz + sx * 3, 0.55, 1.34, 0.62, -sx * Math.PI / 2); continue; }
      for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), MAT.white); r.rotation.z = Math.PI / 2; r.position.set(lx, -0.15 - i * 0.28, POOL.cz + sx * 3); root.add(r); }
      for (const dz of [-0.35, 0.35]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 8), MAT.white); r.position.set(lx, -0.05, POOL.cz + sx * 3 + dz); root.add(r); }
    }
  }

  /* ---------------- diving board (north end over the water) ----------------
     Os PÉS saíram de nZ+1,1 para nZ+1,7 (13,1 → 13,7 m) e a prancha ficou 0,5 m mais para
     dentro do deck para continuar apoiada neles. Motivo medido: a grade de waypoints deste
     mapa NÃO é centrada (x vai de -15 a 12,2 e z de -23 a 21,2, porque o passo de 3,4 m não
     divide 30 nem 46), e a primeira fileira do deck norte cai em z=14,4 enquanto a do sul
     cai em z=-12,8. Com o pé em |z|=13,1 o inflate de 0,5 m do `blocked()` comia o nó do
     lado SUL (onde fica o bloco de partida, espelho da prancha) e não o do norte — a
     prancha valia um nó de navegação a mais para o BOL. Em |z|=13,7 nenhum lado perde nó. */
  addBox(0.3, 1.3, 0.3, MAT.steel, POOL.cx - 0.8, 0, nZ + 1.7);
  addBox(0.3, 1.3, 0.3, MAT.steel, POOL.cx + 0.8, 0, nZ + 1.7);
  addBox(1.4, 0.15, 4.0, MAT.white, POOL.cx, 1.3, nZ - 0.4, { collide: false, bala: true });

  /* ---------------- walls: white tile + navy accent band ---------------- */
  const wX = HALF_X + 0.5, wZ = HALF_Z + 0.5;
  recordTrimReference('boundary-wall', addBox(HALF_X * 2 + 2, WALL_H, 1, MAT.wall, 0, 0, -wZ));
  recordTrimReference('boundary-wall', addBox(HALF_X * 2 + 2, WALL_H, 1, MAT.wall, 0, 0, wZ));
  // As antigas laterais abertas viram fachadas simétricas com três portais de 2,8 m.
  // A parede ainda fecha o salão até as pontas; os portais apenas recortam z=-11/0/+11.
  const sideSpans = [[-25.5, -12.4], [-9.6, -1.4], [1.4, 9.6], [12.4, 25.5]];
  for (const side of [-1, 1]) {
    const x = side * wX;
    for (const [a, b] of sideSpans)
      recordTrimReference('boundary-wall', addBox(1, WALL_H, b - a, MAT.wall, x, 0, (a + b) / 2));
    for (const z of SIDE_PORTALS) addBox(1, WALL_H - 3.0, 2.8, MAT.wall, x, 3.0, z);
  }
  // Envelope completo dos dois corredores: parede exterior, tampas e teto opaco.
  for (const corridor of SIDE_CORRIDORS) {
    const side = corridor.axisX < 0 ? -1 : 1;
    addBox(1, WALL_H, corridor.maxZ - corridor.minZ + 1, MAT.service,
      side * 21.5, 0, 0);
    addBox(corridor.maxX - corridor.minX + 1, WALL_H, 1, MAT.service,
      corridor.axisX, 0, corridor.minZ - 0.5);
    addBox(corridor.maxX - corridor.minX + 1, WALL_H, 1, MAT.service,
      corridor.axisX, 0, corridor.maxZ + 0.5);
    addBox(corridor.maxX - corridor.minX + 1, 0.35,
      corridor.maxZ - corridor.minZ + 1, MAT.ceil, corridor.axisX, CEIL - 0.35, 0,
      { collide: false, cast: false });
  }
  // Vestiários reais: parede transversal protege cada faixa de spawn. Os três vãos
  // de 3 m ficam desalinhados dos spawns x=±9/±3 e mantêm leitura imediata do salão.
  const spawnSpans = [[-17.5, -13.5], [-10.5, -1.5], [1.5, 10.5], [13.5, 17.5]];
  for (const side of [-1, 1]) {
    const z = side * SPAWN_WALL_Z;
    for (const [a, b] of spawnSpans)
      addBox(b - a, WALL_H, 0.6, MAT.wall, (a + b) / 2, 0, z);
    for (const x of SPAWN_PORTALS) {
      recordTrimReference('portal-opening-top', addBox(3, WALL_H - 3.1, 0.6, MAT.wall, x, 3.1, z));
      // Moldura naval de alto contraste: o vão continua 3 m e a colisão continua na parede.
      const jamb = trimConstructionLayout.portal.jamb, header = trimConstructionLayout.portal.header;
      for (const dx of [-jamb.offset, jamb.offset])
        addTrimBox('portal-jamb', jamb.width, jamb.height, jamb.depth, x + dx, jamb.bottom, z);
      addTrimBox('portal-header', header.width, header.height, header.depth, x, header.bottom, z);
      const route = x < 0 ? 'WEST DECK' : x > 0 ? 'EAST DECK' : 'POOL';
      const routeMat = lam({ map: signTexture('#1b3566', '#e8f6ff', route, 'ACCESS'), side: THREE.DoubleSide });
      addPlane(2.35, 0.72, routeMat, x, 3.72, z - side * 0.32, side < 0 ? 0 : Math.PI);
    }
  }
  const band = trimConstructionLayout.band;
  for (const [w, d, x, z] of [[HALF_X * 2 + 2, band.thickness, 0, -HALF_Z], [HALF_X * 2 + 2, band.thickness, 0, HALF_Z], [band.thickness, HALF_Z * 2 + 2, -HALF_X, 0], [band.thickness, HALF_Z * 2 + 2, HALF_X, 0]])
    addTrimBox('wall-band', w, band.height, d, x, 2.0, z);
  for (const corridor of SIDE_CORRIDORS)
    addBox(0.12, 0.6, corridor.maxZ - corridor.minZ, MAT.warning,
      corridor.axisX < 0 ? corridor.minX + 0.06 : corridor.maxX - 0.06,
      2.0, 0, { collide: false });
  // clock + signage on the north wall
  {
    const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.2, 20), MAT.white);
    clock.rotation.x = Math.PI / 2; clock.position.set(-8, 4.6, HALF_Z); root.add(clock);
    addPlane(1.5, 1.5, MAT.white, -8, 4.6, HALF_Z - 0.06, Math.PI);
    addPlane(1.1, 1.1, MAT.navy, -8, 4.6, HALF_Z - 0.08, Math.PI);
    addPlane(6, 2.2, signTexture('#1b3566', '#dff2ff', 'POOL 11', 'JAPANESE BATH HOUSE'), 9, 4.4, HALF_Z - 0.06, Math.PI);
  }

  /* ---------------- glass skylight roof (keeps it enclosed) ---------------- */
  {
    const oX = 10, oZ = 15;
    addBox(HALF_X * 2 + 2, 0.35, HALF_Z - oZ, MAT.ceil, 0, CEIL, (oZ + HALF_Z) / 2, { collide: false, cast: false });
    addBox(HALF_X * 2 + 2, 0.35, HALF_Z - oZ, MAT.ceil, 0, CEIL, -(oZ + HALF_Z) / 2, { collide: false, cast: false });
    addBox(HALF_X - oX, 0.35, oZ * 2, MAT.ceil, (oX + HALF_X) / 2, CEIL, 0, { collide: false, cast: false });
    addBox(HALF_X - oX, 0.35, oZ * 2, MAT.ceil, -(oX + HALF_X) / 2, CEIL, 0, { collide: false, cast: false });
    addBox(SERVICE.maxX - SERVICE.minX, 0.35, SERVICE.maxZ - SERVICE.minZ,
      MAT.ceil, (SERVICE.minX + SERVICE.maxX) / 2, CEIL, 0, { collide: false, cast: false });
    // translucent glass panel + beams over the opening
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(oX * 2, oZ * 2), new THREE.MeshLambertMaterial({ color: 0xcfe8f2, transparent: true, opacity: 0.35 }));
    glass.rotation.x = Math.PI / 2; glass.position.set(0, CEIL - 0.05, 0); root.add(glass);
    for (let z = -oZ; z <= oZ; z += 3.75) addBox(oX * 2, 0.2, 0.2, MAT.navy, 0, CEIL - 0.15, z, { collide: false, cast: false });
    for (const x of [-oX / 2, 0, oX / 2]) addBox(0.2, 0.2, oZ * 2, MAT.navy, x, CEIL - 0.15, 0, { collide: false, cast: false });
    const luminarias = [];
    for (const x of [-13.1, 13.1]) for (const z of [-20, -12, 12, 20]) luminarias.push({ x, y: 6.56, z });
    addBoxInstances(2.5, 0.1, 0.38, MAT.steel, luminarias);
    addBoxInstances(2.2, 0.045, 0.25,
      lam({ color: 0xeafcff, emissive: 0xb9edff, emissiveIntensity: 0.75 }),
      luminarias.map(p => ({ ...p, y: 6.49 })));
  }

  /* ---------------- spawns' end signage ---------------- */
  for (const s of [1, -1]) {
    const label = s < 0 ? signTexture('#315f9c', '#ffffff', 'BLUE TEAM', 'ALLIED SPAWN') : signTexture('#9c3e43', '#ffffff', 'RED TEAM', 'ENEMY SPAWN');
    addPlane(8, 2.4, label, 0, 4.4, (HALF_Z - 0.06) * s, s < 0 ? 0 : Math.PI);
  }

  const blueAccent = lam({color:0x497db8});
  const redAccent = lam({color:0xa84b51});
  for (const side of [-1, 1]) {
    const accent = side < 0 ? blueAccent : redAccent;
    addBox(30, .025, .22, accent, 0, .01, side * 18, {collide:false, cast:false});
    for (const x of [-12, 0, 12]) {
      addPlane(1.15,1.15,bathBadge(x < 0 ? '01' : x > 0 ? '03' : '02'),x,4.95,side*14.65,side < 0 ? 0 : Math.PI);
    }
    addPlane(5,1.1,signTexture('#e8eff0','#264a61','NO DIVING','WATER DEPTH 1.50 M'),side*16.94,4.1,5,side < 0 ? Math.PI/2 : -Math.PI/2);
  }

  // Flat bathhouse prints and cedar trim retain the existing tile geometry.
  const posters=[bathhousePrint(0),bathhousePrint(1),bathhousePrint(2)];
  for(const side of [-1,1]) {
    for(const [i,z] of [-5.5,8.55].entries())
      addPlane(1.85,2.78,posters[i],side*16.92,4.15,z,side<0?Math.PI/2:-Math.PI/2);
    addPlane(1.85,2.78,posters[2],-11,4.3,side*24.92,side<0?0:Math.PI);
    addBox(.06,.08,50,MAT.mustard,side*16.965,3.24,0,{collide:false,cast:false});
    addBox(34,.08,.06,MAT.mustard,0,3.24,side*24.965,{collide:false,cast:false});
  }
  root.userData.piscinaBathhouse={theme:'Japanese bathhouse',posters:6,screens:0,washSets:0};

  /* ---------------- lockers: cover on the decks ---------------- */
  function lockerBank(x, z, n, along, ry = 0, frente = 0) {
    if (temProp('piscina_armarios')) {
      const L = n * 1.35 - 0.05, modulos = Math.ceil(L / 2.7 - 0.01), w = L / modulos;
      for (let i = 0; i < n; i++) {
        const bx = x + (along === 'x' ? (i - (n - 1) / 2) * 1.35 : 0);
        const bz = z + (along === 'z' ? (i - (n - 1) / 2) * 1.35 : 0);
        addBox(along === 'x' ? 1.3 : 0.7, 2.1, along === 'z' ? 1.3 : 0.7, OCULTO, bx, 0, bz, { ry, pad: -0.02, cast: false });
      }
      for (let k = 0; k < modulos; k++) {
        const off = (k - (modulos - 1) / 2) * w;
        encaixa('piscina_armarios', x + (along === 'x' ? off : 0), 0, z + (along === 'z' ? off : 0), w, 2.1, 0.7, frente);
      }
      return;
    }
    for (let i = 0; i < n; i++) {
      const bx = x + (along === 'x' ? (i - (n - 1) / 2) * 1.35 : 0);
      const bz = z + (along === 'z' ? (i - (n - 1) / 2) * 1.35 : 0);
      addBox(along === 'x' ? 1.3 : 0.7, 2.1, along === 'z' ? 1.3 : 0.7, MAT.locker, bx, 0, bz, { ry, pad: -0.02 });
      addBox(along === 'x' ? 0.95 : 0.08, 1.5, along === 'z' ? 0.95 : 0.08, MAT.lockerDark, bx, 0.3, bz + (along === 'x' ? 0.36 : 0), { collide: false });
    }
  }
  /* As CHAMADAS de lockerBank(), as espreguiçadeiras e os boxes de chuveiro saíram daqui e
     foram para o bloco "COBERTURA" mais abaixo, junto com pilares, lixeiras e o resto.
     Motivo em duas partes:
       1. TUDO junto é a única forma de garantir simetria PET × BOL por construção — espalhado
          em 4 blocos era exatamente como o mapa acabou com armário no meio do deck do BOL
          (z=18) e nas laterais do deck do PET (z=-19), que é a assimetria que a MAP2 media
          (exposição 0,6% em x=±6 no PET contra 69-73% no BOL, e o espelho no outro lado).
       2. ORDEM: o bloco de cobertura ficava DEPOIS da geração de waypoints. Ver o comentário
          lá embaixo — o A* não enxergava pilar, banco nem chuveiro. */

  // Weapon selection stays at the spawn racks; keep the pool deck clear.

  /* ============ COBERTURA: RESPAWN E CORREDORES (pedido do dono, 04/08) ==================
     "no mapa da piscina precisamos de mais proteções especialmente no respawn, e o respawn
      tinha que ser maior, assim como os corredores laterais"

     POR QUE ESTE BLOCO ESTÁ AQUI E NÃO NO FIM DO ARQUIVO (que é onde ele estava):
     a geração de waypoints vem logo abaixo e trabalha em cima da lista `colliders`. Com o
     bloco de obstáculos DEPOIS dela, os nós e as arestas do A* eram calculados sobre um mapa
     que ainda não tinha pilar, banco de vestiário, chuveiro nem lixeira: o bot planejava rota
     ATRAVESSANDO essas peças e só descobria a peça no `_collide`, moendo contra ela. Subir o
     bloco é o conserto; é também a razão de qualquer peça nova ter que entrar AQUI.

     A RÉGUA QUE COBRA ISTO é a MAP5 (`tools/eval/map-check.mjs`): espaçamento médio entre
     peças de cobertura ≤ 7,0 m por quadrante, numa grade 4×4 sobre os bounds. Cada quadrante
     deste mapa tem ~100 m² andáveis, e √(100/d) ≤ 7 exige d ≥ 2,04 peças/100 m² — ou seja
     **≥ 3 peças por quadrante**, e é esse o número que dimensionou tudo abaixo. Antes: dois
     quadrantes com espaçamento 99 m (nenhuma peça) e o resto no máximo 10,05 m.

     NADA AQUI É GIRADO. `addBox` empurra um AABB e o motor não tem colisor rotacionado
     (BUG-21 do KNOWN-BUGS.md — o ônibus da Brasília a 31° criava parede invisível a 2,33 m
     da lataria). Peça girada exigiria decompor o colisor em grade; peça alinhada não. */
  const COV = {
    lixo: lam({ map: woodTex() }),
    cabine: lam({ map: utilityTex('#d8cbb4', '#a79b85', '#866647') }),
  };

  /* --- ARQUITETURA FY_POOL_DAY: proteção presa ao edifício ---------------------------
     O salão central fica limpo. Os pontos de cobertura são retornos de parede, armários
     e bancos encostados; nenhuma ilha solta decide o fluxo e nada nasce dentro da água. */
  /* Banco de vestiário: wx×wz é a caixa no mundo; o comprimento do GLB vira o lado maior. */
  function banco(x, z, wx, wz, frente) {
    if (!temProp('piscina_banco')) return addBox(wx, 0.58, wz, MAT.chair, x, 0, z);
    addBox(wx, 0.58, wz, OCULTO, x, 0, z, { cast: false });
    return encaixa('piscina_banco', x, 0, z, Math.max(wx, wz), 0.58, Math.min(wx, wz), frente);
  }
  for (const corridor of SIDE_CORRIDORS) {
    const side = corridor.axisX < 0 ? -1 : 1;
    const lockerX = side * 20.6;
    for (const z of [-7.2, 0, 7.2]) lockerBank(lockerX, z, 4, 'z', 0, -side * Math.PI / 2);
    // Bancos baixos na parede externa entre os armários: cover de crouch, sem zigue-zague.
    for (const z of [-11.8, 11.8]) banco(side * 20.35, z, 0.65, 2.2, -side * Math.PI / 2);
    addPlane(3.0, 1.0,
      signTexture('#263f52', '#f2c84b', side < 0 ? 'CORREDOR OESTE' : 'CORREDOR LESTE', 'VESTIÁRIOS'),
      side < 0 ? corridor.minX + 0.06 : corridor.maxX - 0.06, 4.2, 0,
      side < 0 ? Math.PI / 2 : -Math.PI / 2);
    for (const z of SIDE_PORTALS)
      addPlane(2.35, 0.72, signTexture('#1b3566', '#dff2ff', 'ACESSO', z < 0 ? 'SUL' : z > 0 ? 'NORTE' : 'CENTRAL'),
        side * (wX + 0.52), 2.55, z, side < 0 ? Math.PI / 2 : -Math.PI / 2);
  }

  // Vestiários de spawn: armários e bancos ficam nas paredes, deixando o centro livre.
  for (const sz of [-1, 1]) {
    for (const x of [-7.2, 7.2]) lockerBank(x, sz * 24.55, 5, 'x', 0, sz < 0 ? 0 : Math.PI);
    // Bancos e guias nascem colados ao anteparo: pontos de proteção e direção, não ilhas.
    for (const x of [-6, 6]) {
      banco(x, sz * 15.66, 3.2, 0.72, sz < 0 ? Math.PI : 0);
      for (const hx of [-0.95, 0, 0.95])
        addBox(0.08, 0.28, 0.08, MAT.steel, x + hx, 1.55, sz * 15.38, { collide: false });
    }
    for (const x of SPAWN_PORTALS)
      addBox(0.5, 0.025, 5.2, MAT.navy, x, 0.005, sz * 18.2,
        { collide: false, cast: false });
    for (const sx of [-1, 1]) {
      banco(sx * 16.45, sz * 19.3, 0.7, 3.0, -sx * Math.PI / 2);
      // Duas cabines de banho por vestiário, apoiadas na parede do fundo.
      addBox(2.4, 2.6, 0.16, COV.cabine, sx * 13.7, 0, sz * 24.35);
      addBox(0.16, 2.6, 1.8, COV.cabine, sx * 12.5, 0, sz * 23.45);
      addBox(0.16, 2.6, 1.8, COV.cabine, sx * 14.9, 0, sz * 23.45);
    }
    for (const tx of [-5.2, 5.2]) addBox(0.8, 1.05, 0.8, COV.lixo, tx, 0, sz * 23.4);
  }

  // Promenade: só mobiliário baixo sem colisão; a borda da piscina permanece legível.
  for (const sx of [-1, 1]) for (const z of [-8, -3, 3, 8]) {
    if (temProp('piscina_espreguicadeira')) {
      encaixa('piscina_espreguicadeira', sx * 12.1, 0, z - 0.1, 0.8, 0.85, 1.95, 0);
      continue;
    }
    addBox(0.85, 0.25, 1.9, MAT.chair, sx * 12.1, 0.2, z, { collide: false });
    const back = addBox(0.85, 0.85, 0.2, MAT.chair, sx * 12.1, 0.2, z - 0.85,
      { collide: false });
    back.rotation.x = -0.5;
  }

  // Authored bathhouse props use uniform scale, with colliders before nav generation.
  function bathProp(id,x,z,height,ry=0) {
    if(!temProp(id))return null;
    const o=placeProp(id,{targetH:height,ry});
    const bounds=new THREE.Box3().setFromObject(o),center=bounds.getCenter(new THREE.Vector3());
    o.position.x+=x-center.x;o.position.z+=z-center.z;
    o.name=`piscina:${id}`;root.add(o);o.updateMatrixWorld(true);
    o.traverse(m=>{
      if(!m.isMesh)return;m.castShadow=false;
      const b=new THREE.Box3().setFromObject(m);
      colliders.push({minX:b.min.x,maxX:b.max.x,minY:b.min.y,maxY:b.max.y,minZ:b.min.z,maxZ:b.max.z});
      occluders.push(m);
    });
    return o;
  }
  for(const side of [-1,1]) {
    if(bathProp('shoji_screen',side*15.6,side*5.5,1.9,side<0?0:Math.PI))root.userData.piscinaBathhouse.screens++;
    for(const z of [-8.2,8.2]) {
      if(bathProp('bath_stool_bucket',side*15.8,z,.45,side<0?0:Math.PI)) {
        root.userData.piscinaBathhouse.washSets++;
        // A simple wall tap gives each stool/bucket pair a clear purpose.
        addBox(.12,.18,.16,MAT.steel,side*16.40,.56,z,{collide:false});
        addBox(.32,.07,.08,MAT.steel,side*16.24,.63,z,{collide:false});
      }
    }
  }

  // AGORA pilastra, armário e guarita existem — só aqui o `paredeAtras` deles acha sólido.
  // Blocos de partida preservados como detalhe funcional, não como ilha de cobertura.
  for (const bx of [-0.8, 0.8]) addBox(0.6, 0.75, 0.6, MAT.white, bx, 0, sZ - 1.7);

  /* ---------------- lighting: bright, even, indoor ---------------- */
  setMapSky(scene, T, './img/textures/sky_pool.webp', 0x9fd4ee);
  scene.fog = null;
  const hemi = new THREE.HemisphereLight(0xf4f4e9, 0xb8c3bb, 1.25);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffedd0, 1.35);
  sun.position.set(10, 45, -6); sun.castShadow = true;
  aplicaSombraSol(sun);
  sun.shadow.camera.left = -30; sun.shadow.camera.right = 30;
  sun.shadow.camera.top = 30; sun.shadow.camera.bottom = -30;
  sun.shadow.camera.far = 110; sun.shadow.bias = -0.0004;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfeeff, 0.55);
  fill.position.set(-15, 35, 15); scene.add(fill);

  /* ---------------- ground height ---------------- */
  function groundHeightAt(x, z) { return poolDepth(x, z); }

  /* ---------------- waypoints (deck + rampas + fundo da piscina) ---------------- */
  const nodes = [], adj = [];
  const STEP = 3.4;
  const blocked = (x, z, inflate) => {
    const g = groundHeightAt(x, z);
    for (const c of colliders) {
      if (x > c.minX - inflate && x < c.maxX + inflate && z > c.minZ - inflate && z < c.maxZ + inflate && c.minY < g + 1.6 && c.maxY > g + 0.15) return true;
    }
    return false;
  };
  for (let gx = -HALF_X + 2; gx <= HALF_X - 2; gx += STEP)
    for (let gz = -HALF_Z + 2; gz <= HALF_Z - 2; gz += STEP)
      if (!blocked(gx, gz, 0.5) && groundHeightAt(gx, gz) > -0.35) nodes.push({ x: gx, z: gz });
  // Nós autorais dos dois corredores e dos três portais de cada lado.
  for (const corridor of SIDE_CORRIDORS) {
    for (const z of [-13.5, -11, -7.5, -3.8, 0, 3.8, 7.5, 11, 13.5])
      if (!blocked(corridor.axisX, z, 0.3)) nodes.push({ x: corridor.axisX, z });
    const side = corridor.axisX < 0 ? -1 : 1;
    for (const z of SIDE_PORTALS)
      if (!blocked(side * 15.7, z, 0.2)) nodes.push({ x: side * 15.7, z });
  }
  // Portais dos vestiários: um nó em cada lado da parede impede o A* de inventar
  // atravessamentos fora das três portas reais.
  for (const side of [-1, 1]) for (const x of SPAWN_PORTALS) {
    for (const z of [side * 13.35, side * 16.65])
      if (!blocked(x, z, 0.2)) nodes.push({ x, z });
  }
  // A piscina volta a ser rota de bot: rampa sul, raia central e rampa norte.
  for (const z of [-13, -11.5, -10.5, -9.5, -6.5, -3.5, -0.5, 2.5, 5.5, 8.5, 9.5, 10.5, 11.5, 13, 14])
    if (!blocked(0, z, 0.18)) nodes.push({ x: 0, z });
  const segClear = (a, b) => {
    let prevY = groundHeightAt(a.x, a.z);
    for (let i = 1; i < 6; i++) {
      const t = i / 6, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      if (blocked(x, z, 0.25)) return false;
      const y = groundHeightAt(x, z);
      if (Math.abs(y - prevY) > 0.40) return false;
      prevY = y;
    }
    return true;
  };
  for (let i = 0; i < nodes.length; i++) {
    adj.push([]);
    for (let j = 0; j < nodes.length; j++) {
      if (i === j) continue;
      const dx = nodes[i].x - nodes[j].x, dz = nodes[i].z - nodes[j].z, d2 = dx * dx + dz * dz;
      if (d2 < STEP * STEP * 2.4 && segClear(nodes[i], nodes[j])) adj[i].push(j);
    }
  }
  function nearestWaypoint(x, z) { let best = 0, bd = 1e9; for (let i = 0; i < nodes.length; i++) { const dx = nodes[i].x - x, dz = nodes[i].z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } } return best; }
  function findPath(fromIdx, toIdx) {
    if (fromIdx === toIdx) return [toIdx];
    const prev = new Int16Array(nodes.length).fill(-1);
    const q = [fromIdx]; prev[fromIdx] = fromIdx;
    while (q.length) {
      const n = q.shift();
      for (const m of adj[n]) if (prev[m] === -1) {
        prev[m] = n;
        if (m === toIdx) { const path = [m]; let c = n; while (c !== fromIdx) { path.unshift(c); c = prev[c]; } path.unshift(fromIdx); return path; }
        q.push(m);
      }
    }
    return [fromIdx];
  }

  /* spawns nas duas pontas, no deck.
     x abriu de {-6,-2,2,6} para {-9,-3,3,9}: 18 m de frente em vez de 12 m ("o respawn tinha
     que ser maior"). z continua em ±21 DE PROPÓSITO — as bandeiras de CTF do layout padrão
     saem de `spawns.X[0] * 0,42` (game.js:3855), então mexer no z moveria as três bandeiras
     junto e a CTF1 mudaria por efeito colateral, não por decisão.
     Efeito colateral MEDIDO e desejado do x: com spawns[0].x indo de -6 para -9, a altura
     mínima do triângulo das bandeiras (CTF1, o teste de colinearidade) sobe de 5,02 m para
     ~6,3 m — as três ficam MENOS alinhadas, que é o lado bom da régua.

     O bloco de obstáculos que ficava AQUI (pilares, bancos, chuveiros, lixeiras) subiu para
     antes da geração de waypoints — ver o comentário "COBERTURA" lá em cima. */
  const mk = s => [-9, -3, 3, 9].map(x => ({ x, z: (HALF_Z - 4) * s, yaw: s < 0 ? 0 : Math.PI }));
  const spawns = { E: mk(-1), B: mk(1) };

  // Jogador e bots usam o mesmo chão, A* e penalidade dentro d'água.
  const slowAt = (x, z) => groundHeightAt(x, z) < -0.35;

  batchAuthoredProps();
  batchStaticBoxes();
  const ambience = null;

  /* Referências guardam as dimensões autorais; grafite já mediu a geometria
     final dos lotes usada pelo renderizador e pelos tiros. */
  root.userData.piscinaTrimContract = {
    layout: trimLayout,
    constructionMutant: trimConstructionMutant,
    evidence: trimEvidence,
    references: trimReferenceEvidence,
  };

  return {
    ambience,
    root, colliders, occluders, decalSolids: [root], groundHeightAt, slowAt,
    update(dt) { for (const w of scene.userData.waters || []) w.update(dt); },
    spawns, sun, hemi, pickups,
    dispose() { disposeBathhouse(root); },
    waypoints: { nodes, adj }, nearestWaypoint, findPath,
    bounds: { minX: SERVICE.minX, maxX: EAST_SERVICE.maxX, minZ: -HALF_Z + 0.5, maxZ: HALF_Z - 0.5 },
  };
}
