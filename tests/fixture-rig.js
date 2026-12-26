// Shared wolf rigs for the render tests, built once per process (each test file is its own process). Use fullRig(), liteRig() and
// plainRig() only in tests that read a rig (names, counts, traversal); a test that poses, attaches a pelt or otherwise changes a
// rig takes freshRig() so no other test sees its changes. The sculpt data is loaded once and stays private to this file.
import fs from 'node:fs';
import zlib from 'node:zlib';
import {createWolf} from '../site/render/wolf/wolf.js';

let sculptData = null;
let full = null;
let lite = null;
let plain = null;

function sculpt() {
  sculptData ??= JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../art/sculpt.json.gz', import.meta.url))));
  return sculptData;
}

// The detailed rig on the sculpt data, as the desktop build makes it.
export function fullRig() {
  full ??= createWolf(true, false, null, sculpt());
  return full;
}

// The detailed rig on the sculpt data, as the phone build makes it.
export function liteRig() {
  lite ??= createWolf(true, true, null, sculpt());
  return lite;
}

// The procedural rig with no detail pass.
export function plainRig() {
  plain ??= createWolf(false, true);
  return plain;
}

// A rig of its own: detail and lite as createWolf takes them, with the sculpt data when detail is on and no model is given.
export function freshRig(detail = false, liteBuild = true, model = null) {
  return createWolf(detail, liteBuild, model, detail && !model ? sculpt() : null);
}
