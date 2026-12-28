// Owns the explore scene: createWorld(canvas, {mode, reduce}) builds the WebGL2 renderer, the wolf and companion rigs and the lifted scene
// builders once, and render(s, {reduce, still}) draws one frame from the sim state (it never steps the sim; boot owns time).
// Rewritten small from OLD valley() and the explore path of OLD world.js (hardware, createWorld). Not carried: the software canvas view,
// the tour, journey, landmark and inspection views, the room, sleds, boats, the saucer, fieldworks, town and highway art, village and
// northern sites, brush, photo mode, aim marker, camp and field lights, the inspection depth prepass, harness and paw-pad shadows.
// Fields read from s that no carried subsystem writes yet: flush (ravens and powder; the sightings subsystem), shake (never set), the
// relay flags (false until M4b), pitch and zoom (camera defaults). A lost context makes render throw so the shell shows its error line.
import * as T from '../vendor/three.module.min.js';
import {graphics} from '../sim/quality.js';
import {ground, distance, cellSize, shoreDistance} from '../sim/region.js';
import {ease, bodyScale} from './wolf/motion.js';
import {createWolf} from './wolf/wolf.js';
import {winterWolf} from './wolf/pelt.js';
import {loadModel} from './wolf/model.js';
import {loadTextures, winterSky} from './wilderness.js';
import {wausauSky, cityAndSlopes, background} from './wausau.js';
import {forestFixtures} from './forest.js';
import {snowfall} from './snowfall.js';
import {terrain, streamScene, contacts} from './terrain.js';
import {landmarks} from './landmarks.js';
import {looseSnow, winterBreath} from './powder.js';
import {ravenFlock} from './wildlife.js';
import {drawFauna} from './fauna.js';
import {groundPose} from './stance.js';
import {followCamera} from './camera.js';
import {optics} from './optics.js';
import {reflectCamera} from './ice.js';
import {applyLight, skyAt} from './light.js';

// The companion is drawn within this many metres of the walker.
export const companionRange = 52;
// The drawing buffer stays at its travel size this long after the walker stops (seconds).
export const travelHold = .35;
// A still streams the whole tile window before it draws; this many calls are more than the 5x5 window needs.
const stillStreams = 30;

// Firefox names the renderer directly; Chromium's generic string needs the debug extension, so callers pass the unmasked name.
export function isSoftwareRenderer(name) {
  return /SwiftShader|llvmpipe|software/i.test(name ?? '');
}

// The lite GLB is chosen on the light tiers and on phones (D-31).
export function wantsLite(quality) {
  return quality.light || quality.compact;
}

export function companionVisible(s) {
  return !!s.companion && distance(s, s.companion) < companionRange;
}

// The device pixel ratio the drawing buffer uses: at least 1.45 on hardware, at most 1.6, and never more than the pixel budget allows.
export function bufferRatio(pixels, width, height, dpr, light) {
  return Math.min(Math.max(dpr, light ? 1 : 1.45), 1.6, Math.sqrt(pixels / (width * height)));
}

// Whether the walker counts as travelling at time t, given the last time it moved (or -1); a still never travels.
export function travelling(s, lastTravel, still = false) {
  return !still && s.time - lastTravel < travelHold;
}

// The last time the walker moved: s.time when it is moving or lifted, else the previous value; a clock that ran back resets it.
export function lastMoved(s, lastTravel) {
  if (s.time < lastTravel) lastTravel = -1;
  return s.pace > .1 || s.lift ? s.time : lastTravel;
}

// The pose record groundPose reads, filled from the walker (a missing field counts as 0, stamina as 1; a missing heading is the yaw).
export function walkerPose(s, out = {}) {
  out.x = s.x ?? 0;
  out.z = s.z ?? 0;
  out.heading = s.heading ?? s.yaw ?? 0;
  out.pace = s.pace ?? 0;
  out.lift = s.lift ?? 0;
  out.phase = s.phase ?? 0;
  out.turn = s.turn ?? 0;
  out.impact = s.impact ?? 0;
  out.skid = s.skid ?? 0;
  out.stamina = s.stamina ?? 1;
  return out;
}

class ShaderError extends Error {}

