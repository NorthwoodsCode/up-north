// Ported from OLD site/lib/ice.js: lake reflection camera, ice strata shaders, paw marks and spray, kept whole; imports re-pointed.

import * as T from '../vendor/three.module.min.js';
import {environment} from './environment.js';
import {shade} from './optics.js';

// Reflect across the lake plane. The reversed horizontal axis is corrected
// in the material when sampling the mirror texture.
export function reflectCamera(mirror, camera, toward) {
  mirror.copy(camera);
  mirror.position.y *= -1;
  camera.getWorldDirection(toward);
  toward.y *= -1;
  mirror.up.set(0, -1, 0);
  mirror.lookAt(toward.add(mirror.position));
}

// Air pockets and veins sit on separate planes within the ice. Refraction
// displaces their apparent positions as the eye moves past the surface.
export const strata = `
  uniform sampler2D inclusions;
  uniform float ignition;
  vec3 strata(vec2 p,vec3 v,vec2 scratches,float frost){
    vec3 through=refract(-v,normalize(vec3(.23*scratches.x,1.,.18*scratches.y)),.763);
    vec2 slope=through.xz/max(.15,-through.y);
    vec2 nearUV=(p+slope*.056)*.228;
    vec3 top=texture2D(inclusions,nearUV).rgb;
    vec3 middle=texture2D(inclusions,(p+slope*.265)*.322+vec2(.78,.25)).rgb;
    vec3 base=texture2D(inclusions,mat2(.85,-.52,.52,.85)*(p+slope*.53)*.144).rgb;
    float crack=top.r+.43*middle.r+.27*base.r;
    float air=top.g*.64+middle.g*.42+.27*base.g;
    vec3 crystal=vec3(.41,.78,.94)*(crack*.63+air*.51+top.b*.44);
    vec2 glow=p-vec2(-.05,-1.41);
    crystal+=vec3(1.,.55,.19)*exp(-dot(glow,glow)*2.)*ignition*(.083+crack*1.8+air*.31);
    return crystal*(1.-frost*.63);
  }`;

// A small patch of granular snow stays behind on the ice when Timber rises.
export function drift(track, maps, sun, light) {
  const g = new T.PlaneGeometry(3.1, 4.9, light ? 56 : 152, light ? 84 : 226).rotateX(-Math.PI / 2);
  g.translate(0, 0, -.41);
  const p = g.attributes.position;
  const feet = Array.from({length: 4}, () => new T.Vector3());
  const hill = (x, z, rx, rz) => Math.exp(-(x * x / (rx * rx) + z * z / (rz * rz)));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const u = Math.abs(x);
    const body = hill(u - .4, z + .32, .4, 1.06);
    const muzzle = hill(u - .227, z + 1.35, .159, .294);
    const blanket = hill(u - .19, z + .27, .48, 1.29);
    const noise = .011 * Math.cos(z * 23 + x * 11) * Math.sin(x * 17 - z * 6) + .004 * Math.sin(x * 67 + z * 49);
    const compression = hill(u - .264, z + .976, .142, .234) + .83 * hill(u - .238, z - .422, .165, .193);
    p.setY(i, -.036 + (body * .121 + muzzle * .137 + blanket * .052) * (1 + .13 * Math.sin(12 * z + 14 * x))
      + noise - .066 * compression);
  }
  g.computeVertexNormals();
  const material = new T.ShaderMaterial({
    uniforms: {...sun, ice: {value: maps.lake}, grains: {value: maps.inclusions}, feet: {value: feet}},
    vertexShader: `
      uniform vec3 feet[4];
      varying float compression;
      varying vec3 p,n;
      varying vec2 st;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;n=normal;st=position.xz;
        compression=0.;
        for(int i=0;i<4;i++){
          vec2 d=(p.xz-feet[i].xz)*vec2(8.6,6.2);
          float r=dot(d,d);
          float load=1.-smoothstep(.081,.17,feet[i].y);
          float imprint=load*exp(-r);
          float displaced=.019*load*exp(-3.*(r-1.48)*(r-1.48));
          p.y+=displaced-imprint*max(.04,p.y+.014);
          n.xz-=d*imprint*1.6;
          compression+=imprint;
        }
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      ${shade}
      uniform sampler2D ice,grains;
      varying float compression;
      varying vec2 st;
      varying vec3 p,n;
      void main(){
        float coat=texture2D(ice,st*1.7).r;
        float grainsNear=texture2D(grains,st*.63).b;
        vec3 key=normalize(vec3(.45,.72,-.54));
        float lit=sunlight(p+vec3(0.,.01,0.));
        float diffuse=.49+.49*max(0.,dot(normalize(n),key));
        vec3 snow=vec3(.72,.85,.96)*(.86+coat*1.47)*diffuse*(.26+.74*lit);
        snow+=vec3(.55,.78,1.)*grainsNear*lit;
        snow*=1.-.53*min(1.,compression);
        gl_FragColor=vec4(snow*(.46+.54*smoothstep(-.021,.076,p.y)),1.);
      }`
  });
  const snow = new T.Mesh(g, material);
  track.add(snow);
  return (distance, wolf) => {
    snow.visible = distance < 11;
    if (!snow.visible) {
      return;
    }
    wolf.limbs.forEach(({foot}, i) => {
      feet[i].set(.085, 0, 0).applyMatrix4(foot.matrixWorld);
    });
  };
}

