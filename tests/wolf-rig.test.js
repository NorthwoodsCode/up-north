// New test for the wolf surface (forge, coat, pelt, wolf): import under Node, rig counts, the 41 part names and per-part geometry hashes.
// tests/golden/rig-parts.json was recorded from the port (tools/export-wolf.mjs --record-rig) after a scratch comparison against OLD's
// rig showed identical output for all 82 parts (D-70). There are two goldens because they cover two things. rig-parts.json hashes the
// rig's own meshes (keys keep the ' shell' suffix): per part, SHA-256 of the '|'-joined SHA-256 digests of position, normal, alloy, lamp
// and index, 'none' where one is missing. wolf-parts.json (tests/wolf-model.test.js) hashes the decoded GLB parts (keys without the
// suffix): SHA-256 over the concatenated raw bytes of the same five arrays, and was recorded from OLD's exporter before the port.
// Rigs: the plain and detailed rigs come from tests/fixture-rig.js, shared because those cases only read names and counts; the pelt
// case poses the rig and attaches skin meshes to it, so it builds its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { winterWolf } from '../site/render/wolf/pelt.js';
import { winterCoat } from '../site/render/wolf/coat.js';
import { rigPartHashes } from '../tools/export-wolf.mjs';
import { fullRig, freshRig, plainRig } from './fixture-rig.js';

const GOLDEN_PATH = new URL('./golden/rig-parts.json', import.meta.url);

const PART_NAMES = [
  'Aperture -1 shell',
  'Aperture 1 shell',
  'Cervical pivot shell',
  'Fore-1 ankle shell',
  'Fore-1 knee shell',
  'Fore-1 motor shell',
  'Fore-1 paw shell',
  'Fore1 ankle shell',
  'Fore1 knee shell',
  'Fore1 motor shell',
  'Fore1 paw shell',
  'Hind-1 ankle shell',
  'Hind-1 knee shell',
  'Hind-1 motor shell',
  'Hind-1 paw shell',
  'Hind1 ankle shell',
  'Hind1 knee shell',
  'Hind1 motor shell',
  'Hind1 paw shell',
  'Mandible shell',
  'Optics -1 shell',
  'Optics 1 shell',
  'Pinna -1 shell',
  'Pinna 1 shell',
  'Skull shell',
  'Tail 0 shell',
  'Tail 1 shell',
  'Tail 2 shell',
  'Tail 3 shell',
  'Tail 4 shell',
  'Tail 5 shell',
  'Tail 6 shell',
  'Thorax shell',
  'Vertebra 0 shell',
  'Vertebra 1 shell',
  'Vertebra 2 shell',
  'Vertebra 3 shell',
  'Vertebra 4 shell',
  'Vertebra 5 shell',
  'Vertebra 6 shell',
  'Vertebra 7 shell'
];

test('the four wolf surface modules import under Node without a DOM', async () => {
  for (const name of ['forge', 'coat', 'pelt', 'wolf']) {
    const module = await import(`../site/render/wolf/${name}.js`);
    assert.ok(Object.keys(module).length > 0, name);
  }
});

test('the plain rig has 7 pins, 4 limbs, 7 tail joints and the root Timber', () => {
  const rig = plainRig();
  assert.equal(rig.pins.length, 7);
  assert.equal(rig.limbs.length, 4);
  assert.equal(rig.tail.length, 7);
  assert.equal(rig.root.name, 'Timber');
});

test('the detailed sculpted rig has the 41 GLB part names', () => {
  const rig = fullRig();
  const names = [];
  rig.root.traverse((object) => {
    if (object.isMesh) {
      names.push(object.name);
    }
  });
  assert.equal(names.length, 41);
  assert.deepEqual([...names].sort(), PART_NAMES);
});

test('winterWolf attaches skin meshes to rig joints and show() runs', () => {
  const rig = freshRig(true, true);
  const wolf = winterWolf(rig, {}, true);
  assert.ok(wolf.skin.length > 0);
  const joints = new Set();
  rig.root.traverse((object) => joints.add(object));
  for (const mesh of wolf.skin) {
    assert.ok(joints.has(mesh.parent), 'skin mesh parent is a rig object');
  }
  rig.pose(0.4, 1);
  wolf.show(0.4, 1);
  winterCoat(rig, {}, true);
});

test('per-part geometry hashes equal the golden recorded from the port (the port preserved geometry, D-70)', () => {
  const golden = JSON.parse(fs.readFileSync(GOLDEN_PATH, 'utf8'));
  assert.deepEqual(rigPartHashes(), golden);
});
