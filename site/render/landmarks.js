// Ported from OLD site/lib/valley.js (landmarks and frozenShards), with glow and mesh from ./glow.js: kept the den arch, the
// beacon lamp, the crystal clusters and the Signal station mast; dropped fieldRepairs and the gameplay targets (s.targets, broken state,
// the lock repairs; none carried). New: the clusters stand at region.crystals and the mast at region.tower, not at target positions.
// The ski-hill mast of region.mast is drawn by wausau.js with the slopes, not here. Reformatted to D-30/D-71.
import * as T from '../vendor/three.module.min.js';
import {wausauSky} from './wausau.js';
import {rockShape, stoneAndSnow} from './banks.js';
import {mesh, glow} from './glow.js';
import {den, archZ, ground, tower, crystals, distance} from '../sim/region.js';

const {sin, cos} = Math;

const basic = color => new T.MeshBasicMaterial({color});
const surface = color => new T.MeshStandardMaterial({color, roughness: .86});

// Rough, tapered prisms catch thin highlights along their broken faces.
function frozenShards(maps) {
  const geometry = new T.CylinderGeometry(.54, .78, 2.9, 6, 3, false);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const tip = y > 1;
    const base = y < -1;
    pos.setXYZ(i, x * (tip ? .48 : base ? .72 : 1) + .12 * y, y + .27 * x - .23 * z, z * (tip ? .42 : 1));
  }
  geometry.computeVertexNormals();
  function material(trapped) {
    return new T.ShaderMaterial({
      transparent: trapped, uniforms: {veins: {value: maps.inclusions}, lake: {value: maps.lake},
        horizon: {value: maps.horizon}, opacity: {value: trapped ? .69 : 1}},
      vertexShader: `
        varying vec3 point,n;
        varying vec2 st;
        void main(){
          vec4 p=modelMatrix*vec4(position,1.);
          n=normalize(mat3(modelMatrix)*normal);
          point=p.xyz;st=uv;
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
      fragmentShader: `
        ${wausauSky}
        uniform sampler2D veins,lake;
        uniform float opacity;
        varying vec3 point,n;
        varying vec2 st;
        void main(){
          vec3 ray=normalize(point-cameraPosition),normal=normalize(n);
          vec3 reflected=mountains(reflect(ray,normal),1.);
          float frost=texture2D(lake,st*vec2(1.7,.63)).g;
          float crack=texture2D(veins,st*vec2(1.4,.74)).r;
          float rim=pow(1.-abs(dot(normal,ray)),2.);
          vec3 ice=mix(vec3(.023,.11,.26),vec3(.21,.73,.87),st.y*.68+frost);
          ice+=reflected*.42+vec3(.69,.93,1.)*(.57*rim+crack*1.25);
          gl_FragColor=vec4(ice,opacity);
        }`
    });
  }
  const clear = material(true);
  const blue = material(false);
  return (cluster, trapped) => {
    for (let j = -2; j <= 2; j++) {
      const side = Math.abs(j);
      const size = 1.32 - .25 * side + .09 * sin(9 * j);
      const shard = mesh(cluster, geometry, trapped ? clear : blue, j * .63, size * 1.37, .31 * cos(j * 4));
      shard.rotation.set(.14 * sin(j), j * .93, -.16 * j);
      shard.scale.set(.88, size, .93);
    }
  };
}

// The den arch and its lamp, the crystal clusters and the Signal station mast. Returns update(s, t, camera): s is the sim state (x, z),
// t seconds, camera the three camera.
export function landmarks(group, maps, lighting) {
  const stone = stoneAndSnow(maps, lighting.uniforms);
  const rocks = [0, 1, 2].map(i => rockShape(false, i));
  const shards = frozenShards(maps);
  const metal = surface(0x243849);
  const light = basic(0xffbb61);
  const arch = new T.Group();
  arch.name = 'den-arch';
  group.add(arch);
  // Offset granite shelves frame the open passage between the two pillars.
  const y = ground(den.x, archZ);
  const blocks = [
    [-3.8, .63, 0, 2.02, 2.76, 1.56, -.24], [3.8, 1.15, .1, 1.83, 2.67, 1.52, .18],
    [-3.6, 2.86, .2, 2.12, 1.25, 1.62, .23], [2.5, 3.74, .32, 2.78, 1.1, 1.58, -.08],
    [-.89, 3.2, -.11, 3.44, .93, 1.33, .05], [.88, 4.26, .14, 2.33, .63, 1.5, .08],
    [3.87, .16, -1.34, 1.35, 1.2, 1, .06], [-3.13, -.13, -1.3, 1.06, 1.14, .85, -.15]
  ];
  for (const [i, [x, dy, z, w, h, d, roll]] of blocks.entries()) {
    const b = mesh(arch, rocks[i % 3], stone, den.x + x, y + dy, archZ + z);
    b.scale.set(w, h, d);
    b.rotation.set(.03 * i, .16 * cos(i), roll);
  }
  const beacon = new T.Group();
  beacon.name = 'beacon';
  group.add(beacon);
  const ember = glow(beacon);
  ember(2.3, ground(2.3, archZ - 2) + 1.42, archZ - 2, 2.3, 0xff9933, 1.05);
  const lamp = mesh(beacon, new T.OctahedronGeometry(.41), light, 2.3, ground(2.3, archZ - 2) + 1.4, archZ - 2);

  const clusters = crystals.map(([x, z], i) => {
    const cluster = new T.Group();
    cluster.name = 'crystal';
    group.add(cluster);
    const base = ground(x, z);
    cluster.position.set(x, base + .4, z);
    cluster.scale.setScalar(.52);
    const halo = glow(cluster);
    shards(cluster, false);
    return t => {
      cluster.rotation.y = t * .74;
      cluster.position.y = base + .4 + .14 * sin(t * 1.82 + i);
      halo(0, 1.76, 0, 4.6, 0x48e7ff, .82);
    };
  });

  // The Signal station: a slim mast with three lit equipment boxes and a cone lamp.
  const station = new T.Group();
  station.name = 'signal-station';
  station.position.set(tower.x, ground(tower.x, tower.z), tower.z);
  group.add(station);
  const beam = glow(station);
  mesh(station, new T.CylinderGeometry(.16, .32, 7, 10), metal, 0, 3.5, 0);
  for (let j = 0; j < 3; j++) {
    mesh(station, new T.BoxGeometry(1.26, 1, .65), metal, 0, 1 + j * 1.35);
    mesh(station, new T.BoxGeometry(1.32, .09, .74), light, 0, 1.3 + j * 1.35);
  }
  mesh(station, new T.ConeGeometry(.45, 1, 12), light, 0, 7.3, 0);
  beam(0, 7.35, 0, 3, 0xff8b33, 1.25);

  return (s, t, camera) => {
    // Cut away the roof when the camera is inside or behind the den.
    const {x, z} = camera.position;
    arch.visible = Math.min(Math.abs(x), Math.abs(s.x)) > 6 || Math.min(z, s.z) > archZ + 2.1 || Math.max(z, s.z) < archZ - 2.1;
    beacon.visible = distance(camera.position, lamp.position) > 2;
    lamp.rotation.y = t;
    clusters.forEach(draw => draw(t));
  };
}
