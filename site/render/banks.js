// Ported from OLD site/lib/banks.js: kept stoneAndSnow, rockShape, instances, woodBuilder (test-only until M4; with the vert chunk and
// V helper),
// dropped shoreline, elevation, deadwood, waterfall, shore (the arcade lake-crossing course banks; they need duration from mechanics and
// the course's own bank function, none carried) and the conifers and mechanics imports that went with them; reformatted to D-30/D-71.
import * as T from '../vendor/three.module.min.js';
import {moonlight} from './moonlight.js';

const vert = `
  varying vec3 vPoint,n;
  varying vec2 barkUV;
  void main(){
    vec4 p=vec4(position,1.);
    n=normal;
    #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      mat3 transform=mat3(instanceMatrix);
      n=normalize(transform*(n/vec3(dot(transform[0],transform[0]),dot(transform[1],transform[1]),dot(transform[2],transform[2]))));
    #endif
    // Obstacles rotate in object space, unlike the instanced scenery.
    n=mat3(modelMatrix)*n;
    barkUV=uv;
    vPoint=(modelMatrix*p).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(vPoint,1.);
  }`;

export function stoneAndSnow(maps, light, kind = 'rock') {
  return new T.ShaderMaterial({
    uniforms: {...light, rock: {value: maps.granite}, relief: {value: maps.graniteNormal},
      ice: {value: maps.lake}, bark: {value: maps.bark}},
    defines: {[kind.toUpperCase()]: 1}, vertexShader: vert,
    fragmentShader: `
      ${moonlight}
      varying vec3 vPoint,n;
      varying vec2 barkUV;
      uniform sampler2D rock,relief,ice,bark;
      void main(){
        vec3 N=normalize(n);
        vec2 q=coursePoint(vPoint);
        vec2 uv=vec2(.57*q.x+.74*q.y,vPoint.y+.16*q.x-.13*q.y);
        vec2 st=uv;
        // Blend the three projections, never their UVs. A steep face
        // retains its grain around the snowy shoulder of a boulder.
        vec3 weights=pow(abs(N),vec3(4.));
        weights/=dot(weights,vec3(1.));
        vec3 coord=vec3(q.x,vPoint.y,q.y)*.49;
        vec3 albedo=texture2D(rock,coord.zy).rgb*weights.x+
          texture2D(rock,coord.xz).rgb*weights.y+texture2D(rock,coord.xy).rgb*weights.z;
        vec3 bump=texture2D(relief,coord.zy).rgb*weights.x+
          texture2D(relief,coord.xz).rgb*weights.y+texture2D(relief,coord.xy).rgb*weights.z;
        bump=bump*2.-1.;
        float grain=texture2D(ice,st*.56).r;
        float dust=texture2D(ice,st*2.43).g;
        float snow=smoothstep(.40,.81,N.y+.35*bump.x+.73*(grain-.17)+dust*.35);
        #ifdef SOIL
          snow=smoothstep(.24,.7,N.y+.47*bump.x+.19*grain);
        #endif
        #ifdef WOOD
          albedo=texture2D(bark,barkUV*vec2(1.61,3.9)).rgb;
          snow=smoothstep(.25,.59,N.y+.36*grain+.12*bump.x);
        #endif
        vec3 normalFine=normalize(N+vec3(bump.x,bump.y,bump.x*.64)*mix(.74,.23,snow));
        float open=clearing(vPoint);
        float d=max(0.,dot(normalFine,winterKey()));
        float wrap=clamp(normalFine.y*.45+.55,0.,1.);
        vec3 shade=albedo*vec3(.24,.34,.47)*(.41+.69*wrap+1.53*d*open);
        vec3 cap=vec3(.67,.84,.97)*(.21+.25*wrap+.72*d*open)*(.74+.77*grain+.69*dust);
        cap+=vec3(.016,.093,.09)*northernLight(vPoint);
        vec3 color=mix(shade,cap,snow);
        color*=.28+.72*smoothstep(-.05,.57,vPoint.y);
        #ifdef SOIL
          float rim=1.-smoothstep(.03,.19,vPoint.y+.19*bump.x);
          color+=rim*vec3(.21,.34,.43)*(.4+grain+open*.35);
        #endif
        float range=distance(vPoint,cameraPosition);
        gl_FragColor=vec4(winterColor(mix(color,vec3(.102,.213,.302),1.-exp(-.00052*range*range)),range),1.);
      }`
  });
}

export function rockShape(low, variant = 0) {
  // Indexed rings share normals at the seams. Differential erosion
  // rounds the shoulders but leaves thin bands of exposed granite.
  const g = new T.SphereGeometry(1, low ? 10 : 19, low ? 7 : 13);
  const p = g.attributes.position;
  const phase = variant * 2.69;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const strata = Math.sin((y + .19 * x - .13 * z) * 14 + phase);
    const r = 1 + .096 * Math.sin(4 * x + 6 * z + 2 * y + phase) + .102 * Math.cos(5 * y - 3 * z + phase)
      + .04 * strata + .023 * Math.sin(13 * x + 9 * z);
    p.setXYZ(i, (x + .19 * y) * r, (.54 * y + .24 * Math.tanh(y * 3.5)) * r + .097 * x, z * r * (1 + .13 * variant));
  }
  g.computeVertexNormals();
  const n = g.attributes.normal;
  const v = new T.Vector3();
  const radial = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(n, i).lerp(radial.fromBufferAttribute(p, i).normalize(), .36).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

export function instances(group, geometry, material, transforms) {
  if (!transforms.length) return;
  const mesh = new T.InstancedMesh(geometry, material, transforms.length);
  transforms.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  group.add(mesh);
  return mesh;
}

const V = (...xyz) => new T.Vector3(...xyz);

// One batched mesh per bank section. Forks start on the parent curve,
// with a drooping tip and a tapered, uneven bark cross section.
export function woodBuilder(low) {
  const position = [];
  const uv = [];
  const indices = [];
  function limb(start, end, r, tip, bend) {
    const sides = low ? 5 : 8;
    const steps = low ? 4 : 8;
    const curve = new T.QuadraticBezierCurve3(start, start.clone().lerp(end, .52).add(bend), end);
    const frames = curve.computeFrenetFrames(steps, false);
    const p = V();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const center = curve.getPointAt(t);
      for (let j = 0; j <= sides; j++) {
        const angle = 2 * Math.PI * j / sides;
        const width = (r + (tip - r) * t) * (1 + .095 * Math.cos(3 * angle + 2 * t) + .052 * Math.sin(5 * angle + 12 * t));
        p.copy(center).addScaledVector(frames.normals[i], Math.cos(angle) * width)
          .addScaledVector(frames.binormals[i], Math.sin(angle) * width);
        const k = position.length / 3;
        position.push(p.x, p.y, p.z); uv.push(j / sides, t * curve.getLength() * .46);
        if (i && j) indices.push(k - sides - 2, k - sides - 1, k - 1, k - sides - 1, k, k - 1);
      }
    }
    return curve;
  }
  function geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices); g.computeVertexNormals(); return g;
  }
  return {limb, geometry};
}