export async function createWorld(canvas, {mode = 'Auto', reduce = false} = {}) {
  const gl = canvas.getContext('webgl2', {alpha: true, antialias: false});
  if (!gl) throw new Error('WebGL unavailable');
  let gpu = gl.getParameter(gl.RENDERER);
  if (gpu === 'WebKit WebGL') {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) gpu = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
  }
  const quality = graphics(mode, isSoftwareRenderer(gpu));
  const low = quality.light;
  const lite = wantsLite(quality);
  const [maps, asset] = await Promise.all([loadTextures(true, low), loadModel(lite)]);
  const model = asset ? (lite ? 'lite' : 'full') : 'procedural';

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(48, 1, .023, 150);
  scene.fog = new T.FogExp2(0x203b53, .024);
  scene.add(new T.HemisphereLight(0xeaf9ff, 0x5d82ab, 2));
  for (const [color, strength, x, y, z] of [[0xa0dcff, 3, -3, 6, -4], [0xfdd9bf, 2, 4, 4, 3], [0x71c9ff, 2, 0, 2, 4]]) {
    const light = new T.DirectionalLight(color, strength);
    light.position.set(x, y, z);
    scene.add(light);
  }
  const renderer = new T.WebGLRenderer({canvas, context: gl, alpha: true, antialias: false});
  // Programs link lazily, often on the first frame. Three logs a failed link and goes on with an unusable shader; fail loudly.
  renderer.debug.onShaderError = (context, program) => {
    throw new ShaderError(program.name ?? 'Could not link a game shader');
  };

  const wolf = createWolf(true, low, asset);
  scene.add(wolf.root);
  const lens = optics(renderer, scene, quality);
  const {sun, lighting} = lens;
  wolf.finish.horizon.value = maps.horizon;
  wolf.finish.metal.value = maps.alloy;
  wolf.finish.machining.value = maps.machining;
  Object.assign(wolf.finish, sun);
  const pelt = winterWolf(wolf, sun, low, false, false, maps.mask);

  const group = new T.Group();
  scene.add(group);
  const sky = winterSky(maps, low, lighting, undefined, wausauSky);
  sky.scale.setScalar(12.8);
  group.add(sky);
  const focus = new T.Vector2();
  const lights = cityAndSlopes(group, maps, lighting.uniforms);
  const forest = forestFixtures(group, sun);
  const flakes = snowfall(group, low);
  const reflection = new T.WebGLRenderTarget(1, 1);
  const mirror = new T.PerspectiveCamera();
  const toward = new T.Vector3();
  const land = new T.Group();
  group.add(land);
  const material = terrain(maps, low, sun, reflection, focus);
  const lake = material.uniforms;
  background(group, maps, focus, low, lake);
  const trees = streamScene(group, land, material, maps, low, lighting, focus);
  const sites = landmarks(group, maps, lighting);
  const wildlife = drawFauna(group);
  const snow = looseSnow(group);
  const breath = winterBreath(group);
  const ravens = ravenFlock(group);
  const friend = createWolf(false, true);
  group.add(friend.root);
  const coat = winterWolf(friend, sun, true, true, true, maps.mask);
  // lens.shadow hides the scene's route and grid for its depth pass; this scene has no grid.
  const grid = {visible: false};

  const pose = {};
  let screenW = 1;
  let screenH = 1;
  let budget = 0;
  let lastTravel = -1;
  let flush = null;
  let flushAt = 0;
  let lost = false;
  const onLost = event => {
    event.preventDefault();
    lost = true;
  };
  canvas.addEventListener('webglcontextlost', onLost);

  function resizeBuffer(moving) {
    const pixels = quality.budget(moving, true);
    if (pixels === budget) return;
    const ratio = bufferRatio(pixels, screenW, screenH, globalThis.devicePixelRatio ?? 1, low);
    // Three floors the buffer size but rounds the viewport; a fractional scale can draw a pixel outside the buffer in Firefox.
    renderer.setDrawingBufferSize(screenW, screenH, ratio);
    renderer.setViewport(0, 0, canvas.width / ratio, canvas.height / ratio);
    budget = pixels;
  }

  // The mirror pass: the lake shows the forest and sky, fading to the panorama inland.
  function reflect(s) {
    lake.mirrorWeight.value = low ? 0 : 1 - ease(10, 23, shoreDistance(s.x, s.z));
    if (!lake.mirrorWeight.value) return;
    const {x, y} = renderer.getDrawingBufferSize(lake.resolution.value);
    reflection.setSize(Math.ceil(x * quality.reflection), Math.ceil(y * quality.reflection));
    reflectCamera(mirror, camera, toward);
    const falling = flakes.mesh.visible;
    flakes.mesh.visible = false;
    land.visible = false;
    sky.position.copy(mirror.position);
    trees(s, 0);
    // The distant ice shares this target; unbind it during the mirror pass.
    lake.mirror.value = null;
    renderer.setRenderTarget(reflection);
    renderer.render(scene, mirror);
    lake.mirror.value = reflection.texture;
    renderer.setRenderTarget(null);
    flakes.mesh.visible = falling;
    land.visible = true;
    sky.position.copy(camera.position);
    trees(s, quality.tier);
  }

  function render(s, {reduce: reduced = reduce, still = null} = {}) {
    if (lost) throw new Error('WebGL context lost');
    const quiet = reduced || !!still;
    lastTravel = lastMoved(s, lastTravel);
    const moving = travelling(s, lastTravel, !!still);
    resizeBuffer(moving);
    const t = quiet ? 0 : s.time;
    applyLight(lighting.uniforms, s, quiet);
    lights(t, s);
    flakes.draw(s, quiet, renderer.domElement.height);
    forest(s);
    wildlife(s, quiet);
    snow(s, quiet);
    lighting.landscape(s.props, s.cx * cellSize, s.cz * cellSize, s.minutes, skyAt);
    // OLD's lane-space course offset, kept in the shaders byte for byte; 0 means no course.
    lighting.uniforms.course.value = 0;

    // The walker.
    walkerPose(s, pose);
    groundPose(wolf, pose, s.time, bodyScale, quiet);
    wolf.root.visible = true;
    wolf.finish.snow.value = s.coatSnow ?? 0;
    wolf.finish.wet.value = s.wet ?? 0;
    wolf.finish.damage.value = 0;
    wolf.finish.signal.value.set(1000, 1000);
    const storm = s.sky.storm ?? 0;
    pelt.show(s.time, quiet ? 0 : .58 + storm, 0, moving && quality.tier < 3, s.wet ?? 0);

    // The companion.
    const near = companionVisible(s);
    friend.root.visible = near;
    if (near) {
      const p = s.companion;
      friend.finish.snow.value = .21 + (s.sky.snow ?? 0) * .52;
      groundPose(friend, p, s.time, .61, quiet);
      coat.show(t, quiet ? 0 : .4 + storm, 0, distance(s, p) > 12);
    }
    breath(s, wolf, friend, quiet);
    contacts(lake, 0, pose, wolf);
    if (near) contacts(lake, 1, s.companion, friend);
    else {
      lake.wolves.value[1].set(1000, 1000, 0, 1);
      for (let i = 4; i < 8; i++) lake.paws.value[i].z = 0;
    }

    followCamera(camera, s, quiet);
    sky.position.copy(camera.position);
    if (still) for (let i = 0; i < stillStreams; i++) trees(s, quality.tier, true);
    else trees(s, quality.tier, true);
    sites(s, t, camera);
    // A new flush starts the raven flock; it is drawn for its first 4.6 s.
    if (s.flush !== flush) {
      flush = s.flush;
      flushAt = s.time;
    }
    if (flush) ravens(quiet ? 99 : s.time - flushAt, flush.x, ground(flush.x, flush.z), flush.z, 1);

    lens.shadow(group, grid, wolf.root.position.x, wolf.root.position.y, wolf.root.position.z, s.sky);
    reflect(s);
    lens.draw(camera, 0, false);
  }

  return {
    quality,
    model,
    resize(width, height) {
      screenW = Math.max(1, width);
      screenH = Math.max(1, height);
      camera.aspect = screenW / screenH;
      camera.updateProjectionMatrix();
      budget = 0;
      resizeBuffer(false);
    },
    render,
    dispose() {
      canvas.removeEventListener('webglcontextlost', onLost);
      lens.dispose();
      reflection.dispose();
      scene.traverse(o => {
        o.skeleton?.dispose();
        o.geometry?.dispose();
        if (Array.isArray(o.material)) for (const m of o.material) m.dispose();
        else o.material?.dispose();
      });
      for (const map of Object.values(maps)) map.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}
