// New test for the lifted composite render modules (wilderness, wausau, forest): each imports under Node without a DOM and builds
// its meshes from fake maps and uniforms. loadTextures needs a DOM, so only its texture name list is checked, against site/assets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  BufferGeometry, DataTexture, Group, InstancedMesh, Mesh, ShaderMaterial, Vector2, Vector3,
} from '../site/vendor/three.module.min.js';
import { loadTextures, vertex, winterSky } from '../site/render/wilderness.js';
import { background, cityAndSlopes, landscapeColor, relief, wausauSky } from '../site/render/wausau.js';
import { forestFixtures, forestStands } from '../site/render/forest.js';
import { barns, seedTray } from '../site/sim/habitats.js';
import { blocks, createTile, posts } from '../site/sim/region.js';

const texture = () => new DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
const maps = {};
for (const key of ['horizon', 'fir', 'lake', 'alloy', 'machining', 'inclusions', 'granite', 'graniteNormal', 'bark', 'mask']) {
  maps[key] = texture();
}
const lighting = { uniforms: { weather: { value: new Vector2() }, clouds: { value: texture() }, texel: { value: 0 } } };
const light = { climate: { value: new Vector3(1, 0, 0) }, sunRay: { value: new Vector3(0, 1, 0) } };

test('the three composite modules import without a DOM and export their builders', () => {
  assert.equal(typeof loadTextures, 'function');
  assert.equal(typeof winterSky, 'function');
  assert.match(vertex, /gl_Position/);
  assert.equal(typeof relief, 'function');
  assert.equal(typeof background, 'function');
  assert.equal(typeof cityAndSlopes, 'function');
  assert.match(wausauSky, /#define WAUSAU_SKY/);
  assert.match(landscapeColor, /foothills/);
  assert.equal(typeof forestStands, 'function');
  assert.equal(typeof forestFixtures, 'function');
});

test('the texture names loadTextures asks for are the twelve files in site/assets', () => {
  const source = fs.readFileSync(new URL('../site/render/wilderness.js', import.meta.url), 'utf8');
  const start = source.indexOf('export async function loadTextures');
  const end = source.indexOf('return maps;', start);
  const body = source.slice(start, end);
  const names = [...body.split('names.push(').join('names = [').matchAll(/'([A-Za-z]+)'/g)].map((m) => m[1]);
  const keys = new Set(names.filter((name) => fs.existsSync(new URL(`../site/assets/${name}.webp`, import.meta.url))));
  const files = fs.readdirSync(new URL('../site/assets/', import.meta.url)).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5));
  assert.equal(files.length, 12);
  assert.deepEqual([...keys].sort(), files.sort());
  assert.match(body, /new URL\('\.\.\/assets\/' \+ key \+ '\.webp', import\.meta\.url\)/);
});

test('winterSky builds a back-face sphere with the horizon, focus and wind uniforms', () => {
  const focus = { value: 0 };
  const sky = winterSky(maps, false, lighting, focus, 'vec3 mountains(vec3 ray, float blur) { return vec3(0.); }');
  assert.ok(sky instanceof Mesh);
  assert.ok(sky.material instanceof ShaderMaterial);
  assert.equal(sky.material.uniforms.horizon.value, maps.horizon);
  assert.equal(sky.material.uniforms.focus, focus);
  assert.equal(sky.material.uniforms.wind, lighting.uniforms.weather);
  assert.equal(sky.material.uniforms.clouds, lighting.uniforms.clouds);
  assert.equal(sky.renderOrder, 10);
  const low = winterSky(maps, true, lighting, undefined, '');
  assert.ok(low.geometry.attributes.position.count < sky.geometry.attributes.position.count);
  assert.equal(low.material.uniforms.focus.value, 0);
});

test('relief returns the expected vertex count and attributes for the near and distant detail levels', () => {
  const near = relief(0, 0, 64, 8);
  assert.ok(near instanceof BufferGeometry);
  assert.equal(near.attributes.position.count, 9 * 9);
  assert.equal(near.attributes.terrain.itemSize, 3);
  assert.equal(near.attributes.groomed.count, 81);
  const deep = relief(0, -252, 64, 8, true, 128);
  assert.equal(deep.attributes.position.count, 9 * 17);
  assert.equal(deep.attributes.groomed, undefined);
  assert.equal(deep.attributes.normal.count, deep.attributes.position.count);
  const flat = relief(0, 0, 64, 8, true);
  const lowest = Math.min(...near.attributes.position.array.filter((_, i) => i % 3 === 1));
  assert.ok(Math.min(...flat.attributes.position.array.filter((_, i) => i % 3 === 1)) <= lowest - 1.2);
});

test('background adds the distant ground and instanced crowns to the group', () => {
  const group = new Group();
  const water = { climate: light.climate, sunRay: light.sunRay, lake: { value: maps.lake }, mirror: { value: null },
    mirrorWeight: { value: 0 }, resolution: { value: new Vector2(8, 8) } };
  background(group, maps, new Vector2(), true, water);
  assert.ok(group.children[0] instanceof Mesh);
  const crowns = group.children.filter((child) => child instanceof InstancedMesh);
  assert.ok(crowns.length >= 8);
  assert.ok(crowns.some((child) => child.count > 0));
  assert.equal(crowns[0].material.uniforms.fir.value, maps.fir);
});

test('cityAndSlopes instances the downtown blocks, masts and lamps and returns an updater for the relay state', () => {
  const group = new Group();
  const update = cityAndSlopes(group, maps, light);
  const meshes = group.children.filter((child) => child instanceof InstancedMesh);
  assert.ok(meshes.length >= 4);
  assert.ok(meshes.some((mesh) => mesh.count >= blocks.length));
  assert.ok(posts.length === 0 || meshes.some((mesh) => mesh.count >= posts.length));
  const facade = meshes.find((mesh) => mesh.material.uniforms?.restored);
  update(0, { relay: { city: false, lit: false } });
  assert.equal(facade.material.uniforms.restored.value, 0);
  update(1, { relay: { city: true, lit: true } });
  assert.equal(facade.material.uniforms.restored.value, 1);
});

test('forestStands instances one mesh per species on a tile and forestFixtures places and culls the barn, tray and windfall', () => {
  const uniforms = { weather: { value: new Vector2() }, course: { value: 0 } };
  const stand = forestStands(uniforms, true, new Vector2());
  const group = new Group();
  let tile;
  for (let cx = -8; cx < 8 && !tile; cx++) {
    const candidate = createTile(cx, 4);
    if (candidate.props.some((p) => p.tree && p.kind && p.kind !== 'sapling')) tile = candidate;
  }
  assert.ok(tile);
  stand(group, tile);
  assert.ok(group.children.length > 0);
  assert.ok(group.children.every((child) => child instanceof InstancedMesh && child.count > 0));
  const parent = new Group();
  const update = forestFixtures(parent, { climate: light.climate, sunRay: light.sunRay, shadowDepth: { value: 0 }, sunMatrix: { value: 0 },
    texel: { value: 0 } });
  assert.equal(parent.children.length, barns.length + 2);
  assert.ok(parent.children.every((child) => child.children.length > 0));
  update({ x: seedTray.x, z: seedTray.z });
  const visible = parent.children.filter((child) => child.visible);
  assert.ok(visible.length >= 1);
  update({ x: 5000, z: 5000 });
  assert.ok(parent.children.every((child) => !child.visible));
});
