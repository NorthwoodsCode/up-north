// Ported from OLD site/lib/coat.js: winterCoat(), the snow flakes and fibres sampled from the posed plates; nothing cut.
// D-30 reformatting: the named `attributes` arrays are the original inline attribute lists split out onto their own lines.
import * as T from '../../vendor/three.module.min.js';
import {shade} from '../optics.js';

// Sample the actual plates in the starting pose. Snow attaches to up-facing
// triangles, so it follows the rotating head and back until the shake.
export function winterCoat(rig, sun, light) {
  const time = {value: 0};
  const wind = {value: 0};
  const material = new T.ShaderMaterial({
    uniforms: {...sun, time, wind, snow: rig.finish.snow}, side: T.DoubleSide,
    vertexShader: `
      uniform float time,wind,snow;
      attribute vec4 offset;
      attribute float variation;
      varying vec3 pos,N;
      varying float crystal,tone;
      void main(){
        vec3 p=position;
        crystal=step(0.,offset.w);
        tone=variation;
        if(crystal>.5){
          p+=offset.xyz*smoothstep(variation*.68,variation*.68+.34,snow);
        }else{
          float flex=sin(time*6.+position.x*5.+position.z*13.)*.008*wind;
          p+=offset.xyz+vec3(0.,flex,flex*.61)*(-offset.w);
        }
        pos=(modelMatrix*vec4(p,1.)).xyz;
        N=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader: `
      ${shade}
      varying vec3 pos,N;
      varying float crystal,tone;
      void main(){
        vec3 n=normalize(N),v=normalize(cameraPosition-pos);
        vec3 key=normalize(vec3(.55,.78,-.4));
        float glint=pow(max(0.,dot(n,normalize(key+v))),25.);
        float edge=pow(max(0.,1.-abs(dot(v,n))),2.);
        float lit=sunlight(pos+n*.008);
        float facing=max(0.,dot(n,key));
        vec3 flake=vec3(.74,.868,1.)*(.33+facing*.56+.19*tone+glint);
        vec3 hair=vec3(.57,.72,.86)*(.091+.178*tone+edge*.24+glint*.88)*(.44+facing*.68);
        gl_FragColor=vec4(mix(hair,flake,crystal)*lit,1.);
      }`
  });
  let state = 113;
  const random = () => ((state = state * 16807 % 2147483647) / 2147483647);
  const a = new T.Vector3();
  const b = a.clone();
  const c = a.clone();
  const edge = a.clone();
  const n = a.clone();
  const p = a.clone();
  const q = a.clone();
  const axis = new T.Vector3();
  const across = new T.Vector3();
  const side = new T.Vector3();
  const meshes = [];
  let flakes = 0;
  let fibers = 0;
  rig.pose(0, 0, 0, 0, 0);
  rig.root.updateMatrixWorld(true);
  rig.root.traverse(o => {
    if (o.isMesh && o.geometry.attributes.lamp && o.material.uniforms?.snow) {
      meshes.push(o);
    }
  });
  for (const mesh of meshes) {
    const joint = mesh.parent.name;
    const brow = joint === 'Skull';
    const neck = joint === 'Cervical pivot';
    const tail = joint.startsWith('Tail');
    if (!brow && !neck && !tail && !/^(Pinna|Vertebra)|paw$/.test(joint)) {
      continue;
    }
    const {position, lamp} = mesh.geometry.attributes;
    const index = mesh.geometry.index.array;
    const origin = [];
    const normals = [];
    const offsets = [];
    const variants = [];
    let tone;
    function vertex(d, factor, normal = n) {
      origin.push(p.x, p.y, p.z);
      normals.push(normal.x, normal.y, normal.z);
      offsets.push(d.x, d.y, d.z, factor);
      variants.push(tone);
    }
    for (let j = 0; j < index.length; j += 3) {
      if (lamp.getX(index[j])) {
        continue;
      }
      a.fromBufferAttribute(position, index[j]);
      b.fromBufferAttribute(position, index[j + 1]).sub(a);
      c.fromBufferAttribute(position, index[j + 2]).sub(a);
      n.crossVectors(b, c);
      const area = n.length() * .5;
      if (area < .000001) {
        continue;
      }
      n.normalize();
      const up = q.copy(n).transformDirection(mesh.matrixWorld).y;
      const canGrow = neck || tail || (brow && a.x < .045) || joint.startsWith('Pinna');
      const density = brow ? 1580 : neck ? 260 : 150;
      const count = Math.floor(area * density * (light ? .155 : 1) + random());
      for (let k = 0; k < count; k++) {
        const u = Math.sqrt(random());
        const v = random();
        p.copy(a).addScaledVector(b, u * v).addScaledVector(c, u * (1 - v));
        if ((brow && p.x < .2 && Math.hypot(p.z, p.y) < .337) ||
          (neck && Math.hypot(p.z, p.y - p.x * .5) < .395)) continue;
        tone = random();
        if (up > .24 && random() < up * .82) {
          const size = (.0017 + .0088 * random() ** 2) * (light ? 1.35 : 1);
          axis.set(random() - .5, 0, random() - .5).normalize().multiplyScalar(size);
          across.crossVectors(n, axis).normalize().multiplyScalar(size * .78);
          edge.copy(n).multiplyScalar(size * (.48 + random()));
          for (let l = 0; l < 4; l++) {
            vertex(axis, 1);
            vertex(edge, 1);
            vertex(across, 1);
            if (l % 2) {
              across.negate();
            } else {
              axis.negate();
            }
          }
          flakes++;
        } else if (canGrow && random() < .63) {
          // Two-segment tapered filaments bend at the tips with the wind.
          const length = (tail ? .147 : neck ? .097 : .06) * (.24 + random());
          axis.set(-1, .32 * (random() - .65), .36 * (random() - .5));
          if (joint.startsWith('Pinna')) {
            axis.set(-.36, 1, .11);
          }
          axis.addScaledVector(n, .31 - axis.dot(n)).normalize().multiplyScalar(length);
          across.crossVectors(axis, n).normalize().multiplyScalar(.001 + random() * .0021);
          side.copy(axis).multiplyScalar(.56).addScaledVector(n, length * .074);
          edge.copy(side).addScaledVector(across, .6);
          vertex(across, -.0001);
          vertex(edge, -.3);
          vertex(across.negate(), -.0001);
          vertex(across, -.0001);
          vertex(edge, -.3);
          vertex(side.addScaledVector(across, .6), -.3);
          vertex(side, -.3);
          vertex(edge, -.3);
          vertex(axis, -1);
          fibers++;
        }
      }
    }
    if (!origin.length) {
      continue;
    }
    const geometry = new T.BufferGeometry();
    const attributes = [
    ['position', origin, 3],
    ['normal', normals, 3],
    ['offset', offsets, 4],
    ['variation', variants, 1]
  ];
  for (const [name, array, size] of attributes) {
      geometry.setAttribute(name, new T.Float32BufferAttribute(array, size));
    }
    const detail = new T.Mesh(geometry, material);
    detail.name = 'Surface detail';
    mesh.add(detail);
  }
  return {
    flakes, fibers, update(t, strength) {
      time.value = t;
      wind.value = strength;
    }
  };
}
