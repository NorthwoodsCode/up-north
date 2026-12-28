// Ported from OLD site/lib/snowfall.js: kept snowfall (whole file); import re-pointed to ../sim/seed.js; reformatted to D-30/D-71.
import * as T from '../vendor/three.module.min.js';
import {seedStream} from '../sim/seed.js';

// A periodic volume follows the eye. World coordinates and integrated
// wind keep the same flakes in view across turns, gusts and camera zooms.
export function snowfall(parent, low) {
  const random = seedStream(447);
  const count = low ? 4600 : 12000;
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(Float32Array.from({length: count * 3}, () => random() * 24), 3));
  const uniforms = {time: {value: 0}, drift: {value: 0}, strength: {value: 0}, height: {value: 0}};
  const mesh = new T.Points(geo, new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float time,drift,strength,height;
      varying float alpha,tilt;
      void main(){
        float weight=fract(position.y*21.634);
        vec3 p=position;
        p.y-=time*(.92+weight*1.42);
        p.x+=drift*(.74+.36*weight)+.23*sin(position.z*4.+time*1.29);
        p.z+=.28*cos(position.x+time*.79);
        p=mod(p-cameraPosition+12.,24.)-12.;
        float d=length(p);
        vec3 v=mat3(viewMatrix)*p;
        alpha=smoothstep(.82,2.3,d)*(1.-smoothstep(8.,12.,d))*(.48+.48*weight);
        tilt=viewMatrix[0].x*strength;
        gl_Position=projectionMatrix*vec4(v,1.);
        gl_PointSize=clamp((.011+.026*weight)*height/max(1.,-v.z),1.4,12.);
      }`,
    fragmentShader: `
      varying float alpha,tilt;
      void main(){
        vec2 q=gl_PointCoord-.5;
        q.x-=q.y*.8*tilt;
        q.x*=1.+abs(tilt);
        gl_FragColor=vec4(.82,.917,1.,alpha*(1.-smoothstep(.02,.48,length(q))));
      }`
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 11; parent.add(mesh);
  return {mesh, draw(s, reduce, height) {
    mesh.visible = !reduce;
    uniforms.height.value = height;
    uniforms.time.value = s.time;
    uniforms.drift.value = s.drift;
    uniforms.strength.value = s.sky.storm * (s.sky.sheltered ? .28 : 1);
    geo.setDrawRange(0, Math.round(count * (.047 + .953 * s.sky.snow)));
  }};
}
