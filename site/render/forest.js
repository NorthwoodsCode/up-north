// Ported from OLD site/lib/forest.js: kept template, forestStands, dairy and forestFixtures; batch now comes from ./batch.js
// and the habitat fixtures, distance and seedStream from the sim modules; reformatted to D-30/D-71.
import * as T from '../vendor/three.module.min.js';
import {clearCamera} from './conifers.js';
import {instances} from './banks.js';
import {winterLight} from './winter-light.js';
import {batch} from './batch.js';
import {seedStream} from '../sim/seed.js';
import {barns, seedTray, windfall} from '../sim/habitats.js';
import {distance} from '../sim/region.js';

const {cos, sin, PI} = Math;
const up = new T.Vector3(0, 1, 0);
const snow = 0xbfd6e3;

// One indexed template per species, shared across streamed tiles. The trunk
// is ten units tall. Fine branches taper down to triangular cross sections.
function template(kind, low) {
  const pos = [];
  const colors = [];
  const faces = [];
  const color = new T.Color();
  const random = seedStream(991 + kind.charCodeAt(0) * 7723);
  const a = new T.Vector3();
  const b = new T.Vector3();
  const q = new T.Quaternion();
  const v = new T.Vector3();
  function limb(start, end, r, tip, paint, n = 3) {
    a.fromArray(start);
    b.fromArray(end);
    q.setFromUnitVectors(up, v.subVectors(b, a).normalize());
    color.setHex(paint).convertLinearToSRGB();
    const base = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const rad = 2 * PI * i / n;
      for (const top of [false, true]) {
        v.set(sin(rad), 0, cos(rad)).applyQuaternion(q).multiplyScalar(top ? tip : r).add(top ? b : a);
        pos.push(v.x, v.y, v.z);
        colors.push(color.r, color.g, color.b);
      }
      const k = base + 2 * i;
      const j = base + 2 * ((i + 1) % n);
      faces.push(k, j, k + 1, j, j + 1, k + 1);
    }
  }
  function leaf(x, y, z, len, angle, w, paint) {
    const k = pos.length / 3;
    const dx = len * sin(angle);
    const dz = len * cos(angle);
    color.setHex(paint).convertLinearToSRGB();
    pos.push(x, y, z, x + dx * .5 + w * cos(angle), y + .2, z + dz * .5 - w * sin(angle),
      x + dx, y + .7, z + dz, x + dx * .5 - w * cos(angle), y + .36, z + dz * .5 + w * sin(angle), x + dx * .5, y + .52, z + dz * .5);
    for (let i = 0; i < 5; i++) colors.push(color.r, color.g, color.b);
    faces.push(k, k + 4, k + 1, k + 1, k + 4, k + 2, k + 2, k + 4, k + 3, k + 3, k + 4, k);
  }
  if (kind === 'leaves') {
    for (let i = 0; i < 7; i++) leaf(5 * random() - 2.5, .15, 4 * random() - 2, .86 + random(), i * 2.4, .52, i % 2 ? 0x924d21 : 0xbf772c);
  } else if (kind === 'cattails') {
    for (let i = 0; i < 8; i++) {
      const x = random() * .96 - .48;
      const z = random() * .7 - .35;
      const y = .55 + random() * .33;
      leaf(x, -.1, z, .15 + random() * .22, i * 2.4, .025, 0xb08541);
      if (i % 2) continue;
      const dx = random() * .24 - .12;
      limb([x, -.35, z], [x + dx, y + .24, z], .012, .006, 0xb68948);
      limb([x + dx * .81, y, z], [x + dx, y + .19, z], .039, .029, 0x653422, 6);
    }
  } else {
    const birch = kind === 'birch';
    const larch = kind === 'tamarack';
    const pine = kind === 'pine';
    const cedar = kind === 'cedar';
    const bark = birch ? 0xeee5d2 : pine ? 0xa2512b : cedar ? 0x725740 : kind === 'oak' ? 0x594536 : 0x695143;
    const high = pine || cedar ? 6 : 10;
    limb([0, -.65, 0], [0, 3.4, 0], .31, .217, bark, low ? 8 : 12);
    limb([0, 3.4, 0], [0, high, 0], .217, .023, bark, low ? 8 : 12);
    if (birch) {
      // Lift broken edges away from the trunk, with a dark inner curl.
      for (let i = 0; i < 13; i++) {
        const u = i * 2.4;
        const y = .31 + random() * 4.3;
        const r = .301 - .024 * y;
        const x = sin(u);
        const z = cos(u);
        limb([x * r, y, z * r], [x * (r + .041), y + .092, z * (r + .041)], .057, .033, 0xa07c5a, 5);
        limb([x * r, y + .041, z * r], [x * (r + .088), y + .175, z * (r + .088)], .062, .045, 0xf4e8cc, 5);
      }
    }
    const count = larch ? 33 : pine || cedar ? 7 : 14;
    for (let i = 0; i < count; i++) {
      const f = i / count;
      const u = i * 2.4 + random() * .44;
      const x = sin(u);
      const z = cos(u);
      const y = pine || cedar ? 1.7 + f * 3.4 : larch ? 1.76 + f * 7.9 : 3.1 + f * 6.2;
      const w = (pine || cedar ? .54 : larch ? 2.4 : 2.9) * (.65 + .4 * random()) * (1 - f * .77);
      const rise = pine || cedar ? .19 : larch ? .23 : Math.min(10 - y, (birch ? 1.45 : .92) * w);
      const elbow = [x * w * .58, y + rise * .32, z * w * .58];
      const tip = [x * w, y + rise, z * w];
      const r = (pine || cedar ? .045 : larch ? .053 : .13) * (1 - f * .78);
      limb([0, y, 0], elbow, r, r * .52, bark, 5);
      limb(elbow, tip, r * .53, .009, birch ? 0x8c7769 : bark);
      if (pine || cedar) continue;
      if (i % 3 !== 1) limb([0, y + .87 * r, 0], [elbow[0], elbow[1] + r * .5, elbow[2]], r * .57, r * .35, snow);
      for (let j = 0; j < (larch ? 3 : low ? 4 : 7); j++) {
        const t = .09 + random() * .809;
        const side = j % 2 ? 1 : -1;
        const off = elbow.map((n, k) => n + (tip[k] - n) * t);
        const size = w * (.13 + random() * .24);
        const twig = [off[0] + size * (.3 * x + side * z), off[1] + size * (larch ? .27 : 1.3), off[2] + size * (.3 * z - side * x)];
        limb(off, twig, .022, .006, 0x483733);
        if (!low && !larch) limb(twig, [twig[0] + size * x * .4, twig[1] + size * .31, twig[2] + size * z * .4], .012, .004, 0x483733);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const spread = kind === 'leaves' || kind === 'cattails' ? 0 : kind === 'pine' || kind === 'cedar' ? 1.24 : 2.31;
  geo.setAttribute('spread', new T.BufferAttribute(new Float32Array(pos.length / 3).fill(spread), 1));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return geo;
}

export function forestStands(uniforms, low, focus) {
  const shapes = new Map();
  const m = new T.Object3D();
  const material = new T.ShaderMaterial({
    uniforms: {...uniforms, focus: {value: focus}}, vertexColors: true, side: T.DoubleSide,
    vertexShader: `
      varying vec3 base,n,p;
      uniform vec2 focus;
      attribute float spread;
      void main(){
        ${clearCamera('spread*length(instanceMatrix[0].xyz)')}
        base=color;
        p=(instanceMatrix*vec4(position,1.)).xyz;
        mat3 basis=mat3(instanceMatrix);
        n=normalize(basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      ${winterLight}
      varying vec3 base,n,p;
      float hash(vec2 v){return fract(sin(dot(v,vec2(13.42,47.83)))*43758.545);}
      void main(){
        vec3 N=normalize(n),paint=base;
        vec2 uv=vec2(p.x+p.z*.71,p.y);
        float grain=hash(floor(uv*vec2(92.,43.)));
        if(base.r>.89){
          // Narrow horizontal lenticels and wider scars on paper birch.
          float y=uv.y*16.+.15*sin(uv.x*15.)+.28*grain;
          float pen=hash(vec2(floor(uv.x*6.+hash(vec2(floor(y)))+.33*grain),floor(y)));
          float scar=step(.71,pen)*step(fract(y),.16+.29*pen);
          paint*=.95-.71*scar-.09*grain;
        }else paint*=.77+.23*grain+.091*sin(uv.x*78.+4.*sin(p.y));
        float sun=max(dot(N,winterKey()),0.);
        vec3 c=paint*vec3(.78,.9,1.)*(.44+.19*N.y+.48*sun);
        float d=distance(p,cameraPosition);
        gl_FragColor=vec4(winterColor(mix(c,vec3(.1,.19,.26),1.-exp(-.00034*d*d)),d),1.);
      }`
  });
  return (group, tile) => {
    const lists = new Map();
    function add(p, tree) {
      if (!shapes.has(p.kind)) shapes.set(p.kind, template(p.kind, low));
      if (!lists.has(p.kind)) lists.set(p.kind, []);
      m.position.set(p.x, p.y, p.z);
      m.rotation.set(0, p.angle, 0);
      if (tree) m.scale.set(p.r / .31, p.h / 10, p.r / .31);
      else m.scale.setScalar(p.h);
      m.updateMatrix();
      lists.get(p.kind).push(m.matrix.clone());
    }
    for (const p of tile.props) if (p.tree && p.kind && p.kind !== 'sapling') add(p, true);
    for (const p of tile.cover) add(p, false);
    for (const [kind, list] of lists) instances(group, shapes.get(kind), material, list);
  };
}

function dairy(b) {
  const dark = 0x39271d;
  const timber = 0x967154;
  b.box(0, .12, 0, 10, .83, 7, 0x786d63);
  b.box(0, 1.91, 0, 9.7, 3.31, 6.8, dark);
  for (const side of [-1, 1]) {
    for (let i = -13; i <= 13; i++) {
      const x = i * .36;
      const h = 3.1 + 2.31 * (1 - Math.abs(x) / 5) - .13 * cos(i * 31);
      if (i === 8 || i === -10) continue;
      b.box(x, .48 + h / 2, 3.47 * side, .336, h, .14, i % 3 ? 0x963e29 : 0x662c1d, 0, 0, .021 * sin(i * 8));
    }
    b.box(side * 4.9, 2, 0, .2, 3.29, 6.84, 0x783021);
    b.box(side * 4.11, 2.22, 3.59, 1.13, 1.18, .09, timber);
    b.box(side * 4.11, 2.22, 3.65, .97, 1.04, .087, 0x211e1c);
    b.box(side * 4.11, 2.13, 3.72, 1.37, .14, .1, timber, 0, 0, -side * .42);
    b.box(side * 1.61, 1.8, 3.59, .22, 3.5, .17, timber);
    for (let i = -5; i <= 5; i++) {
      const z = i * .67;
      if (side > 0 && i >= 1 && i <= 3) {
        b.beam([0, 6, z], [5, 3.65, z], .086, timber);
        continue;
      }
      b.box(side * 2.52, 4.78, z, 5.88, .26, .657, dark, 0, 0, -side * .44);
      b.box(side * 2.52, 4.94, z, 5.98, .19 + .041 * sin(i), .7, snow, 0, 0, -side * .44);
    }
    b.beam([0, 5.89, 3.59], [side * 5.17, 3.45, 3.59], .124, timber);
  }
  b.box(0, 1.79, 3.57, 3.01, 3.01, .1, 0x1e1919);
  b.box(0, 3.46, 3.67, 9.98, .22, .21, timber);
  b.box(0, 4.51, 3.56, 1.25, 1.08, .15, dark);
  b.box(-.41, 4.48, 3.67, .7, 1.19, .09, 0x8b3323, 0, 0, .27);
  b.box(-1.21, 1.68, 3.74, 1.39, 2.85, .12, 0x8e4129, 0, 0, .16);
  b.beam([-1.51, .47, 3.84], [-.74, 2.95, 3.84], .085, timber);
  b.box(.75, .29, 3.8, 2.2, .35, .73, snow);
}

export function forestFixtures(parent, light) {
  const groups = [];
  function build(p, shape) {
    const b = batch(parent, light, p);
    shape(b);
    groups.push(b.finish());
  }
  for (const barn of barns) build(barn, dairy);
  build(windfall, b => {
    b.rod(0, .22, 0, .315, 6.5, 0x583321, 0, PI / 2);
    b.round(0, .489, .01, 3.26, .121, .22, snow);
    for (const side of [-1, 1]) b.rod(3.26 * side, .22, 0, .24, .022, 0xb18351, 0, PI / 2);
    for (let i = -2; i < 3; i++) b.beam([i, .24, 0], [i - .4, .79, .34 * sin(i)], .061, 0x5b4132);
  });
  build(seedTray, b => {
    b.rod(0, .66, 0, .062, 1.37, 0x6f472e);
    b.box(0, 1.35, 0, .88, .088, .76, 0x8d4f21);
    b.box(0, 1.43, 0, .57, .076, .46, 0xc89346);
    for (const side of [-1, 1]) {
      b.box(side * .308, 1.59, 0, .043, .45, .059, 0x714330);
      b.box(side * .22, 1.89, 0, .53, .1, .84, 0xb52e18, 0, 0, -side * .45);
      b.box(side * .22, 1.951, 0, .55, .067, .85, snow, 0, 0, -side * .45);
    }
  });
  return s => {for (const g of groups) g.visible = distance(s, g.position) < 85;};
}
