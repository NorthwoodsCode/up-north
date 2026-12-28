// Ported from OLD tests/realism.test.js (line 200 on): the case 'bank geometry varies by outcrop and follows the curvature of forked
// wood' (rockShape, woodBuilder), with imports re-pointed to site/render/banks.js, plus a new case for instances.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, MeshBasicMaterial, SphereGeometry, Vector3 } from '../site/vendor/three.module.min.js';
import { instances, rockShape, woodBuilder } from '../site/render/banks.js';

test('bank geometry varies by outcrop and follows the curvature of forked wood', () => {
  for (const light of [true, false]) {
    const stone = rockShape(light, 1);
    const other = rockShape(light, 2);
    assert.notDeepEqual(stone.attributes.position.array, other.attributes.position.array);
    const wood = woodBuilder(light);
    const curve = wood.limb(new Vector3(), new Vector3(0, 0, 2), .18, .06, new Vector3(0, .6, 0));
    assert.ok(curve.getPointAt(.5).y > .25);
    for (const g of [stone, other, wood.geometry()]) {
      for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite));
      assert.ok(g.index.array.every((i) => i < g.attributes.position.count));
    }
  }
});

test('instances adds one mesh with one matrix per transform and nothing for an empty list', () => {
  const group = new Group();
  const geometry = new SphereGeometry(1, 4, 3);
  const material = new MeshBasicMaterial();
  assert.equal(instances(group, geometry, material, []), undefined);
  assert.equal(group.children.length, 0);
  const transforms = [0, 1, 2].map((i) => new Matrix4().makeTranslation(i, 0, 0));
  const mesh = instances(group, geometry, material, transforms);
  assert.equal(group.children.length, 1);
  assert.equal(group.children[0], mesh);
  assert.equal(mesh.count, 3);
  assert.equal(mesh.instanceMatrix.array[12 + 32], 2);
});
