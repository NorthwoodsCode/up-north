// Ported from OLD site/lib/anatomy.js: the wolf's skin mesh, flexors, fur and weights; seedStream now comes from sim/seed.js.
// D-30 reformatting: the named `attributes` arrays are the original inline attribute lists split out onto their own lines.
import * as T from '../../vendor/three.module.min.js';
import {seedStream} from '../../sim/seed.js';

const {sin, cos, PI, abs} = Math;
const V = (...v) => new T.Vector3(...v);
const smooth = T.MathUtils.smoothstep;

// A closed quad cage in thorax space, with four openings in the flanks.
// Subdivide positions and joint influences together so the armpits and
// groin stay welded even when the feet are at opposite ends of a stride.
function subdivide(vertices, faces) {
  const out = [];
  const quads = [];
  const edges = new Map();
  const around = vertices.map(() => ({faces: [], neighbors: []}));
  function average(ids) {
    const point = vertices[ids[0]].map(() => 0);
    for (const id of ids) {
      vertices[id].forEach((x, i) => point[i] += x / ids.length);
    }
    return point;
  }
  const centers = faces.map(average);
  const key = (a, b) => Math.min(a, b) * vertices.length + Math.max(a, b);
  faces.forEach((face, f) => face.forEach((a, i) => {
    const b = face[(i + 1) % face.length];
    const k = key(a, b);
    around[a].faces.push(f);
    around[a].neighbors.push(b);
    if (!edges.has(k)) {
      edges.set(k, {a, b, faces: []});
    }
    edges.get(k).faces.push(f);
  }));
  around.forEach(({faces, neighbors}, i) => {
    const n = neighbors.length;
    const adjacent = average(neighbors);
    out.push(vertices[i].map((x, j) => {
      let sum = 0;
      for (const f of faces) {
        sum += centers[f][j];
      }
      return ((n - 2) * x + adjacent[j] + sum / n) / n;
    }));
  });
  for (const edge of edges.values()) {
    const {a, b, faces: [l, r]} = edge;
    edge.id = out.push(vertices[a].map((x, i) => (x + vertices[b][i] + centers[l][i] + centers[r][i]) * .25)) - 1;
  }
  faces.forEach((face, f) => {
    const c = out.push(centers[f]) - 1;
    face.forEach((a, i) => {
      const next = face[(i + 1) % face.length];
      const prev = face[(i + face.length - 1) % face.length];
      quads.push([a, edges.get(key(a, next)).id, c, edges.get(key(prev, a)).id]);
    });
  });
  return [out, quads];
}

