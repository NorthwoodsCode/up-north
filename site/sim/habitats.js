// Ported from OLD site/lib/habitats.js: the eight habitat pins, their footing factors and the farm and feeder props; nothing cut.
export const birch = {name: 'Paper birch grove', habitat: 'birch', x: 98, z: 57, radius: 33,
  animal: 'Pileated woodpecker', hint: 'Watch the white trunk to the north', forage: [1, -5, -3]};
export const feeder = {name: 'Spruce feeder', x: -56, z: 84,
  animal: 'Chickadee', hint: 'Look beside the cabin steps'};
export const hardwood = {name: 'Maple and oak', habitat: 'hardwood', x: 37, z: 125, radius: 42, grip: 1.18,
  animal: 'Ruffed grouse', hint: 'Approach the leaf litter slowly', forage: [1, -4, 4]};
export const cedar = {name: 'Cedar swamp', habitat: 'cedar', x: -147, z: 13, radius: 32, speed: .84,
  animal: 'Porcupine', hint: 'Check the cedar by the fallen log', forage: [0, -5, 3]};
export const bog = {name: 'Tamarack marsh', habitat: 'tamarack', x: -207, z: 47, radius: 34, speed: .76,
  animal: 'River otter', hint: 'Watch the south bank by the cattails', forage: [1, -5, 3]};
export const crag = {name: 'Glacial ledges', habitat: 'granite', x: -120, z: 89, radius: 29, grip: .69,
  animal: 'Coyote', hint: 'Howl toward the rocky ridge', forage: [2, 5, -3]};
export const farm = {name: 'Old dairy farm', habitat: 'farm', x: 149, z: 143, radius: 35,
  animal: 'Wild turkey', hint: 'Scan the clearing near the barn', forage: [2, 7, -5]};
export const pine = {name: 'Red pine rows', habitat: 'pine', x: 88, z: 238, radius: 48, speed: 1.08,
  animal: 'Fisher', hint: 'Wait for Night in Forecast · 22:00–23:00', forage: [0, 6, -4]};
export const trails = [birch, feeder, hardwood, cedar, bog, crag, farm, pine];
export const bonusSpecies = trails.map(p => p.animal);
export const habitats = [...trails.filter(p => p.habitat),
  {...birch, name: 'West birches', x: -290, z: 182, radius: 48},
  {...farm, name: 'West homestead', x: -336, z: 255},
  {...hardwood, name: 'East hardwoods', x: 289, z: -99},
  {...pine, name: 'East plantation', x: 332, z: 119},
  {...bog, name: 'West marsh', x: -390, z: -43}
];
export function habitatAt(x, z) {
  if (z < -150) return;
  for (const p of habitats) {
    if ((x - p.x) ** 2 + (z - p.z) ** 2 < p.radius ** 2) return p;
  }
}

export const drumTree = {x: birch.x + 1, z: birch.z - 4, r: .29, h: 11, kind: 'birch'};
export const climbTree = {x: cedar.x, z: cedar.z - 3, r: .33, h: 12, kind: 'cedar'};
export const seedTray = {x: feeder.x, z: feeder.z - 3, w: .38, d: .33, h: 2, fixture: 'feeder'};
export const barns = habitats.filter(p => p.habitat === 'farm').map(p => ({
  x: p.x, z: p.z - 10, w: 5.1, d: 3.65, h: 6.3, fixture: 'barn'
}));
export const windfall = {x: cedar.x + 5, z: cedar.z - 4, w: 3.25, d: .34, h: .7, fixture: 'windfall'};
export const forestProps = [...barns, seedTray, windfall];
