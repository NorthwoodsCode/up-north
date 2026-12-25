// Wolf model exporter (D-50): combines the sculpted surfaces with the moving machinery into GLB files and checks them against a golden.
// Ported from OLD scripts/export-wolf.js: kept the accessor, mesh, node and clip logic, the vertex colour conversion and the GLB framing;
// added buildGlb() for tests, the --check, --record and --record-rig flags, rigPartHashes() and root-relative paths.
// Usage: node tools/export-wolf.mjs [--web [--lite]] | --check | --record | --record-rig
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { createWolf } from '../site/render/wolf/wolf.js';
import { openingLength, ease } from '../site/render/wolf/motion.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GOLDEN_PATH = path.join(ROOT, 'tests', 'golden', 'wolf.json');
const RIG_PARTS_PATH = path.join(ROOT, 'tests', 'golden', 'rig-parts.json');
const SCULPT_PATH = path.join(ROOT, 'art', 'sculpt.json.gz');
const GENERATOR = 'Up North / Timber';

function loadSculpt() {
  return JSON.parse(gunzipSync(fs.readFileSync(SCULPT_PATH)));
}

// Builds the GLB in memory. web: no clips, adds the _POWER attribute. lite: the lite rig. Returns the Buffer.
export function buildGlb({ web = false, lite = false } = {}) {
  const sculpt = loadSculpt();
  const rig = createWolf(true, lite, null, sculpt);
  const gltf = {
    asset: { version: '2.0', generator: GENERATOR },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [],
    meshes: [],
    animations: [],
    accessors: [],
    buffers: [],
    bufferViews: [],
    materials: [
      { name: 'Brushed graphite and copper', pbrMetallicRoughness: { metallicFactor: .62, roughnessFactor: .36 } },
      {
        name: 'Amber cells',
        pbrMetallicRoughness: { metallicFactor: .12, roughnessFactor: .34 },
        emissiveFactor: [1, .29, .025]
      }
    ]
  };
  const chunks = [];
  let size = 0;

  function accessor(data, type, bounds = false, target = 0) {
    const dims = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type];
    const count = data.length / dims;
    const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    const view = { buffer: 0, byteOffset: size, byteLength: bytes.length };
    if (target) {
      view.target = target;
    }
    let componentType = 5126;
    if (data instanceof Uint16Array) {
      componentType = 5123;
    } else if (data instanceof Uint8Array) {
      componentType = 5121;
    }
    const acc = { bufferView: gltf.bufferViews.push(view) - 1, count, type, componentType };
    if (data instanceof Uint8Array) {
      acc.normalized = true;
    }
    if (bounds) {
      acc.min = Array(dims).fill(Infinity);
      acc.max = Array(dims).fill(-Infinity);
      data.forEach((n, i) => {
        const k = i % dims;
        acc.min[k] = Math.min(acc.min[k], n);
        acc.max[k] = Math.max(acc.max[k], n);
      });
    }
    const pad = (4 - bytes.length % 4) % 4;
    chunks.push(bytes, Buffer.alloc(pad));
    size += bytes.length + pad;
    return gltf.accessors.push(acc) - 1;
  }

  function mesh(node) {
    const { attributes: a, index } = node.geometry;
    if (a.position.count >= 65535) {
      throw Error('Split large joint before export');
    }
    const colors = new Uint8Array(a.position.count * 4);
    // The custom finish shader takes sRGB input. glTF vertex colors are linear.
    for (let i = 0; i < a.position.count; i++) {
      for (let k = 0; k < 3; k++) {
        const c = a.alloy.array[3 * i + k];
        colors[i * 4 + k] = Math.round(255 * (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4));
      }
      colors[i * 4 + 3] = 255;
    }
    const attributes = {
      POSITION: accessor(a.position.array, 'VEC3', true, 34962),
      NORMAL: accessor(a.normal.array, 'VEC3', false, 34962),
      COLOR_0: accessor(colors, 'VEC4', false, 34962)
    };
    if (web) {
      attributes._POWER = accessor(a.lamp.array, 'SCALAR', false, 34962);
    }
    const faces = [[], []];
    for (let i = 0; i < index.count; i += 3) {
      const material = Number(a.lamp.getX(index.array[i]) > 0);
      faces[material].push(index.array[i], index.array[i + 1], index.array[i + 2]);
    }
    const primitives = [];
    faces.forEach((list, material) => {
      if (list.length) {
        primitives.push({ attributes, indices: accessor(new Uint16Array(list), 'SCALAR', false, 34963), material });
      }
    });
    return gltf.meshes.push({ name: node.name, primitives }) - 1;
  }

  const joints = [];

  function visit(obj) {
    const record = {
      name: obj.name,
      translation: obj.position.toArray(),
      rotation: obj.quaternion.toArray(),
      scale: obj.scale.toArray()
    };
    const node = gltf.nodes.push(record) - 1;
    if (obj.isMesh) {
      record.mesh = mesh(obj);
    } else {
      joints.push({ obj, node });
    }
    if (obj.children.length) {
      record.children = obj.children.map(visit);
    }
    return node;
  }

  visit(rig.root);

  function clip(name, length, pose) {
    const frames = Math.ceil(length * 30);
    const times = Float32Array.from({ length: frames + 1 }, (_, i) => length * i / frames);
    const input = accessor(times, 'SCALAR', true);
    const tracks = joints.map(({ obj, node }) => ({ obj, node, rotation: [], translation: [], scale: [] }));
    for (const t of times) {
      pose(t);
      for (const track of tracks) {
        track.rotation.push(...track.obj.quaternion.toArray());
        track.translation.push(...track.obj.position.toArray());
        track.scale.push(...track.obj.scale.toArray());
      }
    }
    const samplers = [];
    const channels = [];
    for (const track of tracks) {
      for (const channel of ['rotation', 'translation', 'scale']) {
        const values = track[channel];
        const dim = channel === 'rotation' ? 4 : 3;
        if (values.every((n, i) => Math.abs(n - gltf.nodes[track.node][channel][i % dim]) < 1e-6)) {
          continue;
        }
        const output = accessor(new Float32Array(values), dim === 4 ? 'VEC4' : 'VEC3');
        const sampler = samplers.push({ input, output, interpolation: 'LINEAR' }) - 1;
        channels.push({ sampler, target: { node: track.node, path: channel } });
      }
    }
    gltf.animations.push({ name, channels, samplers });
  }

  if (!web) {
    clip('Awakening', openingLength, (t) => rig.pose(t, 0, 0, 0, t));
    clip('Gallop', Math.PI / 5, (t) => rig.pose(t >= Math.PI / 5 - 1e-6 ? 0 : t, 1));
    clip('Under the armor', 2.4, (t) => rig.pose(0, 0, .68 * ease(0, 1, t) * (1 - ease(1.4, 2.4, t))));
    clip('Flight', 2, (t) => rig.pose(0, 0, .78 * ease(.48, 1.8, t), ease(0, .48, t)));
  } else {
    delete gltf.animations;
  }
  gltf.buffers.push({ byteLength: size });
  const json = Buffer.from(JSON.stringify(gltf));
  const header = Buffer.alloc(20);
  const bin = Buffer.alloc(8);
  const pad = Buffer.alloc((4 - json.length % 4) % 4, 32);
  header.write('glTF');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + json.length + pad.length + size, 8);
  header.writeUInt32LE(json.length + pad.length, 12);
  header.write('JSON', 16);
  bin.writeUInt32LE(size);
  bin.write('BIN\0', 4);
  return Buffer.concat([header, json, pad, bin, ...chunks]);
}