// Each contact records a position on the lake, not relative to the camera.
// Draw the prints as small transparent patches instead of shading every pixel
// of the lake for every contact. Age and position use the simulation clock.
export function pressureMarks(route, wolf, low) {
  const count = low ? 10 : 22;
  const geometry = new T.PlaneGeometry(.96, .96).rotateX(-Math.PI / 2);
  const ages = new T.InstancedBufferAttribute(new Float32Array(count), 1);
  geometry.setAttribute('age', ages);
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
    vertexShader: `
      attribute float age;
      varying float t;
      varying vec2 st;
      void main(){
        st=uv-.5;t=age;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying float t;
      varying vec2 st;
      void main(){
        float r=length(st);
        if(r>.46)discard;
        float phase=atan(st.x,st.y);
        float angle=phase*4.+.57*sin(phase*5.)+.22*sin(r*49.)+.073*sin(r*148.+phase*7.);
        float crack=(1.-smoothstep(.0001,.006,r*abs(sin(angle))))*(1.-smoothstep(.03,.43,r));
        // Two forward toes, two splayed outside toes and a lobed pad.
        vec2 p=vec2(abs(st.x),st.y);
        float inner=length((p-vec2(.026,.064))*vec2(42.,27.));
        float outer=length((p-vec2(.071,.033))*vec2(44.,29.));
        float pad=length((p-vec2(.024,-.038))*vec2(22.,21.));
        pad=min(pad,length((p-vec2(.0,-.016))*vec2(24.,22.)));
        float toe=min(inner,outer);
        float claw=min(length((p-vec2(.025,.108))*vec2(147.,59.)),
                       length((p-vec2(.079,.073))*vec2(151.,71.)));
        float depth=min(pad,min(toe,claw));
        float pressure=1.-smoothstep(.66,1.07,depth);
        float lip=smoothstep(.78,1.06,depth)*(1.-smoothstep(1.06,1.45,depth));
        float light=crack*smoothstep(r,r+.022,.08+t*2.)*(1.-pressure);
        float f=1.-smoothstep(.57,1.8,t);
        float frost=lip*(.47+.28*sin(181.*p.x+117.*p.y));
        gl_FragColor=vec4(mix(vec3(.014,.04,.066),vec3(.6,.87,1.),max(light,lip)),
          f*min(.89,pressure*.76+frost+light*(.34+.45*exp(-t*8.))));
      }`
  });
  const marks = new T.InstancedMesh(geometry, material, count);
  marks.frustumCulled = false;
  route.add(marks);
  const records = new Map();
  const point = new T.Vector3();
  const m = new T.Object3D();
  let cursor = 0;
  let last = 0;
  const trail = [];
  return run => {
    if (run.time <= 0 || run.time < last) {
      records.clear();
      trail.length = 0;
      cursor = 0;
    }
    last = run.time;
    for (const leg of wolf.limbs) {
      if (!leg.planted || leg.lock === records.get(leg)) {
        continue;
      }
      point.set(.089, 0, 0);
      leg.foot.localToWorld(point);
      records.set(leg, leg.lock);
      trail[cursor++ % count] = {time: last, x: point.x, z: point.z, heading: wolf.root.rotation.y - Math.PI / 2};
    }
    marks.count = 0;
    for (const step of trail) {
      const age = last - step.time;
      if (age > 1.8) {
        continue;
      }
      m.position.set(step.x, .004, step.z + age * 10);
      m.rotation.y = step.heading;
      m.updateMatrix();
      ages.setX(marks.count, age);
      marks.setMatrixAt(marks.count++, m.matrix);
    }
    ages.needsUpdate = marks.instanceMatrix.needsUpdate = true;
  };
}

