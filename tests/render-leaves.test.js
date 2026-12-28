// New test for the lifted render leaves (conifers, banks, batch, winter-ice, snowfall, powder): each imports under Node without a DOM
// and one cheap structural assertion each holds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, InstancedMesh, Object3D, Points, ShaderMaterial, Texture, Vector3 } from '../site/vendor/three.module.min.js';
import { clearCamera, conifers, crown } from '../site/render/conifers.js';
import { stoneAndSnow } from '../site/render/banks.js';
import { batch } from '../site/render/batch.js';
import { lakeIce } from '../site/render/winter-ice.js';
import { snowfall } from '../site/render/snowfall.js';
import { looseSnow, stoveSmoke, winterBreath } from '../site/render/powder.js';

const maps = {
  lake: new Texture(),
  inclusions: new Texture(),
  granite: new Texture(),
  graniteNormal: new Texture(),
  bark: new Texture(),
  needles: new Texture(),
  needleMask: new Texture(),
  fir: new Texture(),
};

test('a conifer crown has positions, uvs, branch data and an index inside the vertex range', () => {
  for (const type of [0, 3]) {
    const g = crown(type);
    const count = g.attributes.position.count;
    assert.ok(count > 1000);
    assert.equal(g.attributes.uv.count, count);
    assert.equal(g.attributes.branch.count, count);
    assert.ok(g.index.array.every((i) => i < count));
  }
  assert.match(clearCamera(), /gl_Position/);
});

test('conifers builds instanced meshes per stand and toggles detail and simple visibility', () => {
  const light = { uniforms: { weather: { value: [0, 0] }, course: { value: 0 } } };
  const stand = conifers(maps, false, light, null, null);
  const group = new Group();
  const plants = [
    { x: 1, y: 0, z: 2, h: 5, type: 1, near: true, angle: 0 },
    { x: 9, y: 0, z: 7, h: 4, type: 0, near: false, angle: 1 },
  ];
  const select = stand(group, plants);
  assert.equal(group.children.length, 3);
  assert.ok(group.children.every((mesh) => mesh instanceof InstancedMesh));
  select(true);
  const detailed = group.children.map((mesh) => mesh.visible);
  assert.equal(detailed.filter(Boolean).length, 2);
  select(false);
  const simple = group.children.map((mesh) => mesh.visible);
  assert.equal(simple.filter(Boolean).length, 2);
  assert.notDeepEqual(detailed, simple, 'the detail toggle swaps which meshes show');
});

test('stoneAndSnow carries the kind as a define and the texture uniforms', () => {
  const material = stoneAndSnow(maps, {}, 'wood');
  assert.ok(material instanceof ShaderMaterial);
  assert.equal(material.defines.WOOD, 1);
  assert.equal(material.uniforms.rock.value, maps.granite);
  assert.equal(material.uniforms.bark.value, maps.bark);
});

test('batch collects boxes into one instanced mesh per shape on finish', () => {
  const parent = new Object3D();
  const light = { climate: { value: 0 }, sunRay: { value: 0 }, shadowDepth: { value: 0 }, sunMatrix: { value: 0 }, texel: { value: 0 } };
  const furniture = batch(parent, light, new Vector3(3, 0, -4), 1.5, 0.5);
  assert.equal(parent.children[0], furniture.group);
  assert.equal(furniture.group.position.y, 1.5);
  furniture.box(0, 1, 0, 1, 2, 1, 0x805039);
  furniture.box(1, 1, 0, 1, 2, 1, 0x805039);
  furniture.rod(0, 0, 0, .1, 2, 0x26323a);
  furniture.finish();
  const meshes = furniture.group.children;
  assert.equal(meshes.length, 2);
  assert.deepEqual(meshes.map((mesh) => mesh.count), [2, 1]);
});

test('lakeIce returns a shader material with the lake uniforms and a rink define on request', () => {
  const plain = lakeIce(maps);
  assert.ok(plain instanceof ShaderMaterial);
  assert.equal(plain.uniforms.lake.value, maps.lake);
  assert.equal(plain.uniforms.veins.value, maps.inclusions);
  assert.equal(plain.uniforms.power.value, 0);
  assert.equal(plain.defines.RINK, undefined);
  assert.equal(lakeIce(maps, true).defines.RINK, 1);
});

test('snowfall returns a points mesh sized by quality and a draw function', () => {
  const parent = new Group();
  const high = snowfall(parent, false);
  const low = snowfall(new Group(), true);
  assert.ok(high.mesh instanceof Points);
  assert.equal(typeof high.draw, 'function');
  assert.equal(high.mesh.geometry.attributes.position.count, 12000);
  assert.equal(low.mesh.geometry.attributes.position.count, 4600);
  assert.ok(parent.children.includes(high.mesh));
});

test('powder builders add their meshes to the group and return update functions', () => {
  const group = new Group();
  assert.equal(typeof looseSnow(group), 'function');
  assert.ok(group.children.some((child) => child instanceof InstancedMesh));
  const smoke = new Group();
  assert.equal(typeof stoveSmoke(smoke, [{ x: 0, y: 3, z: 0 }]), 'function');
  assert.ok(smoke.children.length > 0);
  assert.equal(typeof winterBreath(new Group()), 'function');
});
