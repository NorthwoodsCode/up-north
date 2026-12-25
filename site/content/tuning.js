// Tuning numbers (D-38): the initial values the builders start from, re-validated at the M2a and M4b gates and recorded in §8.
// Units: ice in centimetres; "real minutes" are minutes of play (60 seconds of sim time); "game minutes" are the clock's minutes,
// which run two to a sim second. Numbers D-38 does not name carry a comment saying they were chosen at M2a.
export const ice = {
  walkerBreak: 5,
  sledFast: 12,
  sledCrawl: 8,
  companionRefuse: 8,
  dawnBonus: 6,
  squallPenalty: 4,
  openMidday: 14,
  thinCentre: 2
};

export const sled = {
  crawlSpeed: 3, // m/s; at or below it the sled is "at a crawl" for the ice thresholds (chosen at M2a)
  stressRise: .32, // per second on thin ice (OLD .22; raised at M2a: .22 never broke the gate crossing)
  stressFall: .55, // per second once back on carrying ice, as OLD
  sinkSeconds: 1.75, // time under before the respawn at the last anchor, as OLD
  anchorEvery: .55, // seconds between anchor checks, as OLD
  coatDryPerSecond: .025 // the wet coat dries at travel.js's walking rate while riding (chosen at M2a)
};

export const warmth = {
  max: 100,
  openMinutes: 6, // real minutes: standing in open wind at midday drains 100 in this many
  leeMinutes: 15, // real minutes: the same drain in lee
  wetFactor: 2, // a wet coat doubles the drain (chosen at M2a)
  nightFactor: 1.3, // night adds thirty percent (chosen at M2a)
  daylightPerMinute: 2, // per real minute
  litShelterPerMinute: 10, // per real minute
  breakThrough: 25,
  gentleFactor: .5,
  staminaFloor: .3, // the stamina cap never drops below this share (chosen at M2a)
  litShelterRadius: 10, // metres from the den; relays join at M4b (chosen at M2a)
  sprintBase: .7 // sprint speed factor at no warmth; 1 at full warmth (chosen at M2a)
};

export const scent = {
  halfLifeMinutes: 6, // real minutes
  freshMinutes: 4, // real minutes: under this the Vision class is 'fresh', else 'old'
  keepHalfLives: 6 // a point older than this many half-lives is dropped (chosen at M2a)
};

export const wind = {
  baseDirection: Math.PI / 2, // westerly: blows toward +x, as OLD's smoke and drift did
  driftDegrees: 30,
  driftPeriodMinutes: 144 // game minutes for one swing of the drift; divides the 4320-minute cycle so the wrap is continuous (M2a)
};

export const pace = {
  distance: 12,
  snap: 54
};

export const companion = {
  stillFacingRange: 12, // metres: standing still, she turns to face a walker this close (chosen at M2a)
  scoutSpeed: 6, // m/s while scouting, as OLD's scouting stride
  topSpeed: 13, // m/s ceiling of the breadcrumb stride, as OLD
  iceDetourMargin: 1 // cm above companionRefuse that an ice-avoiding route treats as blocked (chosen at M2a)
};

export const deer = {
  spookRange: 10, // metres, as OLD's quiet-approach radius; snow narrows it as OLD did
  sightRange: 3.5, // metres: this close a wolf is seen whatever the wind, as OLD's slow radius
  runningRange: 16, // metres: a sprinting wolf is heard, as OLD
  windCone: Math.PI / 3, // half-angle of the downwind cone that carries scent (chosen at M2a)
  slowPace: 2.65, // m/s: at or below it the walker is sneaking, as OLD
  runningPace: 6, // m/s: above it the walker is running, as OLD
  snowNarrowing: 3.6, // metres taken off the spook range at full snow, as OLD
  alertRange: 15, // metres: a herd watches a walker this close, as OLD
  howlRange: 40, // metres: a howl alarms herds this close, as OLD
  fleeSpeed: 8.4, // m/s, as OLD
  wanderSpeed: 1.28 // m/s, as OLD
};