function buildCage(rig) {
  const bones = [];
  const inverse = [];
  const vertices = [];
  const faces = [];
  const flexors = [];
  function bind(bone, x = 0, y = 0, z = 0) {
    inverse.push(new T.Matrix4().makeTranslation(-x, -y, -z));
    return bones.push(bone) - 1;
  }
  function muscle(joint) {
    const bone = new T.Bone();
    joint.add(bone);
    return bone;
  }
  const lungs = muscle(rig.body);
  const spine = muscle(rig.body);
  const chest = bind(lungs);
  const loin = bind(spine);
  function point(x, y, z, one, two = one, f = 0) {
    const v = [x, y, z, ...new Array(bones.length).fill(0)];
    v[3 + one] = 1 - f;
    v[3 + two] += f;
    return vertices.push(v) - 1;
  }
  // All bones must be allocated before the first vertex is written.
  for (const leg of rig.limbs) {
    const {front, s, upper, knee, hock, foot} = leg;
    const x = front ? .779 : -.835;
    const y = front ? .015 : .033;
    const z = s * (front ? .357 : .319);
    const thigh = muscle(upper);
    const patella = muscle(knee);
    const heel = muscle(hock);
    const wrist = muscle(foot);
    const joints = [bind(thigh, x, y, z), bind(patella, x, y - .64, z), bind(knee, x, y - .64, z),
      bind(heel, x, y - 1.23, z), bind(hock, x, y - 1.23, z), bind(wrist, x, y - 1.546, z), bind(foot, x, y - 1.546, z)];
    flexors.push({leg, x, y, z, thigh, patella, heel, wrist, joints});
  }
  // x, centre height, dorsal / ventral radii, rib width
  const profile = [
    [-1.38, .105, .13, .17, .13], [-1.29, .08, .33, .30, .32], [-1.14, .064, .445, .389, .394],
    [-.86, .05, .49, .423, .419], [-.61, .072, .465, .426, .398], [-.38, .104, .429, .435, .343],
    [-.12, .091, .431, .481, .362], [.12, .054, .515, .552, .402], [.304, .035, .572, .593, .445],
    [.512, .028, .607, .641, .47], [.747, .045, .613, .639, .474], [.982, .082, .528, .563, .422],
    [1.163, .124, .395, .395, .334], [1.251, .169, .205, .211, .174]
  ];
  const holes = [1, 8];
  const back = profile.map(([x, y, top, base, r], i) => Array.from({length: 16}, (_, j) => {
    const side = Math.min(j, 16 - j);
    if (holes.some(h => i > h && i < h + 4) && side > 2 && side < 6) {
      return -1;
    }
    const a = j * PI / 8;
    return point(x, y + (cos(a) > 0 ? top : base) * cos(a), r * sin(a), loin, chest, smooth(x, -.52, .51));
  }));
  for (let i = 1; i < back.length; i++) {
    for (let j = 0; j < 16; j++) {
      const k = (j + 1) % 16;
      const quad = [back[i - 1][j], back[i - 1][k], back[i][k], back[i][j]];
      if (!quad.includes(-1)) {
        faces.push(quad);
      }
    }
  }
  faces.push(back[0].slice().reverse(), back.at(-1).slice());
  for (const {leg, x, y, z, joints} of flexors) {
    const {front, s} = leg;
    const base = front ? 8 : 1;
    const at = (i, j) => back[base + i][s > 0 ? j : 16 - j];
    let loop = [];
    for (let k = 0; k < 4; k++) {
      loop.push(at(k, 2));
    }
    for (let k = 0; k < 4; k++) {
      loop.push(at(4, k + 2));
    }
    for (let k = 0; k < 4; k++) {
      loop.push(at(4 - k, 6));
    }
    for (let k = 0; k < 4; k++) {
      loop.push(at(0, 6 - k));
    }
    // Distance below shoulder, fore-aft offset, muscle depth, half width,
    // height difference across the leg, joint, and blend to the next joint.
    const rings = [
      [.185, front ? -.05 : -.018, front ? .356 : .398, .225, .27, -1, .37],
      [.338, front ? -.043 : -.016, front ? .274 : .338, .196, .142, -1, .82],
      [.481, front ? -.031 : .009, front ? .19 : .25, .148, .043, 0, .08],
      [.585, front ? -.023 : .016, front ? .145 : .184, .126, 0, 0, .59],
      [.64, front ? -.019 : .018, front ? .143 : .158, .12, 0, 1, 0],
      [.72, 0, front ? .123 : .153, .114, 0, 1, .69],
      [.827, front ? .016 : -.012, front ? .109 : .147, .102, 0, 2, 0],
      [1.01, front ? .011 : -.021, front ? .088 : .114, .079, 0, 2, 0],
      [1.137, front ? .005 : -.018, front ? .082 : .094, .074, 0, 2, .28],
      [1.23, front ? -.008 : -.032, front ? .101 : .122, .086, 0, 3, 0],
      [1.296, -.006, .086, .077, 0, 3, .71],
      [1.402, 0, .078, .074, 0, 4, .075],
      [1.46, .012, .099, .093, 0, 4, .43],
      [1.512, .049, .154, .117, 0, 5, .56],
      [1.548, .067, .174, .133, 0, 6, 0],
      [1.609, .076, .163, .128, 0, 6, 0],
      [1.645, .075, .133, .109, 0, 6, 0]
    ];
    for (const [depth, shift, r, w, slope, j, f] of rings) {
      const ring = [];
      for (let k = 0; k < 16; k++) {
        const a = (k - 2) * PI / 8;
        const outer = cos(a);
        const flare = depth < .49 ? .039 * outer * outer : 0;
        ring.push(point(x + shift + r * sin(a), y - depth + slope * outer,
          z + s * (w * outer - flare), j < 0 ? (front ? chest : loin) : joints[j], joints[j + 1], f));
      }
      for (let k = 0; k < 16; k++) {
        const l = (k + 1) % 16;
        const quad = [loop[k], ring[k], ring[l], loop[l]];
        faces.push(s > 0 ? quad : quad.reverse());
      }
      loop = ring;
    }
    faces.push(s > 0 ? loop.reverse() : loop);
  }
  function animate() {
    const {breath, flex, speed} = rig.motion;
    lungs.scale.set(1, 1 + .024 * breath, 1 + .042 * breath);
    spine.position.y = .047 * flex;
    spine.scale.set(1, 1 - .036 * flex, 1 + .019 * flex);
    for (const {leg, thigh, patella, heel, wrist} of flexors) {
      // Half-angle bones preserve the outside arc at deep bends. The
      // quadriceps bunch on loading and stretch during the recovery.
      patella.rotation.z = -leg.knee.rotation.z * .5;
      heel.rotation.z = -leg.hock.rotation.z * .5;
      wrist.rotation.z = -leg.foot.rotation.z * .5;
      const effort = leg.load + .23 * speed * sin(leg.upper.rotation.z);
      thigh.scale.set(1 + .089 * effort, 1, 1 + .067 * effort);
    }
  }
  return {vertices, faces, bones, inverse, animate};
}