function arrayDigest(array) {
  return array ? createHash('sha256').update(Buffer.from(array.buffer, array.byteOffset, array.byteLength)).digest('hex') : 'none';
}

// Per-part geometry hashes of the detailed sculpted rig, keyed by mesh name (with the ' shell' suffix). Each part is the SHA-256 of the
// '|'-joined digests of its position, normal, alloy and lamp arrays and its index array, 'none' where an array is missing. This is the
// recipe tests/wolf-rig.test.js asserts against tests/golden/rig-parts.json; it reads the rig, not the GLB.
export function rigPartHashes() {
  const rig = createWolf(true, false, null, loadSculpt());
  const parts = {};
  rig.root.traverse((object) => {
    if (object.isMesh) {
      const attributes = object.geometry.attributes;
      const digest = ['position', 'normal', 'alloy', 'lamp'].map((key) => arrayDigest(attributes[key]?.array));
      digest.push(arrayDigest(object.geometry.index?.array));
      parts[object.name] = createHash('sha256').update(digest.join('|')).digest('hex');
    }
  });
  return parts;
}

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function partCount(glb) {
  const jsonLength = glb.readUInt32LE(12);
  return JSON.parse(glb.subarray(20, 20 + jsonLength).toString('utf8')).meshes.length;
}

// The two web exports, decompressed, as the golden sees them.
function webExports() {
  return { timber: buildGlb({ web: true }), 'timber-lite': buildGlb({ web: true, lite: true }) };
}

