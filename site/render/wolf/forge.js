// Ported from OLD site/lib/forge.js: the colour constants and forge(), which builds the wolf's metal parts and shader; nothing cut.
import {moonlight} from '../moonlight.js';
import {shade, shadowUniforms} from '../optics.js';
import {environment} from '../environment.js';
import * as T from '../../vendor/three.module.min.js';

// Mesh construction stays in the local frame of each joint. Hundreds of screws,
// shutters and scales are batched into one indexed draw per moving rigid part.
const V = (x, y, z) => new T.Vector3(x, y, z);
const unit = V(0, 1, 0);
export const iron = 0x253043;
export const carbon = 0x0b111b;
export const steel = 0x51647b;
export const silver = 0x94a7b7;
export const copper = 0xad582f;
export const brass = 0xdd9654;
export const amber = 0xff9b24;
export const white = 0xffeb9c;

function finish(lite) {
  // A tile of two independent noise channels for the direction of machining
  // and the much coarser dusting of ice. Generated once, sampled in part space.
  let seed = 3791;
  const map = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < map.length; i++) {
    seed = (seed * 16807) % 2147483647;
    map[i] = seed % 256;
  }
  const texture = new T.DataTexture(map, 256, 256);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return new T.ShaderMaterial({
    defines: lite ? {LITE: 1} : {},
    uniforms: {
      ...shadowUniforms(),
      scan: {value: new T.Vector3(0, 0, -4)},
      clipScan: {value: false},
      snow: {value: 1},
      wet: {value: 0},
      damage: {value: 0},
      health: {value: 1},
      grain: {value: texture},
      power: {value: 12},
      horizon: {value: null},
      metal: {value: null},
      machining: {value: null},
      signal: {value: new T.Vector2(0, -100)}
    },
    vertexShader: `
      attribute vec3 alloy;
      attribute float lamp;
      varying vec3 normalW, world, local, tint;
      varying float circuit;
      void main(){
        local=position;
        normalW=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
        tint=alloy;
        circuit=lamp;
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xyz;
        gl_Position=projectionMatrix*(modelViewMatrix*vec4(position,1.));
      }`,
    fragmentShader: `
      ${environment}
      ${shade}
      ${moonlight}
      uniform sampler2D grain,metal,machining;
      uniform float snow,wet,damage,health;
      uniform vec3 scan;
      uniform bool clipScan;
      // Trowbridge-Reitz microfacets with Smith visibility and Schlick Fresnel.
      vec3 specular(vec3 n,vec3 v,vec3 l,vec3 f0,float rough){
        vec3 h=normalize(v+l);
        float nl=max(dot(n,l),0.),nv=max(dot(n,v),.001);
        float nh=max(dot(n,h),0.),vh=max(dot(v,h),0.);
        float a2=rough*rough*rough*rough;
        float f=nh*nh*(a2-1.)+1.;
        float D=a2/(3.14159*f*f);
        float vis=.5/max(.0001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
        return nl*D*vis*(f0+(1.-f0)*pow(1.-vh,5.));
      }
      uniform vec2 signal;
      uniform float power;
      varying vec3 normalW, world, local, tint;
      varying float circuit;
      void main(){
        float boundary=dot(world.xz,scan.xy)-scan.z;
        if(clipScan&&boundary<0.)discard;
        // Blend a second projection into steep facets to avoid stretching
        // the material into long streaks along the brow and upper spine.
        vec2 uv=local.xy+vec2(.53,-.88)*local.z;
        vec2 crossGrain=local.xz+vec2(-.55,.23)*local.y;
        vec3 scoring=texture2D(machining,uv*vec2(1.67,2.6)).rgb;
        float scoringMask=smoothstep(.3,.65,scoring.b);
        #ifdef LITE
        vec3 N=normalize(normalW);
        vec3 V=normalize(cameraPosition-world);
        vec3 R=reflect(-V,N);
        float grazing=1.-clamp(dot(N,V),0.,1.);
        float grainY=texture2D(metal,crossGrain*1.3).r;
        float scrape=grainY-.31;
        float sky=smoothstep(-.27,.78,N.y);
        vec3 env=vec3(.52,.74,1.)*(.12+.37*sky+grazing*grazing*.62);
        float key=max(0.,dot(R,vec3(.48,.69,-.53)));
        key*=key;key*=key;key*=key;key*=key;
        vec3 col=tint*(.4+sky*.52+scrape*1.56)+env*(.05+tint*.25+key*.9+grazing*grazing*sky*.68);
        col+=smoothstep(.3,.46,grainY)*sky*.45*snow;
        col+=scoringMask*vec3(.18,.17,.16);
        #else
        vec3 dust=texture2D(grain,uv*1.7).xyz;
        float grainY=mix(texture2D(metal,uv*vec2(.91,1.48)).r,
          texture2D(metal,crossGrain*1.72).r,.55);
        float chips=texture2D(metal,uv*.29).g;
        dust=mix(dust,texture2D(grain,crossGrain*1.12).xyz,.54);
        float wear=texture2D(grain,crossGrain*.39).g;
        float copper=smoothstep(.045,.24,tint.r-tint.b);
        float dark=1.-smoothstep(.053,.186,max(tint.b,tint.r));
        float roughness=clamp(.37+.55*(.29-grainY)+.24*(wear-.5)+.22*dark-.106*scoringMask,.175,.78);
        vec3 axis=normalize(normalW);
        vec3 dx=dFdx(world),dy=dFdy(world);
        vec3 tangent=cross(dy,axis),bitangent=cross(axis,dx);
        float det=dot(dx,tangent);
        vec3 bump=sign(det)*(dFdx(grainY)*tangent+dFdy(grainY)*bitangent);
        vec3 T=normalize(cross(abs(axis.y)>.92?vec3(0.,0.,1.):vec3(0.,1.,0.),axis));
        vec3 B=cross(axis,T);
        vec3 N=normalize(axis-.00032*bump/max(abs(det),.00000001)+.068*(dust-.5)
          +.46*((scoring.r-.502)*T+(scoring.g-.502)*B));
        vec3 V=normalize(cameraPosition-world);
        vec3 R=reflect(-V,N);
        float grazing=1.-clamp(dot(N,V),0.,1.);
        float rim=grazing*grazing;
        float sky=smoothstep(-.27,.78,N.y);
        float bright=max(tint.r,max(tint.g,tint.b));
        float shine=(.102+bright*.67)*(.86+grainY*.55)*(1.-.61*dark);
        vec3 env=mountains(vec3(R.x,abs(R.y),R.z),roughness*14.);
        env*=mix(.57,.97,smoothstep(-.32,.02,R.y));
        // A cold rim from high behind the animal catches the leading edges
        // of the vanes. A warm reflection sweeps across each passing joint.
        vec3 moon=normalize(vec3(.48,.69,-.56));
        vec3 silver=mix(vec3(.81,.916,1.),vec3(1.,.562,.253),copper);
        env+=silver*pow(max(0.,dot(R,moon)),mix(118.,13.,roughness))*1.95;
        env+=silver*pow(max(0.,dot(R,normalize(vec3(-.48,.72,.5)))),32.)*.76;
        env+=vec3(1.,.572,.239)*pow(max(0.,dot(R,normalize(vec3(-.92,.27,-.23)))),21.)*1.6;
        vec3 light=vec3(signal.x,1.45,signal.y)-world;
        light.x+=light.x>0.?-1.3:1.3;
        env+=vec3(1.,.46,.11)*pow(max(0.,dot(R,normalize(light))),6.)*6./(1.+dot(light,light));
        float scrape=clamp((chips-.293)*2.9+.28*(wear-.45),-.35,.86);
        vec3 col=tint*(.17+.53*sky+.39*max(dot(N,moon),0.))*(.79+scrape);
        col+=env*shine*(mix(vec3(.83),tint,.46)+rim*.75);
        col+=silver*rim*(.036+.37*sky)*(.82+scrape);
        float frost=smoothstep(.463,.691,wear*.49+dust.r*.31+grainY*.35)*smoothstep(.24,.86,N.y);
        float iceEdge=smoothstep(.66,.96,N.y)*smoothstep(.19,.44,chips);
        frost=max(frost,iceEdge*.42);
        float ao=clamp(.89+.47*(wear-.4)+.4*scrape,.54,1.);
        float sun=sunlight(world+N*.005);
        vec3 glint=specular(N,V,moon,mix(vec3(.13),tint,.74),max(.275,roughness));
        col*=ao*mix(.58,1.,sun);
        col+=silver*min(vec3(1.81),glint*.34)*sun;
        vec3 fire=normalize(vec3(-.7,.42,-.58));
        vec3 flash=specular(N,V,fire,vec3(.37),roughness);
        col+=vec3(1.,.56,.26)*min(vec3(1.2),flash*.79)*(.4+.6*sun);
        col+=silver*scoringMask*(.14+rim*.35+max(0.,dot(N,moon))*.16);
        col+=vec3(.23,.11,.04)*smoothstep(.86,1.,grazing)*sun;
        col+=vec3(1.,.4,.09)*specular(N,V,normalize(light),vec3(.22),.48)*1.7/(1.+dot(light,light));
        col=mix(col,vec3(.78,.89,1.),clamp(frost*(.96+scrape)*snow,0.,.95));
        col+=silver*(.09+wear*.21)*pow(grazing,4.)*(.34+sky);
        col*=.56+.44*smoothstep(.01,.49,world.y);
        #endif
        if(course>=0.){
          float open=clearing(world);
          col*=.71+.27*open;
          col+=vec3(.012,.135,.113)*northernLight(world)*max(.0,R.y)*(.23+.64*grazing);
        }
        if(circuit<=0.){
          // Wet plates darken between highlights until the lake water dries.
          col=mix(col,.76*col+env*(.09+.34*grazing*grazing),wet);
          if(exploring)col=winterColor(col,length(cameraPosition-world));
        }
        if(circuit>0.){
          float on=smoothstep(circuit,circuit+.19,power);
          // Preserve brushed micro-scratches and reflected light on the
          // clear covers even after the underlying lamps have ignited.
          vec3 glow=tint*vec3(1.23,.98,.83)*(.72+grainY+.21*scrape);
          if(abs(circuit-.14)<.0004){
            vec2 iris=local.xy/.084;
            float r=length(iris);
            float theta=atan(iris.y,iris.x);
            float fibers=texture2D(grain,vec2(theta*.53,r*.025)).x;
            float ring=exp(-abs(r-.61)*13.);
            float lit=(.51+.83*fibers+.77*ring)*(1.-smoothstep(.71,1.,r));
            glow=vec3(1.,.39,.071)*lit+env*.23;
          }
          float alive=health;

          col=mix(tint*.095,glow,on*alive)+env*.15;
        }
        if(abs(circuit-.143)<.0001){
          // Curved cornea. Intersect the refracted ray with a recessed iris.
          vec2 cap=local.xy/vec2(.103,.095);
          vec3 lensNormal=normalize(vec3(cap*.47,sqrt(max(.001,1.-dot(cap,cap)))));
          vec2 ray=cap+.29*refract(vec3(0.,0.,-1.),lensNormal,.72).xy;
          float r=length(ray),phi=atan(ray.y,ray.x);
          float fibers=texture2D(grain,vec2(phi*.485,r*.042)).g;
          float iris=exp(-abs(r-.47)*5.)*(.164+.96*fibers+.118*cos(phi*47.+1.42*r)+.14*sin(91.*phi-3.5*r));
          float pupil=mix(.61,.19,smoothstep(.11,.72,power))+.069*smoothstep(.72,1.1,power);
          float alive=smoothstep(.12,.43,power)*health;
          float inner=1.-smoothstep(.58,.9,r);
          vec3 lens=vec3(1.,.415,.064)*iris*inner*alive*1.83*smoothstep(pupil-.02,pupil+.026,r);
          lens+=vec3(1.,.66,.22)*exp(-abs(r-pupil-.045)*62.)*alive*1.53;
          lens*=.68+.32*smoothstep(.0,.34,-cap.y);
          lens+=vec3(1.,.88,.67)*exp(-240.*dot(cap-vec2(.244,.238),cap-vec2(.244,.238)));
          float rimLight=pow(1.-max(dot(N,V),0.),3.);
          col=lens+env*(.065+.61*rimLight)+vec3(.019,.021,.026);
          col+=vec3(1.,.92,.77)*pow(max(0.,dot(reflect(-V,N),normalize(vec3(-.83,.52,-.22)))),48.)*1.8;
        }
        if(circuit<=0.&&damage>0.){
          float nick=smoothstep(.409,.47,grainY)*smoothstep(.35,.43,abs(sin(local.x*27.+local.y*81.)));
          col=mix(col,vec3(.87,.62,.41),damage*nick*.82);
        }
        if(health<.5)col=col*vec3(1.,.21,.17)+vec3(.52,.024,.01);

        col+=vec3(.24,.86,1.)*exp(-abs(boundary)*57.);
        gl_FragColor=vec4(col,1.);
      }`
  });
}