// Build once. Three's regular skinning path also deforms the depth pass.
export function anatomy(rig, paint, light, companion) {
  const cage = buildCage(rig);
  let {vertices, faces} = cage;
  if (!companion) {
    [vertices, faces] = subdivide(vertices, faces);
  }
  if (!light) {
    [vertices, faces] = subdivide(vertices, faces);
  }
  const pos = [];
  const normal = [];
  const coat = [];
  const uv = [];
  const ids = [];
  const weights = [];
  const indices = [];
  const sparse = [];
  const random = seedStream(2031);
  function influence(v) {
    const strongest = [];
    for (let i = 3; i < v.length; i++) {
      if (v[i] > .00001) {
        strongest.push(i);
      }
    }
    strongest.sort((a, b) => v[b] - v[a]);
    const sum = strongest.slice(0, 4).reduce((acc, i) => acc + v[i], 0);
    for (let j = 0; j < 4; j++) {
      const i = strongest[j];
      ids.push(i ? i - 3 : 0);
      weights.push(i ? v[i] / sum : 0);
    }
  }
  for (const v of vertices) {
    const [x, y, z] = v;
    pos.push(x, y, z);
    influence(v);
    const bib = smooth(x, .42, 1.03) * (1 - smooth(abs(z), .18, .44)) * smooth(-y, -.16, .29);
    const belly = smooth(-y, .01, .61) * (.77 + .23 * cos(x * 3.8));
    const sock = smooth(-y, .54, 1.13);
    // Dark saddle, grizzled flanks and a pale underside. Keep the pattern
    // in the bind pose so it flexes with the muscles during a stride.
    const cape = smooth(y, -.22, .44) * (.86 + .14 * sin(4 * x + 6 * abs(z)));
    const flank = smooth(abs(z), .16, .38) * (1 - smooth(y, .02, .35));
    const tone = .55 - .31 * cape + .165 * belly + .19 * bib + .108 * sock + .058 * flank
      + .023 * sin(9 * x + 5 * y) + .03 * cos(z * 12 - y * 8);
    coat.push(tone, 8, 0);
    uv.push(x - .45 * y, abs(z) * .75 + y);
  }
  for (const face of faces) {
    for (let i = 2; i < face.length; i++) {
      indices.push(face[0], face[i - 1], face[i]);
    }
  }
  const surface = indices.length;
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const normals = g.attributes.normal.array;
  for (const n of normals) {
    normal.push(n);
  }
  let hairs = 0;
  const a = V();
  const b = V();
  const c = V();
  const axis = V();
  const dir = V();
  const root = V();
  const n = V();
  const cross = V();
  // Sample the actual triangles. Each hair inherits its root's blend of
  // joint weights and keeps the same direction in the bind pose.
  const density = companion ? 65 : light ? 580 : 3600;
  for (let i = 0; i < surface; i += 3) {
    const ia = indices[i];
    const ib = indices[i + 1];
    const ic = indices[i + 2];
    a.fromArray(pos, ia * 3);
    b.fromArray(pos, ib * 3);
    c.fromArray(pos, ic * 3);
    const area = axis.subVectors(b, a).cross(cross.subVectors(c, a)).length() * .5;
    const count = Math.floor(area * density + random());
    for (let h = 0; h < count; h++) {
      const u = Math.sqrt(random());
      const v = random();
      const wa = 1 - u;
      const wb = u * (1 - v);
      const wc = u * v;
      root.copy(a).multiplyScalar(wa).addScaledVector(b, wb).addScaledVector(c, wc);
      n.fromArray(normals, 3 * ia).multiplyScalar(wa).addScaledVector(axis.fromArray(normals, 3 * ib), wb)
      .addScaledVector(axis.fromArray(normals, 3 * ic), wc).normalize();
      const {x, y, z} = root;
      const down = smooth(-y, .1, .74);
      const paw = smooth(-y, 1.39, 1.58);
      const short = random() < .51;
      const length = (.105 - .066 * down - .018 * paw) * (.69 + .55 * random()) * (short ? .49 : 1);
      const tuft = sin(19 * y + 5 * sin(x * 4) + 17 * z);
      dir.set(-1 + .87 * down + paw, -.28 - .76 * down + .21 * tuft + .11 * random(), .16 * cos(32 * z + 7 * x) + .1 * (random() - .5));
      dir.addScaledVector(n, -dir.dot(n) + (short ? .63 : .32) + random() * .26).normalize();
      cross.crossVectors(dir, n).normalize().multiplyScalar((light ? .0041 : .0021) * (.57 + random()) * (1 - .56 * paw));
      const tone = coat[ia * 3] * wa + coat[ib * 3] * wb + coat[ic * 3] * wc + (random() - .5) * .17 + .034 * tuft;
      const base = pos.length / 3;
      const blend = vertices[ia].map((q, j) => wa * q + wb * vertices[ib][j] + wc * vertices[ic][j]);
      influence(blend);
      function strand(t, side) {
        const lift = length * .32 * t * (1 - t) - .002;
        pos.push(
          x + length * t * dir.x + cross.x * side + lift * n.x,
          y + length * t * dir.y + cross.y * side + lift * n.y,
          z + length * t * dir.z + cross.z * side + lift * n.z
        );
        normal.push(n.x, n.y, n.z);
        coat.push(tone + .108 * t - .05, 8, t * length * 7);
        uv.push(x - .45 * y - length * t, abs(z) * .75 + y);
        if (pos.length / 3 > base + 1) {
          for (let k = 0; k < 4; k++) {
            ids.push(ids[base * 4 + k]);
            weights.push(weights[base * 4 + k]);
          }
        }
      }
      strand(0, -1);
      strand(0, 1);
      if (!light && !short) {
        strand(.5, -.52);
        strand(.5, .52);
        indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
      }
      strand(1, 0);
      const tip = pos.length / 3 - 1;
      indices.push(tip - 2, tip - 1, tip);
      if (hairs++ % (light ? 4 : 7) === 0) {
        sparse.push(base, base + 1, tip);
      }
    }
  }
  const attributes = [['position', pos, 3], ['normal', normal, 3], ['uv', uv, 2], ['coat', coat, 3], ['skinWeight', weights, 4]];
  for (const [key, array, dim] of attributes) {
    g.setAttribute(key, new T.Float32BufferAttribute(array, dim));
  }
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(ids, 4));
  g.setIndex(indices.concat(indices.slice(0, surface), sparse));
  g.userData = {surface, full: indices.length, chase: surface + sparse.length};
  const mesh = new T.SkinnedMesh(g, paint);
  mesh.name = 'Winter coat';
  mesh.frustumCulled = false;
  rig.body.add(mesh);
  mesh.bind(new T.Skeleton(cage.bones, cage.inverse), new T.Matrix4());
  return {mesh, hairs, animate: cage.animate};
}