function goldenFrom(exports) {
  return {
    timber: sha256(exports.timber),
    'timber-lite': sha256(exports['timber-lite']),
    parts: partCount(exports.timber),
    bytes: { timber: exports.timber.length, 'timber-lite': exports['timber-lite'].length }
  };
}

function check() {
  const golden = JSON.parse(fs.readFileSync(GOLDEN_PATH, 'utf8'));
  const actual = goldenFrom(webExports());
  const problems = [];
  for (const name of ['timber', 'timber-lite']) {
    if (actual[name] !== golden[name]) {
      problems.push(`${name}: hash ${actual[name]} differs from golden ${golden[name]}`);
    }
    if (actual.bytes[name] !== golden.bytes[name]) {
      problems.push(`${name}: ${actual.bytes[name]} bytes, golden has ${golden.bytes[name]}`);
    }
  }
  if (actual.parts !== golden.parts) {
    problems.push(`parts: ${actual.parts}, golden has ${golden.parts}`);
  }
  if (problems.length) {
    console.error('export-wolf --check: the export no longer matches tests/golden/wolf.json');
    for (const problem of problems) {
      console.error(`  ${problem}`);
    }
    console.error('If the change is intended, review it and run: node tools/export-wolf.mjs --record');
    process.exit(1);
  }
  console.log(`export-wolf --check: ok, ${actual.parts} parts, hashes equal the golden`);
}

function record() {
  const golden = goldenFrom(webExports());
  fs.mkdirSync(path.dirname(GOLDEN_PATH), { recursive: true });
  fs.writeFileSync(GOLDEN_PATH, `${JSON.stringify(golden, null, 2)}\n`);
  console.log(`export-wolf --record: wrote ${path.relative(ROOT, GOLDEN_PATH)}`);
}

function recordRig() {
  fs.mkdirSync(path.dirname(RIG_PARTS_PATH), { recursive: true });
  fs.writeFileSync(RIG_PARTS_PATH, `${JSON.stringify(rigPartHashes(), null, 2)}\n`);
  console.log(`export-wolf --record-rig: wrote ${path.relative(ROOT, RIG_PARTS_PATH)}`);
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--check')) {
    check();
    return;
  }
  if (args.includes('--record-rig')) {
    recordRig();
    return;
  }
  if (args.includes('--record')) {
    record();
    return;
  }
  const web = args.includes('--web');
  const lite = args.includes('--lite');
  const file = buildGlb({ web, lite });
  const relative = web ? `site/assets/timber${lite ? '-lite' : ''}.glb.gz` : 'art/timber.glb';
  const output = web ? gzipSync(file, { level: 9 }) : file;
  fs.writeFileSync(path.join(ROOT, relative), output);
  console.log(relative, output.length, 'bytes,', partCount(file), 'moving parts');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
