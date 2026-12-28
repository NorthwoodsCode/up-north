// Ported from OLD site/lib/powder.js: kept looseSnow, stoveSmoke (no caller before the cabins at M4), winterBreath (whole file);
// imports re-pointed to ../sim; reformatted to D-30/D-71.
import * as T from '../vendor/three.module.min.js';
import {ground, shoreDistance} from '../sim/region.js';
import {seedStream} from '../sim/seed.js';

// Ballistic flecks stay in world space as the wolf moves away. Recycle a
// fixed pool so a long downhill sprint cannot grow the particle count.
export function looseSnow(group) {
  const flakes = new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({color: 0xc9ecff, transparent: true, opacity: .74, depthWrite: false}), 96);
  flakes.frustumCulled = false; group.add(flakes);
  const m = new T.Object3D();
  const random = seedStream(417);
  const pool = Array.from({length: 96}, () => ({at: -1}));
  let owner;
  let lastStep;
  let landed;
  let fracture;
  let shake;
  let flush;
  let index = 0;
  function emit(s, p, count, force) {
    const side = lastStep % 2 ? .24 : -.24;
    const x = p.x + (p === s ? side * Math.cos(s.heading) - .57 * Math.sin(s.heading) : 0);
    const z = p.z + (p === s ? side * Math.sin(s.heading) + .57 * Math.cos(s.heading) : 0);
    const y = ground(x, z) + .065;
    for (let i = 0; i < count; i++) {
      const f = pool[index++ % pool.length];
      const angle = random() * 6.28;
      const v = force * (.6 + random() * 2.1);
      f.x = x; f.y = y; f.z = z; f.at = s.time; f.size = (.014 + random() * .036) * force;
      f.vx = v * Math.cos(angle) - .13 * s.vx; f.vz = v * Math.sin(angle) - .13 * s.vz;
      f.vy = (.68 + random() * 2.6) * force; f.floor = y - .1;
      if (p.h) {
        f.x += Math.cos(angle) * v; f.z += Math.sin(angle) * v;
        f.y += .8 + random() * Math.min(3, p.h * .43); f.vy = -random();
      }
    }
  }
  return (s, reduce) => {
    if (owner !== s) {
      owner = s; lastStep = -1; landed = s.landed; fracture = null;
      for (const f of pool) f.at = -1;
    }
    flakes.count = 0;
    if (reduce) return;
    if (s.flush && s.flush !== flush) {flush = s.flush; emit(s, flush, 42, 1.1);}
    if (s.shake && s.shake !== shake) {shake = s.shake; emit(s, shake, 68, .87);}
    if (s.landed !== landed) {landed = s.landed; emit(s, s, 28, 1.15);}
    if (s.fracture && s.fracture !== fracture) {fracture = s.fracture; emit(s, fracture, 42, 1.55);}
    const step = Math.floor(s.phase / Math.PI);
    if (!s.lift && s.pace > 3.1 && step !== lastStep) {
      lastStep = step;
      emit(s, s, s.pace > 7 ? 11 : 5, (shoreDistance(s.x, s.z) < 0 ? .52 : .71) + s.skid * .82);
    }
    for (const f of pool) {
      const age = s.time - f.at;
      if (age > .65) continue;
      const y = f.y + (f.vy - age * 7.5) * age;
      if (y < f.floor) continue;
      m.position.set(f.x + age * f.vx, y, f.z + age * f.vz);
      m.rotation.set(age * 4, index + age * 6, age * 3);
      m.scale.setScalar(f.size * (1 - age / .65)); m.updateMatrix(); flakes.setMatrixAt(flakes.count++, m.matrix);
    }
    flakes.instanceMatrix.needsUpdate = true;
  };
}

