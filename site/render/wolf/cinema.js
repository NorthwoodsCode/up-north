// Ported from OLD site/lib/cinema.js: openingShot, submergedShot, flightRadius, chaseShot, createEffects and pawSpray, all kept (D-09);
// the arcade shots have no caller yet.
import * as T from '../../vendor/three.module.min.js';
import {ease, mix, openingLength} from './motion.js';
import {clamp} from '../../sim/util.js';

const V = T.Vector3;
const eye = new V();
const target = new V();
const from = new V();
const aim = new V();

// A continuous move on the wolf's left side. Aim in rig coordinates so the
// lens follows the eye through the first breath, independent of viewport size.
export function openingShot(rig, camera, t = openingLength) {
  const a = camera.aspect;
  const reveal = ease(.54, 2.64, t);
  const rise = ease(2.1, 4.91, t);
  const profile = ease(4.08, 6.58, t);
  const track = ease(6.23, openingLength, t);
  const portrait = 1 - ease(.54, 1.28, a);
  const {focus, optic} = rig.eyes[0];
  (focus ?? optic).getWorldPosition(eye);
  rig.root.worldToLocal(eye);
  target.set(1.605, .35 + ease(1.4, 2.81, t) * .56, -.07);
  target.lerp(new V(.61, 1.38, -.11), rise);
  target.lerp(new V(-.074, 1.25, 0), profile);
  target.lerp(new V(mix(1.08, -.41, portrait), mix(1.07, -.36, portrait), 0), track);
  target.lerp(eye, 1 - reveal);
  let distance = .64 + reveal * 2.1 + rise * 2.22 + profile * .27 + track * 1.53;
  const horizontal = mix(.46, .89, profile) + .43 * rise * (1 - profile);
  // Pulling back to fit a tall screen would take the camera into the
  // shoreline. Hold it inside the corridor and widen the lens instead.
  const frame = distance * Math.max(1, horizontal * 1.36 / a) * (1 + .16 * ease(1.15, .8, a) * profile);
  // A close portrait needs a little more room at the sides of the face.
  // Preserve the nose silhouette through the portrait pullback.
  const extra = portrait * reveal * (1 - profile) * 1.46;
  distance = Math.min(distance + extra, 5.6 + 1.16 * track);
  const square = ease(.8, 1.05, a) * (1 - ease(1.23, 1.56, a));
  const zoom = (frame + extra) / distance * (1 - .39 * portrait * portrait * track + .12 * square * profile);
  target.x += portrait * (reveal * (1 - profile) * .474 - .12 * profile * (1 - track)) - .21 * square * profile;
  target.y += reveal * (1 - rise) * .113;
  const azimuth = .563 - .286 * reveal + .47 * rise - .70 * profile - .886 * track;
  const elevation = .036 + .035 * reveal - .21 * rise + .178 * rise * (1 - profile) + .047 * profile + .257 * track;
  from.set(Math.sin(azimuth), elevation, -Math.cos(azimuth)).multiplyScalar(distance).add(target);
  rig.root.localToWorld(target);
  rig.root.localToWorld(from);
  const fov = 31 + 9 * reveal + 4 * rise + 2 * track;
  camera.fov = 2 * T.MathUtils.radToDeg(Math.atan(zoom * Math.tan(T.MathUtils.degToRad(fov * .5))));
  camera.position.copy(from);
  camera.lookAt(target);
  return target;
}

// Limit parallax while steering. A wide sweep can put the next beacon on
// the wrong side of the runner at the far end of a straightaway.
export function submergedShot(camera, run, progress) {
  const x = run.position * 3.1;
  const distance = Math.max(2.64, 2.85 / camera.aspect);
  camera.fov = 60;
  camera.position.set(x - distance, -1.34 - distance * .19 - .48 * (distance - 2.64), 1.63 - 2.42 * progress);
  camera.lookAt(x, .74, -.19);
}

export const flightRadius = a => Math.max(a < .74 ? 5.5 : 4.28, (a < .74 ? 3.6 : 4.95) / a);

