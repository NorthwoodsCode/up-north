// New test for the exported wolf (D-50): both GLBs decode to 41 parts that match the rig and OLD's per-part hashes, and a re-export
// equals the golden. tests/golden/wolf-parts.json was recorded from OLD's rig, exported by OLD's exporter and decoded by model.js,
// before the port. Rigs: the name and node-name cases only traverse, so they share tests/fixture-rig.js; the case that hands the rig
// a decoded model builds its own. The loader cases stub fetch: the shipped files, an uncompressed body and a 503, the last two on
// fresh module instances so the loader's cache starts empty.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { decodeModel, loadModel } from '../site/render/wolf/model.js';
import { buildGlb } from '../tools/export-wolf.mjs';
import { fullRig, liteRig, freshRig } from './fixture-rig.js';

const assetPath = (name) => new URL(`../site/assets/${name}.glb.gz`, import.meta.url);
const oldParts = JSON.parse(fs.readFileSync(new URL('./golden/wolf-parts.json', import.meta.url), 'utf8'));
const golden = JSON.parse(fs.readFileSync(new URL('./golden/wolf.json', import.meta.url), 'utf8'));
const NAMES = ['timber', 'timber-lite'];
const files = {};

function bytesOf(array) {
  return Buffer.from(array.buffer, array.byteOffset, array.byteLength);
}

// SHA-256 over position, normal, alloy, lamp and index, the same recipe that recorded wolf-parts.json.
function partHash(geometry) {
  const hash = crypto.createHash('sha256');
  const attributes = geometry.attributes;
  const arrays = [attributes.position, attributes.normal, attributes.alloy, attributes.lamp].map((attribute) => attribute.array);
  arrays.push(geometry.index.array);
  for (const array of arrays) {
    hash.update(bytesOf(array));
  }
  return hash.digest('hex');
}

before(() => {
  for (const name of NAMES) {
    const bytes = zlib.gunzipSync(fs.readFileSync(assetPath(name)));
    files[name] = {
      bytes,
      model: decodeModel(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
    };
  }
});

test('both GLBs decode to 41 parts named like the rig meshes, and the rig accepts the model', () => {
  const rigNames = [];
  fullRig().root.traverse((object) => {
    if (object.isMesh) {
      rigNames.push(object.name.replace(/ shell$/, ''));
    }
  });
  assert.equal(rigNames.length, 41);
  for (const name of NAMES) {
    const { model } = files[name];
    assert.equal(model.size, 41, name);
    assert.deepEqual([...model.keys()].sort(), [...rigNames].sort(), name);
    const rig = freshRig(true, name === 'timber-lite', model);
    assert.equal(rig.pins.length, 7, name);
  }
});

function glbNodeNames(bytes) {
  const jsonLength = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString('utf8'));
  return gltf.nodes.map((node) => node.name);
}

function rigNodeNames(lite) {
  const names = [];
  (lite ? liteRig() : fullRig()).root.traverse((object) => {
    if (object.isGroup || object.isMesh) {
      names.push(object.name);
    }
  });
  return names;
}

test('the GLB node names equal the rig node names from a root traversal, in order', () => {
  for (const name of NAMES) {
    const fromGlb = glbNodeNames(files[name].bytes);
    assert.ok(fromGlb.length > 41, name);
    assert.deepEqual(fromGlb, rigNodeNames(name === 'timber-lite'), name);
  }
});

test('every decoded part hashes equal the hashes recorded from OLD (the port preserved geometry)', () => {
  for (const name of NAMES) {
    const measured = {};
    for (const [part, geometry] of files[name].model) {
      measured[part] = partHash(geometry);
    }
    assert.deepEqual(measured, oldParts[name], name);
  }
});

test('a fresh in-memory export hashes equal tests/golden/wolf.json', () => {
  const fresh = { timber: buildGlb({ web: true }), 'timber-lite': buildGlb({ web: true, lite: true }) };
  for (const name of NAMES) {
    assert.equal(crypto.createHash('sha256').update(fresh[name]).digest('hex'), golden[name], name);
    assert.equal(fresh[name].length, golden.bytes[name], name);
    // The shipped file is the same bytes the golden describes.
    assert.ok(fresh[name].equals(files[name].bytes), `${name}: site/assets is stale, run npm run export:wolf`);
  }
  assert.equal(golden.parts, 41);
});

test('the lite file is smaller than the full one and both fit the size budgets', () => {
  assert.ok(files['timber-lite'].bytes.length < files.timber.bytes.length);
  for (const name of NAMES) {
    assert.ok(fs.statSync(assetPath(name)).size < 3 * 1024 * 1024, `${name} is under 3 MB`);
  }
  let total = 0;
  for (const entry of fs.readdirSync(new URL('../site/assets/', import.meta.url), { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) {
      total += fs.statSync(`${entry.parentPath}/${entry.name}`).size;
    }
  }
  assert.ok(total <= 12 * 1024 * 1024, `site/assets totals ${total} bytes`);
});

test('loadModel fetches the gzipped GLB for each build, detects the gzip header and decodes 41 parts', async () => {
  assert.equal(typeof DecompressionStream, 'function');
  const realFetch = globalThis.fetch;
  const requested = [];
  globalThis.fetch = async (url) => {
    requested.push(String(url));
    const bytes = fs.readFileSync(new URL(url));
    return new Response(bytes);
  };
  try {
    const full = await loadModel(false);
    const lite = await loadModel(true);
    assert.equal(full.size, 41);
    assert.equal(lite.size, 41);
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.equal(requested.length, 2);
  assert.ok(requested[0].endsWith('/site/assets/timber.glb.gz'), requested[0]);
  assert.ok(requested[1].endsWith('/site/assets/timber-lite.glb.gz'), requested[1]);
});

// A query on the import URL gives a fresh module instance, so these cases start with an empty loadModel cache.
async function freshLoadModel(tag) {
  const module = await import(new URL('../site/render/wolf/model.js?' + tag, import.meta.url));
  return module.loadModel;
}

test('loadModel takes the plain-GLB branch for an uncompressed response', async () => {
  const load = await freshLoadModel('plain');
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(files.timber.bytes);
  try {
    assert.equal((await load(false)).size, 41);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('loadModel resolves null with one warning when the asset is unavailable, and the next call fetches again', async () => {
  const load = await freshLoadModel('unavailable');
  const realFetch = globalThis.fetch;
  const realWarn = console.warn;
  const warnings = [];
  globalThis.fetch = async () => new Response(null, { status: 503 });
  console.warn = (...parts) => warnings.push(parts);
  try {
    assert.equal(await load(true), null);
    assert.equal(warnings.length, 1);
    assert.equal(warnings[0][0], 'Building the mechanical rig locally.');
    assert.match(String(warnings[0][1]), /Unavailable model 503/);
    globalThis.fetch = async () => new Response(files['timber-lite'].bytes);
    assert.equal((await load(true)).size, 41);
  } finally {
    globalThis.fetch = realFetch;
    console.warn = realWarn;
  }
});