// One instanced draw per mist source. The shader reads radius and opacity
// from the scale, keeping the billboard facing the reflection camera too.
function mistBatch(group, count) {
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 st;
      varying float opacity;
      void main(){
        st=position.xy;
        vec4 center=modelViewMatrix*instanceMatrix[3];
        center.xy+=st*instanceMatrix[0].x;
        opacity=instanceMatrix[1].y;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `
      varying vec2 st;
      varying float opacity;
      void main(){
        float soft=max(0.,1.-dot(st,st));
        gl_FragColor=vec4(.78,.891,.965,soft*soft*opacity);
      }`
  });
  const mist = new T.InstancedMesh(new T.PlaneGeometry(2, 2), material, count);
  mist.frustumCulled = false; mist.instanceMatrix.setUsage(T.DynamicDrawUsage); group.add(mist);
  return mist;
}

export function stoveSmoke(group, stacks) {
  const count = 16;
  const mist = mistBatch(group, count * stacks.length);
  const matrix = new T.Matrix4();
  return (s, t) => {
    mist.visible = t > 0;
    if (!mist.visible) return;
    // Age is derived from simulation time, so photos and pauses hold the plume.
    const breeze = 1.9 + 6 * s.sky.storm;
    stacks.forEach(({x, y, z}, i) => {
      for (let j = 0; j < count; j++) {
        const age = (t * .23 + i * .37 + j / count) % 1;
        const curl = age * Math.sin(12 * age - t * 1.5 + i);
        matrix.makeScale(.18 + age * 1.29, .29 * (1 - age) ** 2, 1);
        matrix.setPosition(x + breeze * age * age + .42 * curl, y + 4.4 * age + .18 * curl, z + .39 * curl);
        mist.setMatrixAt(i * count + j, matrix);
      }
    });
    mist.instanceMatrix.needsUpdate = true;
  };
}

// Record the muzzle in world space so a puff stays behind during a turn.
export function winterBreath(group) {
  const mist = mistBatch(group, 32);
  const pool = Array.from({length: mist.count}, () => ({at: -2, p: new T.Vector3(), v: new T.Vector3()}));
  const matrix = new T.Matrix4();
  const last = [-1, -1];
  let owner;
  let index = 0;
  function breathe(s, p, rig, i) {
    if (!rig.root.visible || s.time - last[i] < .075) return;
    const fatigue = 1 - (p.stamina ?? 1);
    const effort = Math.min(1, fatigue + p.pace * .084);
    const blowing = Math.sin(2.03 * s.time + .86 * i) > .6 || effort > .35 && Math.sin(9 * s.time) > .36 ||
      s.time - p.howl < 1.3;
    if (!blowing) return;
    last[i] = s.time;
    const f = pool[index++ % pool.length];
    f.at = s.time; f.alpha = .094 + .087 * effort;
    rig.breath.getWorldPosition(f.p);
    f.v.set(1, 0, 0).transformDirection(rig.jaw.matrixWorld);
    f.p.addScaledVector(f.v, .096);
    f.v.multiplyScalar(.82 + .33 * effort);
    f.v.y += .22 + .074 * Math.cos(index * 1.45);
    f.v.x += .35 * (p.vx ?? 0) + .11 * Math.sin(index);
    f.v.z += .35 * (p.vz ?? 0) + .11 * Math.cos(index);
  }
  return (s, wolf, friend, reduce) => {
    mist.count = 0;
    if (owner !== s || reduce) {
      owner = s; last.fill(-1);
      for (const f of pool) f.at = -2;
    }
    if (reduce) return;
    breathe(s, s, wolf, 0);
    if (s.stage > 0) breathe(s, s.companion, friend, 1);
    const wind = s.sky.sheltered ? .055 : .27 + .61 * s.sky.storm;
    for (const f of pool) {
      const age = s.time - f.at;
      if (age < 0 || age >= 1) continue;
      const r = .061 + .305 * age;
      const opacity = f.alpha * (1 - age) * Math.min(1, age * 12);
      matrix.makeScale(r, opacity, 1);
      matrix.setPosition(f.p.x + age * (f.v.x + wind * age), f.p.y + age * (f.v.y + .156 * age), f.p.z + f.v.z * age);
      mist.setMatrixAt(mist.count++, matrix);
    }
    if (mist.count) mist.instanceMatrix.needsUpdate = true;
  };
}
