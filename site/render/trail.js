// Ported from OLD site/lib/trail.js: kept companions and packShadows; dropped obstacles and the course geometry (the arcade is not
// carried). companions() is the arcade pack choreography, kept for the opening cinematic; it has no first-act caller yet.
// PACK_ENTER, PACK_LEAVE and RIDGE_JUMP_TIME are const bindings with the same values the literals had in OLD.
// The updater takes a plain run object {time, discovery}. packShadows needs nothing from banks.js, so no bank helper is lifted at M2b.
import * as T from '../vendor/three.module.min.js';
import {winterWolf} from './wolf/pelt.js';
import {createWolf} from './wolf/wolf.js';
import {ease, gallopRate, bodyScale} from './wolf/motion.js';
import {crossings} from './wolf/pose.js';

const PACK_ENTER = 25;
const PACK_LEAVE = 39;
// crossings[3] is the pressure ridge at 35.2, the literal OLD used here.
const RIDGE_JUMP_TIME = crossings[3].time;

// Companions can be well beyond the hero shadow camera. Project a broad
// penumbra under each rib cage and a tighter patch at each planted paw.
function packShadows(route, count) {
  const ground = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const opacity = new T.InstancedBufferAttribute(new Float32Array(count * 5), 1);
  ground.setAttribute('weight', opacity);
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 p;
      varying float shade;
      attribute float weight;
      void main(){
        p=uv*2.-1.;shade=weight;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      varying float shade;
      void main(){
        float fade=1.-smoothstep(0.,1.,dot(p,p));
        gl_FragColor=vec4(.008,.029,.053,shade*fade*fade);
      }`
  });
  const shadows = new T.InstancedMesh(ground, material, count * 5);
  shadows.frustumCulled = false;
  shadows.name = 'Pack shadows';
  route.add(shadows);
  const m = new T.Object3D();
  const point = new T.Vector3();
  function patch(x, z, width, length, weight) {
    m.position.set(x, .009, z);
    m.scale.set(width, 1, length);
    m.updateMatrix();
    opacity.setX(shadows.count, weight);
    shadows.setMatrixAt(shadows.count++, m.matrix);
  }
  return {
    begin() {
      shadows.count = 0;
    },
    add(wolf) {
      const {x, y, z} = wolf.root.position;
      patch(x - .12, z + .18, .82 + y * .45, 1.62 + y * .54, .58 / (1 + 3 * y));
      for (const {foot} of wolf.limbs) {
        foot.getWorldPosition(point);
        if (point.y > .32) {
          continue;
        }
        const weight = .86 * (1 - ease(.071, .32, point.y));
        patch(point.x, point.z - .046, .154 + point.y * .42, .22 + point.y * .52, weight);
      }
    },
    finish() {
      shadows.visible = shadows.count > 0;
      opacity.needsUpdate = true;
      shadows.instanceMatrix.needsUpdate = true;
    }
  };
}

// The pack of companions that run alongside; the middle one appears only once run.discovery is set.
export function companions(route, maps, light, sun) {
  const pack = [-1, 1, 0].flatMap((side, i) => {
    if (light && side === 1) {
      return [];
    }
    const wolf = createWolf(false, true);
    route.add(wolf.root);
    wolf.finish.horizon.value = maps.horizon;
    wolf.finish.metal.value = maps.alloy;
    wolf.finish.machining.value = maps.machining;
    Object.assign(wolf.finish, sun);
    wolf.root.scale.setScalar(.61 - i * .02);
    wolf.root.rotation.y = Math.PI / 2;
    return {side, wolf, i, pelt: winterWolf(wolf, sun, true, !side, true, maps.mask)};
  });
  const shadows = packShadows(route, pack.length);
  return run => {
    const t = run.time;
    shadows.begin();
    for (const {wolf, side, i, pelt} of pack) {
      const enter = ease(PACK_ENTER + i * .67, PACK_ENTER + 3 + i * .67, t);
      const leave = ease(PACK_LEAVE, PACK_LEAVE + 4 + i, t);
      wolf.root.visible = enter > 0 && leave < 1 && (side !== 0 || run.discovery);
      if (!wolf.root.visible) {
        continue;
      }
      const x = (side || 1) * (side ? 5.12 : 6.45);
      const z = 7 - 11 * enter + Math.sin(t * 1.21 + i * 3) * 1.56 + 13 * leave - (side ? 0 : 3);
      wolf.root.position.set(x + .25 * Math.sin(t * 2), 0, z);
      const jump = Math.max(0, 1 - ((t - RIDGE_JUMP_TIME - z / 10) / .51) ** 2);
      wolf.root.position.y += jump * .68;
      // Take shorter, faster strides when a smaller wolf catches up.
      // The moving road advances 10 metres per simulation second.
      const distance = t * 10 - z;
      const stride = distance * .1 * gallopRate * bodyScale / wolf.root.scale.x;
      wolf.pose(stride + i * 3.7, 1 - .81 * jump, 0, jump);
      pelt.show(t, 1, 0, true);
      shadows.add(wolf);
    }
    shadows.finish();
  };
}
