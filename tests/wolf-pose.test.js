// Ported from OLD tests/timber.test.js: kept the tail-at-rest-and-run case unchanged; the chatter cases are not carried (D-51).
// Rigs: the case poses its rig, so it builds its own (tests/fixture-rig.js is for read-only cases).
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWolf} from '../site/render/wolf/wolf.js';

test('Timber carries his tail near his hocks at rest and lifts it to run', () => {
  const rig = createWolf(false), tip = rig.root.position.clone();
  for (let frame = 0; frame < 90; frame++) {
    const height = speed => {
      rig.pose(frame / 15, speed);
      return rig.tail.at(-1).localToWorld(tip.set(-.409, 0, 0)).y;
    };
    const idle = height(0);
    assert.ok(idle > .15 && idle < .5);
    assert.ok(height(1) > idle + .2);
  }
});
