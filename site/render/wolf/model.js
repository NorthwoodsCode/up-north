// Ported from OLD site/lib/model.js: decodeModel reads the exported GLB and loadModel fetches it from assets/ at call time; nothing cut.
// D-30 reformatting adds an early return in loadModel and re-points the fetch URL at ../../assets/ relative to this
// folder; decodeModel rejects buffers under 20 bytes with 'Invalid Timber asset' before reading the header.
import * as T from '../../vendor/three.module.min.js';

// Our exporter emits tightly packed, indexed rigid parts. Only the mesh data
// is needed here. The browser drives the same named pivots in motion.js.
export function decodeModel(buffer) {
  if (buffer.byteLength < 20) {
    throw new Error('Invalid Timber asset');
  }
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(8, true) !== buffer.byteLength) {
    throw Error('Invalid Timber asset');
  }
  const len = view.getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, len)));
  const types = {5121: Uint8Array, 5123: Uint16Array, 5126: Float32Array};
  function read(id) {
    const accessor = gltf.accessors[id];
    const part = gltf.bufferViews[accessor.bufferView];
    const type = types[accessor.componentType];
    return new type(buffer, 28 + len + part.byteOffset, part.byteLength / type.BYTES_PER_ELEMENT);
  }
  const model = new Map();
  const linear = new T.Color();
  for (const mesh of gltf.meshes) {
    const g = new T.BufferGeometry();
    const attr = mesh.primitives[0].attributes;
    const rgba = read(attr.COLOR_0);
    const rgb = new Float32Array(rgba.length * .75);
    for (let i = 0; i < rgba.length; i += 4) {
      linear.setRGB(rgba[i] / 255, rgba[i + 1] / 255, rgba[i + 2] / 255).convertLinearToSRGB().toArray(rgb, i * .75);
    }
    g.setAttribute('alloy', new T.BufferAttribute(rgb, 3));
    g.setAttribute('position', new T.BufferAttribute(read(attr.POSITION), 3));
    g.setAttribute('normal', new T.BufferAttribute(read(attr.NORMAL), 3));
    g.setAttribute('lamp', new T.BufferAttribute(read(attr._POWER), 1));
    const indices = mesh.primitives.map(p => read(p.indices));
    const joined = new Uint16Array(indices.reduce((n, a) => n + a.length, 0));
    let at = 0;
    for (const array of indices) {
      joined.set(array, at);
      at += array.length;
    }
    g.setIndex(new T.BufferAttribute(joined, 1));
    model.set(mesh.name.replace(/ shell$/, ''), g);
  }
  return model;
}

const assets = new Map();
export function loadModel(lite) {
  if (assets.has(lite)) {
    return assets.get(lite);
  }
  assets.set(lite, (async () => {
    const name = lite ? 'timber-lite' : 'timber';
    // A stalled fetch should take the same procedural path as a missing rig.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let bytes;
    try {
      const response = await fetch(new URL('../../assets/' + name + '.glb.gz', import.meta.url), {signal: controller.signal});
      if (!response.ok) {
        throw Error('Unavailable model ' + response.status);
      }
      bytes = await response.arrayBuffer();
    } finally {
      clearTimeout(timer);
    }
    if (new Uint8Array(bytes)[0] !== 31) {
      return decodeModel(bytes);
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return decodeModel(await new Response(stream).arrayBuffer());
  })().catch(error => {
    assets.delete(lite);
    console.warn('Building the mechanical rig locally.', error);
    return null;
  }));
  return assets.get(lite);
}
