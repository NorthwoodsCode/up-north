// Ported from OLD site/lib/moonlight.js: the moonlit canopy map, woodsLight() uniforms and the mist volume; seedStream now comes from
// sim/seed.js, and landscape() takes a skyAt(minutes) function (fifth argument, required whenever props is given) so each half-hour
// canopy projection gets a sky object for shadowRay(sky) rather than a bare minute count; skyAt runs only when the cache misses.
// The 'course' uniform is OLD's lane-space offset, kept as it was so the shaders stay byte-identical; -1 means the route map.

import {seedStream} from '../sim/seed.js';
import {winterLight, shadowRay} from './winter-light.js';
import * as T from '../vendor/three.module.min.js';

// The same course-space light field is sampled on the forest floor, in the
// fog volume, across the ice and on Timber. Light comes from the right bank.
export const moonlight = `
  ${winterLight}
  uniform vec2 weather;
  uniform float course;
  uniform bool exploring;
  uniform sampler2D canopy,canopyNext;
  uniform float shadowMix;
  uniform vec4 canopyBounds;
  const vec3 moonRay=normalize(vec3(.47,.314,-.87));
  vec2 coursePoint(vec3 p){return vec2(p.x,p.z-course);}
  float clearing(vec3 p){
    if(course<0.)return 1.;
    vec2 land=coursePoint(p)-(exploring?0.:p.y)*moonRay.xz/moonRay.y;
    vec2 uv=(land+canopyBounds.xy)/canopyBounds.zw;
    float open=texture2D(canopy,uv).r;
    if(shadowMix>0.)open=mix(open,texture2D(canopyNext,uv).r,shadowMix);
    if(exploring)open=mix(open,.79,.7*climate.z);
    return exploring?open:mix(open,1.,smoothstep(6.,16.,p.y));
  }
  float northernLight(vec3 p){
    vec2 q=coursePoint(p);
    return (exploring?aurora:weather.y)*(.63+.28*sin(.087*q.y+.16*q.x+weather.x*.47)+.09*sin(.31*q.x+weather.x));
  }
`;

