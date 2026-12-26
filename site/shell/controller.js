// Ported from OLD site/lib/controller.js: gamepad polling and the photo-save helper.
// Changes on port: photo filename prefix is up-north-; the two trigger actions are call and sense (no weapons, D-15); rewritten at M3b.
// Use the standard gamepad mapping. Edge detection prevents a held stick
// from carrying the player across both lanes.
export function controller() {
  let previous = [];
  return function poll(press) {
    const pad = Array.from(navigator.getGamepads?.() || []).find(p => p?.mapping === 'standard');
    if (!pad) {
      if (previous[7]) press('release');
      previous = [];
      return;
    }
    const keys = ['left', 'right', 'jump', 'duck', 'vision', 'photo', 'start', 'call', 'sense'];
    const button = i => pad.buttons[i]?.pressed;
    const down = [button(14) || pad.axes[0] < -.52, button(15) || pad.axes[0] > .52,
      button(0) || button(12), button(1) || button(13), button(2), button(3), button(9),
      button(7) || pad.buttons[7]?.value > .35, button(5)];
    down.forEach((active, i) => {
      if (active && !previous[i]) press(keys[i]);
    });
    if (previous[7] && !down[7]) press('release');
    previous = down;
  };
}

// Copy the rendered frame synchronously before WebGL clears its buffer.
// UI controls live outside both canvases and never enter the download.
export function saveFrame(source, air) {
  const copy = document.createElement('canvas');
  const ctx = copy.getContext('2d');
  copy.width = source.width;
  copy.height = source.height;
  ctx.drawImage(source, 0, 0);
  ctx.drawImage(air, 0, 0, copy.width, copy.height);
  copy.toBlob(blob => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'up-north-' + Date.now() + '.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  });
}
