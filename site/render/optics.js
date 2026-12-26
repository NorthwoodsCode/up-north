// Ported from OLD site/lib/optics.js: the shadow pass, depth-aware mist and tone resolve; shadow()'s last argument is now a sky object
// (s.sky or skyAt(minutes)) for shadowRay(sky) instead of a minute count; null keeps the fixed light.

import {woodsLight, mistVolume} from './moonlight.js';
import {shadowRay} from './winter-light.js';
import * as T from '../vendor/three.module.min.js';

export const shade = `
  uniform sampler2D shadowDepth;
  uniform mat4 sunMatrix;
  uniform float texel;
  float sunlight(vec3 p){
    if(texel==0.)return 1.;
    vec3 q=(sunMatrix*vec4(p,1.)).xyz*.5+.5;
    if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return 1.;
    float sum=0.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      float depth=texture2D(shadowDepth,q.xy+vec2(float(i),float(j))*texel*1.33).r;
      sum+=step(q.z-.002,depth);
    }
    return .48+sum*(.52/9.);
  }`;

export function shadowUniforms() {
  return {sunMatrix: {value: new T.Matrix4()}, texel: {value: 0}, shadowDepth: {value: null}};
}

function target(hdr = false) {
  return new T.WebGLRenderTarget(1, 1, {depthTexture: new T.DepthTexture(1, 1), type: hdr ? T.HalfFloatType : T.UnsignedByteType});
}

