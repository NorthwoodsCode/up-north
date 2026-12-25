// Generates the hourly ice thickness table over the three-day cycle for tests/golden/thickness.json, or compares with --check.
// Columns: open lake core; thin the weak patch centre; edge 6 m from the weak patch centre, inside its dip (regenerated at M2a);
// approach (31, -158), the east approach inside the lake-core ring (a ring zone centre, so the dip is the full 4 cm);
// lead the dark lead's centre (9, -112).
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {thickness} from '../site/sim/ice-thickness.js';
import {conditions, cycle} from '../site/sim/winter.js';

export const spots = {open: [9, -158], thin: [-63, -99], edge: [-57, -99], approach: [31, -158], lead: [9, -112]};
export const goldenPath = fileURLToPath(new URL('../tests/golden/thickness.json', import.meta.url));
const round = value => Math.round(value * 100) / 100;

export function thicknessTable() {
  const rows = [];
  for (let minutes = 30; minutes < cycle; minutes += 60) {
    const row = {minutes, label: conditions(minutes).label};
    for (const [name, [x, z]] of Object.entries(spots)) row[name] = round(thickness(x, z, minutes));
    rows.push(row);
  }
  return rows;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = JSON.stringify(thicknessTable(), null, 1) + '\n';
  if (process.argv.includes('--check')) {
    const same = readFileSync(goldenPath, 'utf8') === text;
    console.log(same ? 'thickness table matches the golden' : 'thickness table differs from the golden');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(goldenPath, text);
  console.log('wrote ' + goldenPath);
}
