// Ported from OLD site/lib/wildlife.js: kept ravenFlock and its raven geometry, dropped forestLife (it takes the arcade course's chunks,
// the powder and the eyeshine lanes that belong to that course) and the seedStream import it needed; reformatted.
import * as T from '../vendor/three.module.min.js';

// Build the body along +X. The elbow leads the wrist on the downstroke, with the six outermost flight feathers trailing the leading edge.
function raven() {
  const points = [];
  const wings = [];
  function triangle(a, b, c, wing = 0) {
    points.push(...a, ...b, ...c);
    wings.push(wing, wing, wing);
  }
  const profile = [
    [-.34, .03, .012, .016], [-.22, .02, .024, .094], [-.1, 0, .082, .079],
    [.08, .02, .098, .091], [.16, .084, .059, .068], [.229, .085, .052, .049], [.32, .073, .006, .005]
  ];
  function ring(i, j) {
    const [x, y, h, w] = profile[i];
    const a = j * Math.PI / 4;
    return [x, y + h * Math.cos(a), w * Math.sin(a)];
  }
  for (let i = 1; i < profile.length; i++) {
    for (let j = 0; j < 8; j++) {
      const a = ring(i - 1, j);
      const b = ring(i, j);
      const c = ring(i, j + 1);
      const d = ring(i - 1, j + 1);
      triangle(a, b, c);
      triangle(c, d, a);
    }
  }
  for (const side of [-1, 1]) {
    const outline = [[.052, -.124, .122], [.21, -.177, .088], [.38, -.15, .18], [.6, -.065, .093], [.65, .016, .063]];
    for (let i = 1; i < outline.length; i++) {
      const edge = (k, j) => [outline[k][j], .043, side * outline[k][0]];
      triangle(edge(i - 1, 1), edge(i, 1), edge(i, 2), 1);
      triangle(edge(i, 2), edge(i - 1, 2), edge(i - 1, 1), 1);
    }
    for (let i = 0; i < 6; i++) {
      const z = .72 - .008 * i * i;
      const x = .059 - i * .049;
      triangle([.085, .043, .43 * side], [x, .035, z * side], [x - .048, .043, (z - .06) * side], 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  g.setAttribute('wing', new T.Float32BufferAttribute(wings, 1));
  return g;
}

// Adds eight ravens to `track` and returns update(age, x, y, z, side): the flock is visible for age 0 to 4.6 s after the flush.
export function ravenFlock(track) {
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {age: {value: 0}},
    vertexShader: `
      uniform float age;
      attribute float wing;
      varying vec3 point;
      void main(){
        vec3 p=position;
        if(wing>.5){
          float phase=age*(18.+instanceMatrix[1].y*2.)+instanceMatrix[3].z*3.;
          float beat=1.-.78*smoothstep(1.4,2.8,age);
          vec2 turn=.19+beat*vec2(.94,.93)*sin(phase-vec2(.0,.84));
          vec2 span=vec2(min(.32,abs(p.z)),max(0.,abs(p.z)-.32));
          p.y+=dot(span,sin(turn));
          p.z=sign(p.z)*dot(span,cos(turn));
        }
        point=(modelMatrix*instanceMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader: `
      varying vec3 point;
      void main(){
        vec3 n=normalize(cross(dFdx(point),dFdy(point)));
        vec3 feather=vec3(.012,.019,.033)+vec3(.056,.1,.15)*max(n.y,0.);
        gl_FragColor=vec4(mix(feather,vec3(.14,.28,.39),smoothstep(8.,42.,distance(cameraPosition,point))),1.);
      }`
  });
  const birds = new T.InstancedMesh(raven(), material, 8);
  const m = new T.Object3D();
  birds.frustumCulled = false;
  track.add(birds);
  return (age, x, y, z, side) => {
    birds.visible = age >= 0 && age < 4.6;
    if (!birds.visible) {
      return;
    }
    material.uniforms.age.value = age;
    for (let j = 0; j < birds.count; j++) {
      const a = Math.max(0, age - .098 * j);
      m.position.set(x + side * (.87 * Math.sin(j) - a * (4.6 + .93 * Math.sin(7 * j))),
        y + .54 * Math.sin(j * 4) + 1.1 * a + 1.3 * (1 - Math.exp(-2 * a)),
        z - j * .95 + a * (.65 + 1.31 * Math.sin(j * 3.7)));
      m.rotation.set(.19 * Math.cos(a * 2 + j), side > 0 ? Math.PI + .18 : -.18, .21 + .44 * Math.exp(-2 * a));
      m.scale.setScalar(.8 + .21 * Math.cos(j * 2));
      m.updateMatrix();
      birds.setMatrixAt(j, m.matrix);
    }
    birds.instanceMatrix.needsUpdate = true;
  };
}