// The shadow pass follows the rig, independent of the chase camera. The
// orthographic bounds stay small enough to resolve gaps between the plates.
export function optics(renderer, scene, quality) {
  const light = new T.OrthographicCamera(-3.4, 3.4, 3.4, -3.4, .1, 16);
  // Preserve peak intensity until after bloom. Keep an 8-bit path for
  // devices that cannot render a floating-point color attachment.
  const hdr = renderer.extensions.has('EXT_color_buffer_float');
  const shadow = target();
  const frame = target(hdr);
  const depth = new T.MeshBasicMaterial({colorWrite: false});
  const lighting = woodsLight();
  const sun = {...shadowUniforms(), ...lighting.uniforms};
  const screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mist = mistVolume(renderer, screen, frame, lighting.uniforms, quality);
  const uniforms = {aerial: {value: mist.texture}, extent: {value: new T.Vector2()}, occlusion: {value: 0},
    worldFromEye: {value: new T.Matrix3()}, air: {value: 0}, farPlane: {value: 150}, image: {value: frame.texture},
    range: {value: frame.depthTexture}, pixel: {value: new T.Vector2()}, focus: {value: 0}, vision: {value: 0}};
  const pass = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms, depthWrite: false, depthTest: false,
    vertexShader: `
      varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      uniform sampler2D image,range,aerial;
      uniform vec2 pixel,extent;
      uniform mat3 worldFromEye;
      uniform float occlusion,air,farPlane;
      uniform float focus,vision;
      varying vec2 st;
      // Reconstruct camera space from the non-linear depth buffer.
      vec3 eyePoint(vec2 uv){
        float d=.023/(1.-texture2D(range,uv).r*(1.-.023/farPlane));
        return d*vec3((uv-.5)*extent,-1.);
      }
      float contact(vec3 p,vec3 n){
        if(occlusion==0.||p.z< -18.)return 1.;
        float radius=clamp(-.042*p.z,.021,.289);
        float phase=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
        float blocked=0.;
        for(int i=0;i<12;i++){
          if(float(i)>=occlusion)break;
          float a=phase+float(i)*2.39996;
          float dist=(float(i)+.55)/occlusion;
          vec2 stepUV=vec2(cos(a),sin(a))*(dist*radius)/(-p.z*extent);
          vec3 q=eyePoint(st+stepUV)-p;
          float d=max(length(q),.00001);
          blocked+=max(dot(n,q)/d-.105,0.)*(1.-smoothstep(.1,1.,d/radius));
        }
        return max(.56,1.-blocked*2.3/occlusion);
      }
      // A soft shoulder compresses highlights while retaining hue.
      vec3 resolve(vec3 c){
        float peak=max(c.r,max(c.g,c.b));
        if(peak<.79)return c;
        return c*((.79+.21*(1.-exp((.79-peak)*4.76)))/peak);
      }
      void main(){
        float z=texture2D(range,st).r;
        float depth=.023/(1.-z*(1.-.023/farPlane));
        float blur=focus>0.&&vision<.5?smoothstep(focus*1.57,focus*5.,depth):0.;
        vec3 base=texture2D(image,st).rgb;
        vec3 p=eyePoint(st);
        vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
        float ao=contact(p,normal);
        vec3 sum=vec3(0.),light=vec3(0.);
        for(int i=0;i<8;i++){
          float a=float(i)*2.4;
          vec2 d=vec2(cos(a),sin(a))*pixel;
          sum+=texture2D(image,st+d*(.72+blur*(1.+float(i)*.69))).rgb;
          light+=max(vec3(0.),min(vec3(2.),texture2D(image,st+d*(2.+float(i)*1.41)).rgb)-.72);
        }
        float edge=smoothstep(.072,.28,length(fwidth(base)));
        vec3 color=mix(base,sum/8.,mix(.11+.29*edge,1.,blur))*ao+light*.095;
        vec3 ray=worldFromEye*normalize(p);
        float moon=max(0.,dot(ray,normalize(vec3(.56,.46,-.73))));
        float haze=air*(1.-exp(-depth*.047))*(.21+.79*pow(moon,11.));
        if(air>.5){
          vec4 mist=texture2D(aerial,st);
          color=color*mist.a+mist.rgb;
          color+=vec3(.077,.132,.164)*haze*(1.-smoothstep(.1,.75,ray.y));
        }
        color=resolve(max(vec3(0.),(color-.19)*1.053+.19));
        color+=vec3(.003,.012,.021)*(1.-color.r);
        if(vision>.5){
          float heat=smoothstep(.025,.59,color.r-color.b);
          float lum=dot(color,vec3(.23,.64,.13));
          color=mix(vec3(.035,.18,.24)+lum*vec3(.21,.73,.69),vec3(1.,.43,.04),heat);
          color+=vec3(.58,.92,1.)*min(.62,45.*length(vec2(dFdx(z),dFdy(z))));
          color+=vec3(.16,.39,.36)*exp(-abs(depth-focus)*1.3);
        }
        gl_FragColor=vec4(color*(1.-.46*dot(st-.5,st-.5)),1.);
      }`
  }));
  pass.frustumCulled = false;
  return {
    sun, lighting,
    shadow(route, grid, x, y = 0, z = 0, sky = null) {
      const size = [0, 0, 512, 768, 1024, 1536][quality.tier];
      sun.texel.value = size ? 1 / size : 0;
      if (!size) {
        return;
      }
      shadow.setSize(size, size);
      if (sky != null) {
        const ray = shadowRay(sky);
        light.position.set(ray.x, 1, ray.z).setLength(8);
        light.position.x += x;
        light.position.y += y + 1;
        light.position.z += z;
      } else {
        light.position.set(x + 3.9, y + 6.3, z - 4.1);
      }
      light.lookAt(x, y + 1, z);
      light.updateMatrixWorld();
      sun.sunMatrix.value.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse);
      const visible = route.visible;
      const lines = grid.visible;
      route.visible = grid.visible = false;
      scene.overrideMaterial = depth;
      renderer.setRenderTarget(shadow);
      renderer.render(scene, light);
      renderer.setRenderTarget(null);
      scene.overrideMaterial = null;
      route.visible = visible;
      grid.visible = lines;
      sun.shadowDepth.value = shadow.depthTexture;
    },
    draw(camera, focus, vision, air = true) {
      if (quality.tier < 3 && !vision) {
        renderer.render(scene, camera);
        return;
      }
      const {width, height} = renderer.domElement;
      frame.setSize(width, height);
      uniforms.pixel.value.set(1 / width, 1 / height);
      uniforms.farPlane.value = camera.far;
      const vertical = 2 * Math.tan(camera.fov * Math.PI / 360);
      uniforms.extent.value.set(vertical * camera.aspect, vertical);
      uniforms.worldFromEye.value.setFromMatrix4(camera.matrixWorld);
      uniforms.occlusion.value = quality.tier < 3 ? 0 : quality.tier === 3 ? 8 : 12;
      const scatter = air && quality.tier >= 3 && camera.position.y >= 0;
      uniforms.air.value = scatter ? 1 : 0;
      uniforms.focus.value = focus;
      uniforms.vision.value = vision ? 1 : 0;
      renderer.setRenderTarget(frame);
      renderer.render(scene, camera);
      if (scatter) {
        mist.render(camera, uniforms.extent.value);
      }
      renderer.setRenderTarget(null);
      renderer.render(pass, screen);
    },
    dispose() {
      lighting.dispose();
      mist.dispose();
      shadow.dispose();
      frame.dispose();
      depth.dispose();
      pass.geometry.dispose();
      pass.material.dispose();
    }
  };
}
