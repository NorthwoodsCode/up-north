// Owns the clock subsystem (D-05): wires the valley clock from winter.js into init, save, load and step; saves only the minutes.
import {cycle, firstLight, winterTime, advanceWinter} from './winter.js';

export const clockSubsystem = {
  id: 'clock',
  init(s) {
    s.sky = {};
    s.drift = 0;
    winterTime(s, firstLight);
    // Force the first step to recompute sheltered, once the walker has a position.
    s.sky.check = 0;
  },
  save: s => ({minutes: s.minutes}),
  load(s, data) {
    const minutes = data?.minutes;
    const valid = typeof minutes === 'number' && Number.isFinite(minutes) && minutes >= 0 && minutes < cycle;
    winterTime(s, valid ? minutes : firstLight);
  },
  step: (s, input, dt) => advanceWinter(s, dt),
};