export function chaseShot(camera, focus, run, q, bank, reduce) {
  const a = camera.aspect;
  const narrow = a < .74;
  const x = run.position * 3.1;
  const angle = bank * (a < 1 ? .72 : 1.4);
  const distance = mix(narrow ? 7.4 : 5.04, flightRadius(a), bank);
  const drift = reduce ? 0 : .59 * Math.sin(run.time * .67) * (1 - Math.abs(run.position));
  const trail = x + (drift - x * (narrow ? .32 : .54)) * (1 - bank) + Math.sin(angle) * distance;
  camera.fov = mix(camera.fov, narrow ? 68 : 56 - 4 * bank, q);
  camera.position.lerp(from.set(trail, 1.78 - .08 * bank, Math.cos(angle) * distance), q);
  camera.lookAt(focus.lerp(aim.set(x * (.73 + .27 * bank), 1.45 + .25 * bank, -3.75 * (1 - bank)), q));
}

export function createEffects() {
  const p = new V();
  const v = new V();
  const axis = new V();
  const muzzle = new V();
  const flakes = Array.from({length: 230}, (_, i) => {
    const a = 13.87 * i;
    const r = i % 11 / 11;
    const head = i >= 98;
    return {
      time: head ? 4.88 + r * .38 : 1.77 + r * 1.26,
      origin: new V(head ? Math.cos(a) * .28 : Math.sin(a) * .91, .12 + .057 * Math.cos(3 * a), Math.sin(a) * .32),
      velocity: new V(Math.cos(a) * 1.54, .43 + r * 1.61, Math.sin(a) * 1.67),
      life: .59 + (i % 17) * .037,
      head
    };
  });
  // Sample rigid body space at detachment, then integrate in world space.
  function emit(rig, k) {
    for (const particle of flakes) {
      const age = k - particle.time;
      if (age < 0) {
        particle.start = null;
        continue;
      }
      if (!particle.start && age < particle.life) {
        particle.start = particle.origin.clone();
        if (particle.head) {
          rig.head.localToWorld(particle.start);
        } else {
          particle.start.y += .44;
          rig.body.localToWorld(particle.start);
        }
      }
    }
  }
  function overlay(canvas, rig, cam, k) {
    const ctx = canvas.getContext('2d');
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const f = h * .5 / Math.tan(cam.fov * Math.PI / 360);
    function project(point) {
      p.copy(point).applyMatrix4(cam.matrixWorldInverse);
      if (p.z > -.05) {
        return false;
      }
      p.set(w * .5 - p.x * f / p.z, h * .5 + p.y * f / p.z, -f / p.z);
      return true;
    }
    function mist(x, y, r, rgb, a) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
      g.addColorStop(.26, 'rgba(' + rgb + ',' + .41 * a + ')');
      g.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const particle of flakes) {
      const age = k - particle.time;
      if (age < 0 || age > particle.life || !particle.start) {
        continue;
      }
      v.copy(particle.start).addScaledVector(particle.velocity, age);
      v.y -= 3.74 * age ** 2;
      if (v.y < 0 || !project(v)) {
        continue;
      }
      const r = clamp(p.z * .004, 1, 5);
      ctx.fillStyle = 'rgba(187,227,255,' + .76 * (1 - age / particle.life) + ')';
      ctx.fillRect(p.x, p.y, r, r * 1.6);
    }
    rig.breath.getWorldPosition(muzzle);
    axis.set(1, 0, 0).transformDirection(rig.jaw.matrixWorld);
    for (const start of [1.27, 5.76]) {
      for (let i = 0; i < 28; i++) {
        const age = k - start - i * .018;
        if (age < 0 || age > 1.08) {
          continue;
        }
        v.copy(muzzle).addScaledVector(axis, .08 + age * .84);
        v.y += age * (.23 + .14 * Math.cos(i * 1.27));
        v.x += age * .19 * Math.sin(i * .8);
        if (project(v)) {
          mist(p.x, p.y, (.033 + .248 * age) * p.z, '170,219,245', .049 * (1 - age / 1.08));
        }
      }
    }
    ctx.restore();
  }
  return {emit, overlay};
}
// The contact patch drifts back with the ice. Each clump of snow keeps the
// lateral position where it was kicked up, even if the runner changes lane.
export function pawSpray(route, wolf) {
  const count = 512;
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(count * 3), 3);
  const intensity = new T.BufferAttribute(new Float32Array(count), 1);
  const radius = new T.BufferAttribute(new Float32Array(count), 1);
  geometry.setAttribute('position', position);
  geometry.setAttribute('strength', intensity);
  geometry.setAttribute('radius', radius);
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: {height: {value: 1}},
    vertexShader: `
      attribute float strength,radius;
      uniform float height;
      varying float power;
      void main(){
        power=strength;
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(height*radius/max(.25,-p.z),1.,22.);
      }`,
    fragmentShader: `
      varying float power;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.68,.87,1.,power*(1.-smoothstep(.02,.49,d)));
      }`
  });
  const snow = new T.Points(geometry, material);
  snow.frustumCulled = false;
  route.add(snow);
  // Ice splinters tumble out through the powder. Keep the heavier chips
  // in a separate instanced batch so they can catch directional light.
  const chips = new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshStandardMaterial({color: 0xaad8ed, roughness: .19, metalness: .22, flatShading: true}), count / 8);
  chips.frustumCulled = false;
  route.add(chips);
  const m = new T.Object3D();
  const contact = new V();
  const grains = Array.from({length: count}, (_, i) => {
    const mist = i % 4 === 1;
    const chip = i % 8 === 0;
    const size = .006 + .009 * Math.cos(i * 13.15) ** 4;
    radius.setX(i, mist ? .068 : size);
    return {origin: new V(), born: -1, mist, chip, size};
  });
  const planted = new Map();
  let cursor = 0;
  let last = 0;
  return (time, height, reduce, velocity = 0) => {
    material.uniforms.height.value = height;
    snow.visible = time > 0 && !reduce;
    chips.visible = false;
    if (!snow.visible || time < last) {
      planted.clear();
      cursor = 0;
      for (const g of grains) {
        g.born = -1;
      }
    }
    last = time;
    if (!snow.visible) {
      return;
    }
    for (const leg of wolf.limbs) {
      if (!leg.planted || planted.get(leg) === leg.contact) {
        continue;
      }
      planted.set(leg, leg.contact);
      contact.set(.106, 0, 0);
      leg.foot.localToWorld(contact);
      const kick = leg.front ? .87 : 1.16;
      for (let i = 0; i < 56; i++) {
        const id = cursor++ % count;
        const g = grains[id];
        const angle = 2.4 * id;
        const speed = kick * (.37 + 1.31 * Math.cos(id * 7.92) ** 2);
        g.origin.copy(contact);
        g.origin.x += .066 * Math.sin(angle);
        g.origin.z += .063 * Math.cos(angle);
        g.dx = speed * (Math.sin(angle) + .29 * leg.s) - .37 * velocity;
        g.dy = (g.mist ? .36 : .68) * (.69 + speed * 1.44);
        g.dz = speed * (.93 + .62 * Math.cos(angle));
        g.born = time;
      }
    }
    chips.count = 0;
    let end = 0;
    grains.forEach(({born, origin, dx, dy, dz, mist, chip, size}, i) => {
      if (born < 0) {
        intensity.setX(i, 0);
        return;
      }
      const age = time - born;
      const y = .018 + dy * age - 4.905 * age * age;
      if (age < 0 || y <= 0) {
        intensity.setX(i, 0);
        return;
      }
      const travel = mist ? (1 - Math.exp(-age * 6)) / 6 : age;
      const x = origin.x + travel * dx;
      const z = origin.z + 10 * age + travel * dz;
      position.setXYZ(i, x, y, z);
      intensity.setX(i, (mist ? .16 : .83) * Math.max(0, 1 - age * (mist ? 4 : 1.64)));
      end = i + 1;
      if (chip) {
        m.position.set(x, y, z);
        m.scale.set(size, size * .39, size * 1.4);
        m.rotation.set(i + age * 21, i * 9, age * 34);
        m.updateMatrix();
        chips.setMatrixAt(chips.count++, m.matrix);
      }
    });
    geometry.setDrawRange(0, end);
    chips.visible = chips.count > 0;
    chips.instanceMatrix.needsUpdate = position.needsUpdate = intensity.needsUpdate = true;
  };
}
