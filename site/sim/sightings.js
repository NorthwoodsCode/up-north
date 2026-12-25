// Owns the habitat animals (M2a): where each one waits, when it shows itself and how it moves each frame.
// Ported from OLD site/lib/sightings.js: the sightings list, visibleAnimal and sightingStep; captions are returned strings.
// Cut: the journal and photo checks (s.book), the waypoint gates and the flush from a loud event. A flush or a startle now needs the wolf
// upwind of the animal (her scent carries to it) or within deer.sightRange (D-12).
import {deer} from '../content/tuning.js';
import {birch, feeder, hardwood, cedar, bog, crag, farm, pine, seedTray, drumTree, climbTree} from './habitats.js';
import {ground} from './region.js';
import {downwind} from './senses.js';

const {sin, cos, PI, atan2, min, max} = Math;

const howlWindow = .4;
const animal = (trail, x, z, focus, extra = {}) => ({species: trail.animal, x, z, focus, ...extra});

// Each animal's focus is its portrait centre above its feet, before lift.
export const sightings = [
  animal(birch, drumTree.x, drumTree.z + .46, .27, {lift: 2.16, heading: 0}),
  animal(cedar, climbTree.x, climbTree.z + .59, .28, {heading: 0}),
  animal(bog, bog.x, bog.z + 4.5, .2, {heading: 0}),
  animal(hardwood, hardwood.x, hardwood.z - 2, .22),
  animal(pine, pine.x, pine.z, .32),
  animal(crag, crag.x - 3, crag.z - 2, .62),
  ...Array.from({length: 5}, (_, i) => animal(feeder, seedTray.x, seedTray.z, .12, {lift: 1.55, index: i})),
  ...Array.from({length: 8}, (_, i) => animal(farm, farm.x + (i % 4 - 1.5) * 1.65,
    farm.z + (i < 4 ? -2 : .6) + sin(i * 4) * .6, .51, {index: i}))
];

export function visibleAnimal(s, p) {
  if (p.species !== pine.animal) {
    return true;
  }
  const hour = s.minutes % 1440 / 60;
  return hour >= 22 && hour < 23;
}

// True when the animal can notice the wolf: her scent reaches it on the wind, or she stands within deer.sightRange.
function noticed(s, p, d) {
  return d < deer.sightRange || downwind(s.wind, s, p);
}

export function sightingStep(s, p, d, dt) {
  const {home, species} = p;
  const t = s.time;
  const howling = t - (s.howl ?? -10) < howlWindow + .05;
  if (species === birch.animal) {
    // The knocking motion and falling chips mark the trunk even at a distance.
    p.peck = t % 3.2 < .93 ? .5 - .5 * cos(t * 45) : 0;
    if (d > 42) {
      p.hinted = false;
    }
    if (d < 34 && !p.hinted && s.until <= t) {
      p.hinted = true;
      return 'Flying bark · Look for a red crest in the birches';
    }
  } else if (species === cedar.animal) {
    if (d < 8 && noticed(s, p, d)) {
      p.alert = t + 5;
    }
    p.lift = max(0, min(3.1, p.lift + dt * (p.alert > t ? 1.54 : -.65)));
    p.phase = p.lift * 9;
  } else if (species === crag.animal) {
    const delay = t - (s.howl ?? -10);
    p.heading = atan2(s.x - p.x, p.z - s.z);
    const answering = delay > .72 && delay < 2.8 && d < 52;
    p.call = answering ? min(1, (delay - .72) * 4, (2.8 - delay) * 3) : 0;
    if (answering && p.answered !== s.howl) {
      p.answered = s.howl;
      return 'A coyote answers from the glacial ledges';
    }
  } else if (species === hardwood.animal) {
    // One flush per approach. Let the bird settle for a portrait even when the player waits beside the spot where it disappeared.
    if (!p.flight && d > 7) {
      p.flushed = false;
    }
    const startled = d < 4.8 && !p.flushed || d < 15 && howling;
    if (!p.flight && startled && noticed(s, p, d)) {
      p.flushed = true;
      p.flight = t;
      p.launch = atan2(p.x - s.x, s.z - p.z);
      s.flush = {x: p.x, z: p.z};
    }
    if (p.flight) {
      const elapsed = t - p.flight;
      const u = min(1, elapsed / 3.6);
      const arc = PI * u;
      p.phase = elapsed * 29;
      p.x = home.x + 4.25 * sin(p.launch + arc) * sin(arc);
      p.z = home.z - 4.25 * cos(p.launch + arc) * sin(arc);
      p.heading = p.launch + 2 * arc;
      p.lift = 2.36 * sin(arc) ** .72;
      if (u === 1) {
        p.flight = 0;
        p.lift = 0;
      }
    }
    p.buried = !p.flight && d > 7;
  } else if (species === feeder.animal) {
    const a = p.index * 2 * PI / 5;
    const u = (t * .27 + p.index * .21) % 1;
    const wing = max(0, sin(u * PI * 1.6));
    const r = .42 + wing * (1.2 + .23 * p.index);
    p.x = home.x + r * cos(a + .47 * wing);
    p.z = home.z + r * sin(a + .47 * wing);
    p.lift = ground(home.x, home.z) - ground(p.x, p.z) + 1.39 + wing * (.6 + .12 * p.index);
    p.heading = atan2(home.x - p.x, p.z - home.z);
    p.wing = wing;
    p.phase = t * 46 + a;
  } else if (species === farm.animal) {
    const a = t * .32 + p.index * .061;
    p.x = home.x + 3.3 * sin(a);
    p.z = home.z + 1.6 * cos(a) + .25 * sin(p.index + t);
    p.heading = atan2(3.3 * cos(a), 1.6 * sin(a));
    p.phase = t * 5 + p.index;
  } else if (species === pine.animal) {
    const a = t * .67;
    p.x = home.x + 4.6 * sin(a);
    p.z = home.z + 2.3 * sin(2 * a);
    p.phase = t * 13;
    p.heading = atan2(cos(a), -cos(2 * a));
  } else if (species === bog.animal) {
    // Accelerate down the south bank, coast across the ice, then walk back.
    const u = t % 8;
    p.slide = u < 2;
    const f = p.slide ? .5 - .5 * cos(u * PI / 2) : .5 + .5 * cos((u - 2) * PI / 6);
    p.z = home.z - 8.4 * f;
    p.x = home.x + (p.slide ? 0 : 1.55 * sin(PI * f));
    p.phase = t * 9;
    p.heading = p.slide ? 0 : PI + atan2(1.55 * PI * cos(PI * f), 8.4);
  }
}
