// Ported from OLD tests/mechanics.test.js: kept the opening, amber vents, armor refit, gallop footing, compressed meshes,
// runtime coat and spine cases, and the seven inspection points staying finite. Dropped (not carried): camera parallax, jump and duck
// prompts, 'jump takes off anywhere on the ground', planted pads in lane changes, the under-ice camera, pressure marks with the run;
// adaptive quality is now tests/quality.test.js.
// Rigs: every case poses or dresses its rig, so each builds its own (tests/fixture-rig.js is for read-only cases).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { PerspectiveCamera, Vector3 } from '../site/vendor/three.module.min.js';
import { createWolf } from '../site/render/wolf/wolf.js';
import { openingShot } from '../site/render/wolf/cinema.js';
import { openingLength, plateDelay, scanPlane, bodyScale, gallopRate } from '../site/render/wolf/motion.js';
import { decodeModel } from '../site/render/wolf/model.js';
import { winterCoat } from '../site/render/wolf/coat.js';

function loadModel(lite) {
  const bytes = zlib.gunzipSync(fs.readFileSync(new URL(`../site/assets/timber${lite ? '-lite' : ''}.glb.gz`, import.meta.url)));
  return decodeModel(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
}

test('the opening lifts the shoulders first, keeps paws planted and frames the near eye', () => {
  for (const detail of [true, false]) {
    const wolf = createWolf(detail);
    const camera = new PerspectiveCamera(45, 1, .023, 150);
    wolf.root.rotation.y = Math.PI / 2;
    wolf.root.scale.setScalar(.74);
    for (let i = 0; i <= 86; i++) {
      const t = i * .1;
      wolf.pose(t, 0, 0, 0, t);
      wolf.root.updateMatrixWorld();
      const height = (joint) => joint.getWorldPosition(new Vector3()).y / .74;
      for (const { foot } of wolf.limbs) {
        const h = height(foot);
        assert.ok(h > .109 && h < .20);
        if (t < 2.4 || t > 4.8) {
          assert.ok(Math.abs(h - .111) < 1e-5);
        }
      }
      if (!i) {
        assert.ok(height(wolf.head) < .5);
      }
      if (i === 35) {
        assert.ok(height(wolf.limbs[0].upper) > height(wolf.limbs[2].upper) + .26);
      }
      for (const aspect of [.42, .462, .74, 1, 1.2, 1.78]) {
        camera.aspect = aspect;
        openingShot(wolf, camera, t);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        const eye = wolf.eyes[0].optic.getWorldPosition(new Vector3()).project(camera);
        if (t < .55) {
          assert.ok(Math.abs(eye.x) < .001 && Math.abs(eye.y) < .001);
        }
        assert.ok(Number.isFinite(eye.z));
        // Tall screens used to pull the lens behind the bank and below
        // the ice during the howl, then frame a tree instead of the wolf.
        assert.ok(Math.abs(camera.position.x) < 4.65 && camera.position.y > .14);
        if (t >= 5.8 && aspect <= .74) {
          const tip = wolf.tail.at(-1).getWorldPosition(new Vector3()).project(camera);
          assert.ok(Math.abs(eye.x) < .98 && Math.abs(tip.x) < .98);
        }
      }
    }
    assert.ok(wolf.power.value >= openingLength - .001);
    assert.ok(wolf.head.getWorldPosition(new Vector3()).y > 1.35);
  }
});

test('the amber vents ignite in sync with eight lifting shields, then settle for the chase', () => {
  const rig = createWolf(false, true);
  const vents = rig.lights.filter((light) => !light.side);
  assert.equal(vents.length, 8);
  let previous = 0;
  for (let i = 7; i >= 0; i--) {
    const { plate, bow } = rig.plates[i];
    const delay = plateDelay(i);
    const light = vents.find((o) => o.anchor.parent === plate);
    assert.ok(delay > previous);
    previous = delay;
    assert.equal(light.delay, delay);
    const t = delay + .18;
    rig.pose(t, 0, 0, 0, t);
    assert.equal(rig.power.value, t);
    assert.ok(plate.position.y > bow + .18);
    rig.pose(0);
    assert.ok(Math.abs(plate.position.y - bow) < .02);
  }
  assert.ok(rig.power.value > previous);
});

test('refitting the armor keeps the mechanical shell on both sides of the inspection light', () => {
  const wolf = createWolf(false, true);
  const shell = wolf.head.children.find((o) => o.isMesh);
  assert.equal(wolf.finish.clipScan.value, false);
  wolf.root.rotation.y = Math.PI / 2;
  wolf.root.position.set(1, 0, 5);
  for (const spread of [0, .34, .68, 0]) {
    wolf.pose(0, 0, spread);
    scanPlane(wolf, spread / .68);
    assert.ok(shell.visible);
    assert.equal(wolf.finish.clipScan.value, false);
    if (spread === .34) {
      assert.ok(Math.abs(wolf.finish.scan.value.z + 5) < 1e-6);
    }
  }
});

test('each paw bears weight without sliding during a straight gallop', () => {
  const wolf = createWolf();
  const p = new Vector3();
  const previous = new Map();
  const counts = [0, 0, 0, 0];
  for (let i = 0; i < 240; i++) {
    const t = i * Math.PI / 600;
    wolf.pose(t, 1);
    wolf.root.updateMatrixWorld();
    wolf.limbs.forEach((leg, j) => {
      leg.foot.getWorldPosition(p);
      assert.ok(p.y >= .111 - 1e-6);
      if (!leg.planted) {
        previous.delete(leg);
        return;
      }
      counts[j]++;
      assert.ok(Math.abs(p.y - .111) < 1e-6);
      const x = p.x * bodyScale + 10 * t / gallopRate;
      if (previous.has(leg)) {
        assert.ok(Math.abs(previous.get(leg) - x) < 1e-6);
      }
      previous.set(leg, x);
    });
  }
  for (const count of counts) {
    assert.ok(count >= 46 && count <= 50);
  }
});

// The part and pin counts (41 and 7) are asserted in tests/wolf-model.test.js; this keeps the rig-versus-model shape assertions.
test('both compressed meshes match the rig and retain powered surfaces', () => {
  let count = Infinity;
  for (const lite of [false, true]) {
    const model = loadModel(lite);
    const rig = createWolf(true, lite, model);
    assert.equal(rig.pins.length, 7);
    const width = (name) => {
      const part = model.get(name);
      part.computeBoundingBox();
      return part.boundingBox.max.z - part.boundingBox.min.z;
    };
    // Rear-facing pairs must be present in both the desktop and phone GLBs.
    for (const i of [0, 2, 4, 6]) {
      const { lamp, position } = model.get(`Vertebra ${i}`).attributes;
      for (const side of [-1, 1]) {
        assert.ok(lamp.array.some((delay, j) => delay > 0 && side * position.getZ(j) > .08 && position.getX(j) < -.34));
      }
    }
    const waist = width('Vertebra 3');
    assert.ok(waist < width('Vertebra 7') * .79 && waist < width('Vertebra 1') * .88);
    const brush = [3, 4, 5, 6].map((i) => width(`Tail ${i}`));
    assert.ok(brush.slice(1).every((w, i) => w < brush[i]));
    assert.ok(brush.at(-1) < brush[0] * .35);
    let triangles = 0;
    let powered = 0;
    for (const part of model.values()) {
      triangles += part.index.count / 3;
      if (part.attributes.lamp.array.some((v) => v > 0)) {
        powered++;
      }
      assert.ok(part.index.array.every((i) => i < part.attributes.position.count));
    }
    assert.ok(triangles > 30000 && triangles < count);
    assert.ok(powered > 6);
    count = triangles;
  }
});

test('runtime snow and fibers attach to the rig with bounded detail', () => {
  for (const lite of [false, true]) {
    const wolf = createWolf(true, lite, loadModel(lite));
    const { flakes, fibers, update } = winterCoat(wolf, {}, lite);
    assert.ok(flakes > 500 && fibers > 800);
    assert.ok(flakes * 4 + fibers * 3 < (lite ? 13000 : 95000));
    update(1.5, .3);
    let count = 0;
    wolf.root.traverse((m) => {
      if (m.name !== 'Surface detail') {
        return;
      }
      count += m.geometry.attributes.position.count;
      assert.equal(m.material.uniforms.snow, wolf.finish.snow);
      assert.ok(m.geometry.attributes.offset.array.every(Number.isFinite));
    });
    assert.equal(count, (flakes * 4 + fibers * 3) * 3);
  }
});

test('the spine flexes between the shoulders and pelvis during each stride', () => {
  const w = createWolf(false, true);
  const fore = w.limbs.find((l) => l.front && l.s === 1).upper;
  const rear = w.limbs.find((l) => !l.front && l.s === 1).upper;
  function pose(t) {
    w.pose(t, 1);
    return [fore.position.x, rear.position.x, w.plates[3].plate.position.y, w.tail[0].position.y];
  }
  const a = pose(Math.PI / 20);
  const b = pose(3 * Math.PI / 20);
  assert.ok(a[0] - b[0] > .06 && b[1] - a[1] > .04);
  assert.ok(a[2] - b[2] > .08 && b[3] - a[3] > .02);
  assert.deepEqual(pose(Math.PI / 20), a);
});

test('the seven inspection points stay finite through the run and explosion', () => {
  const rig = createWolf();
  assert.equal(rig.pins.length, 7);
  for (let t = 0; t < 1; t += .05) {
    rig.pose(t, 1, t, t);
    rig.root.updateMatrixWorld();
    rig.root.traverse((node) => {
      assert.equal(node.matrixWorld.elements.every(Number.isFinite), true);
    });
  }
});