function field(size, bytes) {
  const texture = new T.DataTexture(bytes, size, bytes.length / size, T.RedFormat);
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function billows() {
  const random = seedStream(741);
  const n = 256;
  const data = new Uint8Array(n * n);
  for (let period = 4; period <= 128; period *= 2) {
    const grid = Float32Array.from({length: period ** 2}, random);
    const cell = (x, y) => grid[(y % period) * period + (x % period)];
    const smooth = u => u * u * (3 - 2 * u);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i * period / n;
      const y = j * period / n;
      const u = Math.floor(x);
      const v = Math.floor(y);
      const a = smooth(x - u);
      const b = smooth(y - v);
      const bottom = cell(u, v) * (1 - a) + cell(u + 1, v) * a;
      const top = cell(u, v + 1) * (1 - a) + cell(u + 1, v + 1) * a;
      data[j * n + i] += Math.round((bottom * (1 - b) + top * b) * 511 / period);
    }
  }
  const map = field(n, data);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

// Project the crown whorls into a shared, filtered transmittance map once.
// This avoids re-rendering a second forest shadow map every frame.
function canopyMap(left, back, span, length) {
  const width = span * 3;
  const height = length * 3;
  const data = new Uint8Array(width * height).fill(255);
  function crown(x, y, z, h, span, sx = .47 / .314, sz = -.87 / .314) {
    for (let j = 0; j < 26; j++) {
      const k = .1 + .9 * j / 26;
      const alt = y + h * k;
      const cx = (x - alt * sx + left) * 3;
      const cy = (z - alt * sz + back) * 3;
      const r = 1 + 3 * span * (1 - k) * (.81 + .23 * Math.cos(j * 2.4 + z));
      for (let v = Math.max(0, Math.floor(cy - r)); v <= Math.min(height - 1, cy + r); v++)
      for (let u = Math.max(0, Math.floor(cx - r)); u <= Math.min(width - 1, cx + r); u++) {
        const f = Math.max(0, 1 - ((cx - u) ** 2 + (cy - v) ** 2) / (r * r));
        data[v * width + u] *= 1 - f * .235;
      }
    }
  }
  return {texture: field(width, data), bounds: new T.Vector4(left, back, span, length), crown};
}

export function woodsLight() {
  const route = canopyMap(32, 576, 64, 640);
  const clouds = billows();
  let valley;
  let next;
  const uniforms = {canopy: {value: route.texture}, canopyBounds: {value: route.bounds}, clouds: {value: clouds},
    climate: {value: new T.Vector4(0, 0, 0, 0)}, sunRay: {value: new T.Vector3()}, aurora: {value: 0},
    canopyNext: {value: route.texture}, shadowMix: {value: 0},
    exploring: {value: false}, course: {value: -1}, weather: {value: new T.Vector2(0, .5)}};
  // The rig, terrain and mist all sample the active landscape's light map.
  // Reuse the texture and recenter its projected bounds as tiles change.
  function project(map, props, x, z, at, skyAt) {
    if (map.props === props && map.at === at && map.bounds.x === 112 - x && map.bounds.y === 112 - z) {
      return;
    }
    const ray = shadowRay(skyAt(at));
    map.props = props;
    map.at = at;
    map.texture.image.data.fill(255);
    map.bounds.set(112 - x, 112 - z, 224, 224);
    for (const p of props) {
      if (p.tree) {
        map.crown(p.x - x, 0, p.z - z, p.h, p.h * .205, ray.x, ray.z);
      }
    }
    map.texture.needsUpdate = true;
  }
  function landscape(props, x = 0, z = 0, minutes = 0, skyAt = null) {
    // Blend two half-hour projections. At night the moon is stationary.
    if (props && typeof skyAt !== 'function') {
      throw new Error('moonlight.landscape needs skyAt when props is given');
    }
    const t = minutes % 1440;
    const moving = props && t >= 360 && t < 1080;
    const at = moving ? Math.floor(t / 30) * 30 : 0;
    if (props) {
      valley ??= canopyMap(112, 112, 224, 224);
      if (next?.at === at && valley.at !== at) {
        [valley, next] = [next, valley];
      }
      project(valley, props, x, z, at, skyAt);
      if (moving) {
        next ??= canopyMap(112, 112, 224, 224);
        project(next, props, x, z, at + 30, skyAt);
      }
    }
    uniforms.shadowMix.value = moving ? (t - at) / 30 : 0;
    uniforms.canopyNext.value = moving ? next.texture : route.texture;
    uniforms.exploring.value = !!props;
    if (!props) {
      uniforms.climate.value.set(0, 0, 0, 0);
    }
    const map = props ? valley : route;
    uniforms.canopy.value = map.texture;
    uniforms.canopyBounds.value = map.bounds;
  }
  return {
    uniforms, landscape, crown: route.crown, dispose() {
      route.texture.dispose();
      valley?.texture.dispose();
      next?.texture.dispose();
      clouds.dispose();
    }
  };
}

// Depth-bounded single scattering at reduced resolution. The alpha channel
// stores transmittance so foreground surfaces retain contrast.
export function mistVolume(renderer, screen, frame, lighting, quality) {
  const volume = new T.WebGLRenderTarget(1, 1, {depthBuffer: false});
  const uniforms = {...lighting, depthView: {value: frame.depthTexture}, steps: {value: 0}, farPlane: {value: 150},
    eye: {value: new T.Vector3()}, basis: {value: new T.Matrix3()}, slope: {value: new T.Vector2()}};
  const pass = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader: `
      ${moonlight}
      uniform vec3 eye;
      uniform mat3 basis;
      uniform vec2 slope;
      uniform sampler2D depthView,clouds;
      uniform float steps,farPlane;
      varying vec2 st;
      void main(){
        vec3 view=vec3((st-.5)*slope,-1.);
        float depth=.023/(1.-texture2D(depthView,st).r*(1.-.023/farPlane));
        vec3 ray=basis*normalize(view);
        float lengthStep=min(54.,depth*length(view))/steps;
        float offset=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
        float transmit=1.;
        vec3 scatter=vec3(0.);
        float forward=pow(max(0.,dot(winterKey(),ray)),9.);
        for(int i=0;i<24;i++){
          if(float(i)>=steps)break;
          vec3 p=eye+ray*((float(i)+offset)*lengthStep);
          vec2 uv=coursePoint(p)*.024-vec2(.027,.006)*weather.x;
          float noise=textureLod(clouds,uv+vec2(.031,-.022)*p.y,1.).r;
          float density=.0055*exp(-.18*max(p.y,0.))+.048*exp(-1.23*abs(p.y-.37))*smoothstep(.31,.79,noise);
          density*=smoothstep(1.8,6.,distance(p,eye));
          float absorb=1.-exp(-density*lengthStep);
          float shaft=clearing(p);
          vec3 source=vec3(.092,.168,.236)+vec3(.41,.61,.8)*shaft*(.65+1.68*forward);
          source+=vec3(.45,.31,.17)*climate.x+vec3(.49,.136,.04)*climate.y*shaft;
          source+=vec3(.012,.176,.149)*northernLight(p);
          scatter+=transmit*absorb*source;
          transmit*=1.-absorb;
        }
        gl_FragColor=vec4(scatter,transmit);
      }`
  }));
  pass.frustumCulled = false;
  return {
    texture: volume.texture,
    render(camera, extent) {
      const tier = quality.tier;
      const scale = tier >= 5 ? .47 : tier >= 4 ? .4 : .32;
      volume.setSize(Math.ceil(frame.width * scale), Math.ceil(frame.height * scale));
      uniforms.steps.value = tier >= 5 ? 24 : tier >= 4 ? 18 : 12;
      uniforms.farPlane.value = camera.far;
      uniforms.eye.value.copy(camera.position);
      uniforms.basis.value.setFromMatrix4(camera.matrixWorld);
      uniforms.slope.value.copy(extent);
      renderer.setRenderTarget(volume);
      renderer.render(pass, screen);
    },
    dispose() {
      pass.geometry.dispose();
      pass.material.dispose();
      volume.dispose();
    }
  };
}
