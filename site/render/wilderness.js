// Ported from OLD site/lib/wilderness.js: kept loadTextures, substitute, winterSky and the vertex chunk (now exported),
// dropped wilderness (the arcade lake-crossing course), signals (the lane gates) and the haze (they need duration, gateAt,
// lanes and trail obstacles, none carried) with the shade, obstacles, forestLife, shore, mechanics and ice imports that
// went with them; reformatted to D-30/D-71.
import * as T from '../vendor/three.module.min.js';
import {moonlight} from './moonlight.js';
import {environment} from './environment.js';

// Keep both renderers usable if a WebP is blocked or never finishes.
// The loader can still replace the temporary image when a late file arrives.
function substitute(key) {
  const image = document.createElement('canvas');
  image.width = 64;
  image.height = key === 'fir' ? 112 : 64;
  const c = image.getContext('2d');
  if (key === 'fir') {
    for (let i = 0; i < 4; i++) {
      const w = 12 + i * 6;
      const y = 2 + i * 19;
      c.fillStyle = '#183946';
      c.beginPath();
      c.moveTo(32, y);
      c.lineTo(32 + w, y + 49);
      c.lineTo(32 - w, y + 49);
      c.fill();
    }
  } else {
    const colors = {horizon: '#446884', lake: '#5389ac', graniteNormal: '#8080ff', bark: '#503329',
      needles: '#254338', needleMask: '#111', mask: '#aaa', inclusions: '#303030'};
    c.fillStyle = colors[key] ?? '#888';
    c.fillRect(0, 0, 64, 64);
  }
  return image;
}

export async function loadTextures(gl = true, light = false) {
  const loader = new T.TextureLoader();
  const maps = {};
  const names = ['horizon', 'fir', 'lake', 'alloy', 'machining', 'inclusions'];
  if (gl) names.push('granite', 'graniteNormal', 'bark', 'mask');
  if (gl && !light) names.push('needles', 'needleMask');
  await Promise.all(names.map(key => new Promise(resolve => {
    const timer = setTimeout(replace, 12000);
    function ready() {clearTimeout(timer);
    resolve();}
    function replace() {
      if (!map.image) {
        map.image = substitute(key);
        map.needsUpdate = true;
        console.warn('Using a temporary texture for ' + key);
      }
      ready();
    }
    const map = loader.load(new URL('../assets/' + key + '.webp', import.meta.url).href, ready, undefined, replace);
    if (key !== 'fir') map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
    if (key === 'machining' || key === 'inclusions') {
      map.wrapS = map.wrapT = T.RepeatWrapping;
      map.anisotropy = 4;
    }
    if (key === 'lake' || key === 'mask') map.anisotropy = 4;
    if (key === 'needles' || key === 'needleMask') map.wrapS = map.wrapT = T.ClampToEdgeWrapping;
    maps[key] = map;
  })));
  return maps;
}

export const vertex = `
  varying vec3 point;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    point=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
  }`;

export function winterSky(maps, low, lighting, focus = {value: 0}, skyField = environment) {
  const wind = lighting.uniforms.weather;
  const sky = new T.Mesh(new T.SphereGeometry(123, low ? 24 : 48, low ? 12 : 24), new T.ShaderMaterial({
    uniforms: {horizon: {value: maps.horizon}, focus, wind, ...lighting.uniforms},
    side: T.BackSide, depthWrite: false, vertexShader: vertex,
    fragmentShader: `
      varying vec3 point;
      ${skyField}
      ${moonlight}
      uniform sampler2D clouds;
      uniform float focus; uniform vec2 wind;
      void main(){
        vec3 ray=normalize(point-cameraPosition);
        vec3 sky=mountains(ray,focus);
        #ifdef WAUSAU_SKY
        sky=winterClouds(ray,sky,clouds,wind.x);
        #else
        float a=atan(ray.x,-ray.z)*4.;
        float curtain=.34+.066*sin(a+wind.x*.27)+.021*cos(a*3.-wind.x*.31);
        float band=ray.y-curtain;
        float ripple=.49+.24*sin(a*5.+wind.x*.41)+.21*cos(a*18.+sin(a)*16.);
        sky+=vec3(.06,.64,.48)*ripple*exp(-abs(band)*8.)*smoothstep(-.043,.09,band)*wind.y;
        // A high cloud deck crosses the moon and partly veils the peaks.
        vec2 cloudUV=ray.xz/(.21+max(0.,ray.y))*.23+vec2(-.003,.001)*wind.x;
        float cover=texture2D(clouds,cloudUV).r*.72+texture2D(clouds,cloudUV*2.8).r*.28;
        float veil=smoothstep(.44,.71,cover)*smoothstep(.015,.15,ray.y);
        float angle=length(ray-moonRay);
        float phase=exp(-5.*angle)+.86*exp(-22.*angle);
        sky=mix(sky,vec3(.12,.217,.32)+vec3(.174,.241,.29)*phase,veil*.62);
        sky+=vec3(.62,.81,1.)*(phase*.41+1.-smoothstep(.023,.028+focus*.005,angle))*(1.-veil*.68);
        #endif
        gl_FragColor=vec4(sky*(1.-.067*focus),1.);
      }`
  }));
  sky.renderOrder = 10;
  return sky;
}