export function forge(detail, lite, model, sculpt) {
  const material = finish(lite);
  const batches = new Map();
  const shapes = new Map();
  const steps = detail && !lite ? 16 : 8;
  const joints = new Map();
  function joint(parent, name, x = 0, y = 0, z = 0) {
    const pivot = new T.Group();
    joints.set(name, pivot);
    pivot.name = name;
    pivot.position.set(x, y, z);
    parent.add(pivot);
    return pivot;
  }
  function add(parent, geometry, color, pos, rotation, scale, delay = 0) {
    if (!batches.has(parent)) {
      batches.set(parent, {pos: [], norm: [], index: [], color: [], lamp: []});
    }
    const b = batches.get(parent);
    const m = new T.Matrix4().compose(pos, rotation, scale);
    const n = new T.Matrix3().getNormalMatrix(m);
    const p = V();
    const a = geometry.attributes;
    const offset = b.pos.length / 3;
    const red = (color >> 16) / 255;
    const green = ((color >> 8) & 255) / 255;
    const blue = (color & 255) / 255;
    for (let i = 0; i < a.position.count; i++) {
      p.fromBufferAttribute(a.position, i).applyMatrix4(m);
      b.pos.push(p.x, p.y, p.z);
      p.fromBufferAttribute(a.normal, i).applyNormalMatrix(n);
      b.norm.push(p.x, p.y, p.z);
      b.color.push(red, green, blue);
      b.lamp.push(delay);
    }
    for (const i of geometry.index.array) {
      b.index.push(i + offset);
    }
  }
  function shape(id, build) {
    if (!shapes.has(id)) {
      shapes.set(id, build());
    }
    return shapes.get(id);
  }
  function bulb(node, color, p, axes, delay = 0) {
    const geo = shape('sphere', () => new T.SphereGeometry(1, steps, steps / 2));
    add(node, geo, color, V(...p), new T.Quaternion(), V(...axes), delay);
  }
  function tube(node, color, start, end, r, tip = r, delay = 0, n = steps) {
    const a = V(...start);
    const d = V(...end).sub(a);
    const length = d.length();
    const g = shape('bar' + n + ':' + tip / r, () => new T.CylinderGeometry(tip / r, 1, 1, n));
    add(node, g, color, a.addScaledVector(d, .5), new T.Quaternion().setFromUnitVectors(unit, d.normalize()), V(r, length, r), delay);
  }
  function rim(node, color, p, r, width, delay = 0, arc = Math.PI * 2, angle = 0) {
    const n = Math.max(6, Math.ceil((detail && !lite ? 48 : 16) * arc / (Math.PI * 2)));
    const g = shape('rim' + width / r + ':' + arc, () => new T.TorusGeometry(1, width / r, detail && !lite ? 6 : 4, n, arc));
    add(node, g, color, V(...p), new T.Quaternion().setFromAxisAngle(V(0, 0, 1), angle), V(r, r, r), delay);
  }
  function cable(node, color, path, r, delay = 0) {
    const curve = new T.CatmullRomCurve3(path.map(p => V(...p)));
    const g = new T.TubeGeometry(curve, detail && !lite ? 12 : 5, r, detail && !lite ? 6 : 4, false);
    add(node, g, color, V(), new T.Quaternion(), V(1, 1, 1), delay);
  }
  // Rings run from -X to +X. Each defines height, two radii and optional Z.
  function profile(sections, n, sharp = false) {
    const vertices = [];
    const indices = [];
    for (const [i, [x, y, h, w, z = 0]] of sections.entries()) {
      for (let j = 0; j < n; j++) {
        const t = (j + (sharp ? 0 : .5)) * 2 * Math.PI / n;
        const ridge = sharp && j === 0 ? 1.33 : 1;
        vertices.push(x, y + h * ridge * Math.cos(t), z + w * Math.sin(t));
        if (i) {
          const a = i * n + j;
          const b = i * n + (j + 1) % n;
          indices.push(a - n, b - n, a, b - n, b, a);
        }
      }
    }
    const last = (sections.length - 1) * n;
    for (let j = 1; j < n - 1; j++) {
      indices.push(0, j + 1, j, last, last + j, last + j + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  function hull(node, color, sections, n = steps, delay = 0) {
    add(node, profile(sections, n), color, V(), new T.Quaternion(), V(1, 1, 1), delay);
  }
  function blade(node, color, root, tip, out, width, depth, delay = 0) {
    const x = V(...root).sub(V(...tip));
    const length = x.length();
    x.normalize();
    const z = x.clone().cross(V(...out)).normalize();
    const y = z.clone().cross(x);
    const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
    const g = shape('quill', () => profile([
      [0, 0, .035, .012], [.17, .33, .16, .23], [.48, .54, .41, .645],
      [.74, .42, .67, 1], [.96, 0, .57, .77], [1, -.2, .39, .55]
    ], detail && !lite ? 8 : 6, true));
    add(node, g, color, V(...tip), q, V(length, depth, width), delay);
  }
  function attach(node, geo) {
    const part = new T.Mesh(geo, material);
    part.name = node.name + ' shell';
    node.add(part);
  }
  function assemble() {
    if (model) {
      for (const [name, geo] of model) {
        attach(joints.get(name), geo);
      }
    }
    for (const [node, b] of batches) {
      if (sculpt?.[node.name]) {
        const [points, normals, colors, indices] = sculpt[node.name];
        const offset = b.pos.length / 3;
        b.pos.push(...points);
        b.norm.push(...normals);
        for (const c of colors) {
          b.color.push((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);
          b.lamp.push(0);
        }
        for (const i of indices) {
          b.index.push(offset + i);
        }
      }
      const geo = new T.BufferGeometry();
      for (const [name, v, d] of [['position', b.pos, 3], ['normal', b.norm, 3], ['alloy', b.color, 3], ['lamp', b.lamp, 1]]) {
        geo.setAttribute(name, new T.Float32BufferAttribute(v, d));
      }
      geo.setIndex(b.index);
      attach(node, geo);
    }
    batches.clear();
    shapes.clear();
    return material.uniforms;
  }
  // The same runtime trim fits the shipped GLBs and the procedural rig.
  // Keep it separate from the base geometry baked by export-wolf.
  const trim = {tube, blade, hull};
  const skip = () => {};
  if (model) {
    return {joint, hull: skip, tube: skip, rim: skip, cable: skip, bulb: skip, blade: skip, assemble, trim};
  }
  return {joint, hull, tube, rim, cable, bulb, blade, assemble, trim};
}
