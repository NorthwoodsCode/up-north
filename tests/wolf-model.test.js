// New test for the exported wolf (D-50): both GLBs decode to 41 parts that match the rig and OLD's per-part hashes,
// and a re-export equals the golden. tests/golden/wolf-parts.json was recorded from OLD's rig, exported by OLD's
// exporter and decoded by model.js, before the port.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { createWolf } from '../site/render/wolf/wolf.js';
import { decodeModel } from '../site/render/wolf/model.js';
import { buildGlb } from '../tools/export-wolf.mjs';

const assetPath = (name) => new URL(`../site/assets/${name}.glb.gz`, import.meta.url);
const oldParts = JSON.parse(fs.readFileSync(new URL('./golden/wolf-parts.json', import.meta.url), 'utf8'));
const golden = JSON.parse(fs.readFileSync(new URL('./golden/wolf.json', import.meta.url), 'utf8'));
const sculpt = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../art/sculpt.json.gz', import.meta.url))));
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
  createWolf(true, false, null, sculpt).root.traverse((object) => {
    if (object.isMesh) {
      rigNames.push(object.name.replace(/ shell$/, ''));
    }
  });
  assert.equal(rigNames.length, 41);
  for (const name of NAMES) {
    const { model } = files[name];
    assert.equal(model.size, 41, name);
    assert.deepEqual([...model.keys()].sort(), [...rigNames].sort(), name);
    const rig = createWolf(true, name === 'timber-lite', model);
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
  createWolf(true, lite, null, sculpt).root.traverse((object) => {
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