// Shards reflect the environment along flat cleavage faces. The second
// sample looks through the side of each piece toward the water.
export function fractureGlass(maps) {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: {horizon: {value: maps.horizon}, grains: {value: maps.inclusions}},
    vertexShader: `
      varying vec3 p,local;
      void main(){
        local=position;
        p=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      ${environment}
      uniform sampler2D grains;
      varying vec3 p,local;
      void main(){
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        vec3 v=normalize(cameraPosition-p);
        float rim=pow(1.-abs(dot(v,n)),3.);
        vec3 R=reflect(-v,n),through=refract(-v,n,.763);
        vec3 sky=mountains(vec3(R.x,abs(R.y),R.z),2.);
        vec3 light=mountains(vec3(through.x,abs(through.y),through.z),3.);
        float flake=texture2D(grains,local.xy*.43).r;
        float glint=pow(max(0.,dot(R,normalize(vec3(.38,.77,-.51)))),14.);
        vec3 col=vec3(.08,.19,.26)+sky*(.62+rim)+light*.53+vec3(.67,.89,1.)*(glint+flake*.55+rim*.69);
        gl_FragColor=vec4(col,.48+.47*rim);
      }`
  });
}
// On the final stretch the camera tracks beneath the lake. The reflection
// target now contains a live view of the rig from below. Refract this view
// through the ceiling of the lake, then scatter the light in the water.
export function underside(route, uniforms) {
  const pane = new T.Mesh(new T.PlaneGeometry(140, 140).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      side: T.BackSide, uniforms,
      vertexShader: `
        varying vec3 p;
        void main(){
          p=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        uniform sampler2D mirror,inclusions,lake;
        uniform vec2 resolution;
        uniform float distanceRun;
        varying vec3 p;
        void main(){
          vec2 uv=gl_FragCoord.xy/resolution;
          vec3 dir=normalize(p-cameraPosition);
          vec2 coord=p.xz-vec2(0.,distanceRun);
          float skin=texture2D(lake,coord*.175).g;
          vec2 bump=texture2D(lake,coord*.321).rg-.185;
          vec2 bend=bump*vec2(.032,.055)+.024*(uv-.5);
          vec3 high=texture2D(mirror,clamp(uv+bend,.001,.999)).rgb;
          vec3 field=texture2D(inclusions,coord*.166).rgb;
          vec3 deep=texture2D(inclusions,coord*.239+dir.xz*.137).rgb;
          float crack=field.r+.32*deep.r;
          vec3 ice=high*vec3(.68,.91,1.02)+vec3(.024,.096,.158)*(.55+skin*2.);
          ice+=vec3(.48,.77,.89)*(crack*.77+field.g*.42+deep.b*.34);
          // Light shafts vary with the angle to the surface and are
          // occluded by the wolf overhead.
          float beam=texture2D(lake,vec2(.08*coord.x,dir.z*.4+distanceRun*.009)).g;
          float shaft=smoothstep(.14,.36,beam)*smoothstep(.14,.38,high.b);
          ice+=vec3(.15,.35,.39)*shaft;
          float transmission=smoothstep(.015,.56,dir.y);
          vec3 water=mix(vec3(.003,.026,.06),ice,transmission);
          gl_FragColor=vec4(water,1.);
        }`
    }));
  pane.visible = false;
  route.add(pane);
  return pane;
}
// Water forced up by the separating ice. Each jet divides into beads that
// follow ballistic arcs and stretch along their instantaneous velocity.
export function spray(split, low) {
  let state = 107;
  const random = () => ((state = state * 16807 % 2147483647) / 2147483647);
  const beads = [];
  for (let i = 0; i < 74; i++) {
    const x = (random() - .5) * 14;
    const start = .592 + .54 * random();
    const speed = 3.6 + random() * 2.25;
    const lateral = (random() - .5) * 3;
    const forward = -1.4 + 3 * random();
    const z = -.88 - random() * 4.7;
    for (let k = 0; k < (low ? 9 : 42); k++) {
      const spread = random() ** 2;
      beads.push({x, z, start: start + .108 * random(), v: speed * (.66 + .37 * random()),
        dx: lateral + spread * (random() - .5) * 3.1, dz: forward + spread * (random() - .5) * 1.61,
        size: .0014 + random() ** 4 * .012});
    }
  }
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      varying vec3 n,v;
      void main(){
        vec4 pos=modelMatrix*instanceMatrix*vec4(position,1.);
        v=cameraPosition-pos.xyz;
        n=normalize(mat3(instanceMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*pos;
      }`,
    fragmentShader: `
      varying vec3 n,v;
      void main(){
        vec3 eye=normalize(v);
        float rim=1.-abs(dot(eye,normalize(n)));
        float shine=max(0.,dot(reflect(-eye,normalize(n)),normalize(vec3(.78,.49,-.33))));
        gl_FragColor=vec4(vec3(.47,.79,.94),.23+.42*rim+.65*pow(shine,7.));
      }`
  });
  const drops = new T.InstancedMesh(new T.IcosahedronGeometry(1), material, beads.length);
  drops.frustumCulled = false;
  split.add(drops);
  const m = new T.Object3D();
  const axis = new T.Vector3(0, 1, 0);
  const velocity = axis.clone();
  return t => {
    drops.count = 0;
    for (const bead of beads) {
      const {x, z, start, v, dx, dz, size} = bead;
      const u = t - start;
      const y = -.55 + v * u - 4.905 * u * u;
      const depth = z + dz * u;
      if (u < 0 || y < -.59 || depth > 0 || depth < -6.15) {
        continue;
      }
      m.position.set(x + dx * u, y, depth);
      velocity.set(dx, v - 9.81 * u, dz);
      m.scale.set(size, size * (1 + velocity.length() * .58), size);
      m.quaternion.setFromUnitVectors(axis, velocity.normalize());
      m.updateMatrix();
      drops.setMatrixAt(drops.count++, m.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
  };
}
