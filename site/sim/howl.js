// Ported from OLD site/lib/mechanics.js: the howl-call codec (validation, URL fragment, notes, timeline, payload size).
import {clamp} from './util.js';

export const maxNotes = 8;
export function validCall(call) {
  return Array.isArray(call) && call.length > 0 && call.length <= maxNotes &&
    call.every((note, i) => Array.isArray(note) && note.length === 2 &&
      Number.isInteger(note[0]) && note[0] >= 0 && note[0] <= (i ? 85 : 0) &&
      Number.isInteger(note[1]) && note[1] >= 6 && note[1] <= 140);
}
// A public replay needs just two bytes per note. Keep the timings in the
// URL fragment so opening a link doesn't send the phrase to the web host.
export function howlFragment(call) {
  if (!validCall(call)) throw new TypeError('Invalid rhythm');
  return '#howl/' + call.flat().map(n => n.toString(16).padStart(2, '0')).join('');
}

export function readHowl(fragment) {
  if (!/^#howl\/(?:[0-9a-f]{4}){1,8}$/.test(fragment)) return null;
  const notes = fragment.slice(6).match(/.{4}/g).map(pair => [
    parseInt(pair.slice(0, 2), 16), parseInt(pair.slice(2), 16)
  ]);
  return validCall(notes) ? notes : null;
}

export function addNote(call, gapMs, lengthMs) {
  if (call.length >= maxNotes) return;
  call.push([call.length ? clamp(Math.round(gapMs / 10), 0, 85) : 0, clamp(Math.round(lengthMs / 10), 6, 140)]);
}
export function timeline(call) {
  let t = 0;
  return call.map(([gap, len]) => {
    const offset = t + gap * 10;
    t = offset + len * 10;
    return {offset, length: len * 10};
  });
}
export function payloadInfo(call) {
  const body = JSON.stringify(call);
  return {body, bytes: new TextEncoder().encode(body).length};
}
