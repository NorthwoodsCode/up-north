// Ported from OLD site/lib/weapons.js: kept glow (the camera-facing additive sprite, placed and tinted by the returned setter) and
// its mesh helper, which here also takes a position; dropped the rest of weapons (not carried). Shared by wausau.js and
// landmarks.js. Reformatted to D-30/D-71.
import * as T from '../vendor/three.module.min.js';

export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new T.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

export function glow(parent) {
  const ball = mesh(parent, new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: {light: {value: new T.Color()}},
    vertexShader: `
      varying vec2 st;
      void main(){
        st=position.xy;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        center.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `
      uniform vec3 light;
      varying vec2 st;
      void main(){
        float d=length(st);
        float energy=pow(max(0.,1.-d),3.);
        gl_FragColor=vec4(light,energy);
      }`
  }));
  return (x, y, z, size, color, power, stretch = 1) => {
    ball.visible = power > 0;
    ball.position.set(x, y, z);
    ball.scale.set(size * stretch, size, 1);
    ball.material.uniforms.light.value.setHex(color).multiplyScalar(power);
  };
}
