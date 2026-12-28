// Owns the test hook (D-48, M3a minimum): window.__un = {state, frame(), pixels()}; loaded only when the address carries test=1.
// Pixel strategy: the drawing buffer is read inside the frame callback (right after the render, so no preserveDrawingBuffer), the
// whole buffer once into a reused array, then a 64 x 64 sample is counted. It runs on the first frame, on every 15th frame, and on
// the frame a frame() call is waiting for; pixels() returns the last sample. abandon(error) rejects the waiting frame() calls when
// the boot loop stops, so a test does not hang on a world that died.
const GRID = 64;
const EVERY = 15;

export function install({ state, canvas }) {
  const waiting = [];
  let sample = { width: 0, height: 0, distinct: 0 };
  let buffer = null;
  const read = () => {
    const gl = canvas.getContext('webgl2');
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;
    if (!buffer || buffer.length !== width * height * 4) {
      buffer = new Uint8Array(width * height * 4);
    }
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, buffer);
    const seen = new Set();
    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) {
        const x = Math.min(width - 1, Math.floor((i + .5) * width / GRID));
        const y = Math.min(height - 1, Math.floor((j + .5) * height / GRID));
        const at = (y * width + x) * 4;
        seen.add(buffer[at] << 16 | buffer[at + 1] << 8 | buffer[at + 2]);
      }
    }
    sample = { width, height, distinct: seen.size };
  };
  window.__un = {
    state,
    frame: () => new Promise((resolve, reject) => waiting.push({ resolve, reject })),
    pixels: () => ({ ...sample }),
  };
  return {
    afterRender(frames) {
      if (frames === 1 || frames % EVERY === 0 || waiting.length > 0) {
        read();
      }
      for (const { resolve } of waiting.splice(0)) {
        resolve();
      }
    },
    abandon(error) {
      for (const { reject } of waiting.splice(0)) {
        reject(error);
      }
    },
  };
}
