// Owns the explore boot: registers the subsystems in the fixture's order, creates the state and the world, runs the frame loop.
// The pure parts (still presets, the dt clamp, the quality mode, the subsystem list) are exported so tests can read them without a DOM.
import { register } from '../sim/registry.js';
import { createState, step } from '../sim/state.js';
import { winterTime } from '../sim/winter.js';
import { levels } from '../sim/quality.js';
import { clockSubsystem } from '../sim/clock.js';
import { walkerSubsystem } from '../sim/walker.js';
import { tilesSubsystem } from '../sim/tiles.js';
import { sensesSubsystem } from '../sim/senses.js';
import { warmthSubsystem } from '../sim/warmth.js';
import { sledSubsystem } from '../sim/sled.js';
import { companionSubsystem } from '../sim/companion.js';
import { deerSubsystem } from '../sim/deer.js';

// The registration order, the same as tests/fixture.js world().
export const SUBSYSTEMS = [
  clockSubsystem,
  walkerSubsystem,
  tilesSubsystem,
  sensesSubsystem,
  warmthSubsystem,
  sledSubsystem,
  companionSubsystem,
  deerSubsystem,
];

// The minute of the 4320-minute valley cycle with the strongest aurora (sky.aurora reaches 1), found once by scanning skyAt over
// the cycle; the first such minute is 23:00 on the first day. tests/boot.test.js recomputes it.
export const AURORA_MINUTE = 1380;

// The two reference views: the walker at spawn facing south, at a clear sunrise and at the aurora night.
// The dawn minute is the first of the cycle with the sun above the horizon (sunY > .02), no snow (snow < .05) and the gold still
// high (gold > .8): day 2, 07:38. Day 1's sunrise is under snow, and firstLight (330) is full night in this clock, so a still at
// either is not the reference's dawn (a lit sky and a long cast shadow). tests/boot.test.js recomputes it.
export const DAWN_MINUTE = 1898;

export const STILLS = {
  dawn: { minutes: DAWN_MINUTE, x: 0, z: 22, yaw: 0 },
  explore: { minutes: AURORA_MINUTE, x: 0, z: 22, yaw: 0 },
};

export const MAX_DT = .1;
export const STILL_DT = 1 / 90;

// The quality tier named in the address (?quality=High), for stills and tests; anything else leaves the world on Auto.
export function qualityMode(value) {
  return levels.includes(value) ? value : 'Auto';
}

// Seconds since the last frame, clamped so a stalled tab does not leap the sim.
export function clampDt(elapsed) {
  return Number.isFinite(elapsed) && elapsed > 0 ? Math.min(MAX_DT, elapsed) : 0;
}

export function registerSubsystems() {
  for (const sub of SUBSYSTEMS) {
    register(sub);
  }
}

// A fresh state for the seed, with a still preset applied when one is named (one tiny step so the clock, tiles and sky exist).
export function createBootState(still = null, seed = 1) {
  const s = createState(seed);
  const preset = STILLS[still];
  if (preset) {
    winterTime(s, preset.minutes);
    s.x = preset.x;
    s.z = preset.z;
    s.yaw = preset.yaw;
    step(s, {}, STILL_DT);
  }
  return s;
}

function fail(host, error) {
  delete host.dataset.frame;
  delete host.dataset.renderer;
  host.replaceChildren();
  const line = host.ownerDocument.createElement('p');
  line.dataset.testid = 'world-error';
  line.className = 'world-error';
  const unavailable = error?.message === 'WebGL unavailable';
  line.append(unavailable ? 'This game needs WebGL, which this browser does not offer. ' : 'The world could not start. ');
  const link = host.ownerDocument.createElement('a');
  link.href = '';
  link.textContent = 'Reload';
  line.append(link);
  host.append(line);
  if (!unavailable) {
    console.error(error);
  }
}

export async function mount(host, { search = location.search } = {}) {
  const params = new URLSearchParams(search);
  const still = STILLS[params.get('still')] ? params.get('still') : null;
  const mode = qualityMode(params.get('quality'));
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = host.ownerDocument.createElement('canvas');
  canvas.className = 'world-canvas';
  host.replaceChildren(canvas);
  let state;
  let world;
  let hook = null;
  let timer = null;
  try {
    registerSubsystems();
    state = createBootState(still);
    const { createWorld } = await import('../render/world.js');
    world = await createWorld(canvas, { mode, reduce });
    if (params.get('test') === '1') {
      hook = (await import('./testhook.js')).install({ state, canvas });
    }
  } catch (error) {
    fail(host, error);
    return null;
  }
  const win = host.ownerDocument.defaultView;
  const resize = () => world.resize(win.innerWidth, win.innerHeight);
  let last = null;
  let frames = 0;
  let dead = false;
  // A failed frame (the sim step, the render or the test hook's readback) ends the loop for good: listeners off, the error line
  // shown, the hook's waiting frames rejected, the world disposed.
  const stop = (error) => {
    dead = true;
    win.removeEventListener('resize', resize);
    host.ownerDocument.removeEventListener('visibilitychange', wake);
    fail(host, error);
    hook?.abandon(error);
    try {
      world.dispose();
    } catch (disposal) {
      console.error(disposal);
    }
  };
  const frame = (now) => {
    timer = null;
    if (dead) {
      return;
    }
    if (host.ownerDocument.hidden) {
      last = null;
      return;
    }
    const dt = last === null ? 0 : clampDt((now - last) / 1000);
    last = now;
    try {
      if (!still && dt > 0) {
        step(state, {}, dt);
      }
      world.render(state, { reduce, still });
      frames++;
      if (frames === 1) {
        host.dataset.renderer = 'webgl';
        host.dataset.model = world.model;
        host.dataset.quality = world.quality.label;
      }
      host.dataset.frame = 'rendered';
      if (hook) {
        hook.afterRender(frames);
      }
    } catch (error) {
      stop(error);
      return;
    }
    timer = win.requestAnimationFrame(frame);
  };
  const wake = () => {
    if (!dead && !host.ownerDocument.hidden && timer === null) {
      timer = win.requestAnimationFrame(frame);
    }
  };
  resize();
  win.addEventListener('resize', resize);
  host.ownerDocument.addEventListener('visibilitychange', wake);
  timer = win.requestAnimationFrame(frame);
  return { state, world };
}
