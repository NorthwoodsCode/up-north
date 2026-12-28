// Ported from OLD site/lib/settlement.js: kept batch (lines 16-83, the instanced furniture batcher); nothing else of settlement is carried
// (its district, journal, downtown and weapons imports stay behind); reformatted to D-30/D-71.
import * as T from '../vendor/three.module.min.js';
import {winterLight} from './winter-light.js';
import {shade} from './optics.js';
import {ground} from '../sim/region.js';

const up = new T.Vector3(0, 1, 0);
const point = (...p) => new T.Vector3(...p);
export function batch(parent, light, center, y = ground(center.x, center.z), yaw = 0) {
  const group = new T.Group(); parent.add(group); group.position.set(center.x, y, center.z); group.rotation.y = yaw;
  const m = new T.Object3D();
  const parts = [[], [], [], []];
  function store(i, col) {
    m.updateMatrix(); parts[i].push([m.matrix.clone(), new T.Color(col).convertLinearToSRGB()]);
  }
  function box(x, y, z, w, h, d, col, rx = 0, ry = 0, rz = 0) {
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(w, h, d); store(0, col);
  }
  function rod(x, y, z, r, h, col, rx = 0, rz = 0) {
    m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.scale.set(r, h, r); store(1, col);
  }
  function beam(a, b, r, col) {
    const v = point(...b).sub(point(...a));
    m.position.fromArray(a).addScaledVector(v, .5); m.scale.set(r, v.length(), r);
    m.quaternion.setFromUnitVectors(up, v.normalize()); store(1, col);
  }
  function round(x, y, z, w, h, d, col) {
    m.position.set(x, y, z); m.rotation.set(0, 0, 0); m.scale.set(w, h, d); store(2, col);
  }
  function cone(x, y, z, r, h, col) {
    m.position.set(x, y, z); m.rotation.set(0, 0, 0); m.scale.set(r, h, r); store(3, col);
  }
  function finish() {
    const shapes = [() => new T.BoxGeometry(), () => new T.CylinderGeometry(1, 1, 1, 10),
      () => new T.SphereGeometry(1, 10, 7), () => new T.ConeGeometry(1, 1, 12)];
    const paint = new T.ShaderMaterial({
      uniforms: {climate: light.climate, sunRay: light.sunRay, shadowDepth: light.shadowDepth,
        sunMatrix: light.sunMatrix, texel: light.texel},
      vertexShader: `
        varying vec3 n,p,albedo;
        void main(){
          vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
          p=world.xyz;albedo=instanceColor;
          mat3 basis=mat3(modelMatrix*instanceMatrix);
          n=normalize(basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
          gl_Position=projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader: `
        ${winterLight}
        ${shade}
        varying vec3 n,p,albedo;
        void main(){
          float key=max(0.,dot(normalize(n),winterKey()));
          float wood=sin(p.y*77.+p.z*3.+sin(p.x*3.1+p.z*7.));
          float wear=fract(sin(dot(floor(p*vec3(24.,52.,21.)),vec3(43.6,9.83,18.3)))*941.43);
          float stain=sin(6.*p.x+4.*p.z+sin(p.y*1.36));
          vec3 c=albedo*(.48+.18*n.y+.36*key+.043*wood+.064*(wear-.5)+.024*stain)*vec3(.81,.92,1.);
          if(albedo.r>.97)c+=albedo*vec3(.62,.45,.29)*lamplight()*(.91+.09*sin(3.7*p.y+p.x*.4));
          else c*=mix(sunlight(p+vec3(0.,.035,0.)),1.,.69*climate.z);
          if(abs(p.x)<4.3&&p.z<4.2&&p.z> -14.1&&p.y<4.1){
            float glow=exp(-.31*length(p-vec3(0.,1.,-3.)))+exp(-.4*length(p-vec3(0.,1.,-13.)));
            c+=vec3(.38,.155,.043)*glow*(.4+albedo);
          }
          gl_FragColor=vec4(winterColor(c,distance(cameraPosition,p)),1.);
        }`
    });
    parts.forEach((items, i) => {
      if (!items.length) return;
      const obj = new T.InstancedMesh(shapes[i](), paint, items.length);
      items.forEach(([matrix, color], k) => {obj.setMatrixAt(k, matrix); obj.setColorAt(k, color);});
      group.add(obj);
    });
    return group;
  }
  return {group, box, rod, beam, round, cone, finish};
}

