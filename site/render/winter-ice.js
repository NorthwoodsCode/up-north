// Ported from OLD site/lib/winter-ice.js: kept lakeIce (whole file, with its rink define; nothing calls it before the lakeside props
// at M4); reformatted to D-30/D-71.
import * as T from '../vendor/three.module.min.js';

// Lake ice for props cut from the lake (OLD's trail blocks and gates used it). Sample the cut face
// and a second layer underneath it, offset towards the viewer.
export function lakeIce(maps, rink = false) {
  return new T.ShaderMaterial({
    defines: rink ? {RINK: 1} : {},
    uniforms: {lake: {value: maps.lake}, veins: {value: maps.inclusions}, power: {value: 0}},
    vertexShader: `
      varying vec3 p,n;
      varying vec2 st;
      varying float variation;
      void main(){
        vec4 point=vec4(position,1.);
        n=normal;variation=1.;
        #ifdef USE_INSTANCING
          point=instanceMatrix*point;
          n=mat3(instanceMatrix)*normal;
          variation=instanceColor.r;
        #endif
        st=uv;
        p=(modelMatrix*point).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform float power;
      uniform sampler2D lake,veins;
      varying vec3 p,n;
      varying float variation;
      varying vec2 st;
      void main(){
        vec3 eye=normalize(cameraPosition-p);
        vec3 normal=normalize(n);
        #ifdef RINK
          vec2 q=p.xz*.13;
          float cloud=texture2D(lake,q).r;
          vec3 cracks=texture2D(veins,q*.53).rgb;
          vec3 d=reflect(-eye,normal);
          vec2 spot=(p+(3.1*p.y+14.)*d/max(.08,d.y)).xz;
          float gleam=exp(-.81*pow(abs(abs(spot.x)-8.+cloud*5.),1.4));
          vec3 color=vec3(.24,.409,.637)+cloud+cracks.r*.21+cracks.g*.155;
          color+=vec3(.21,.213,.21)*gleam*power;
          color+=vec3(.136,.161,.218)*power;
        #else
          vec2 q=(p.xy+vec2(p.z,-p.z)*.57)*.329;
          vec3 cracks=texture2D(veins,q*.73).rgb;
          float cloud=texture2D(lake,q+.113*eye.xy).r;
          vec3 depth=texture2D(veins,q*.42+.155*eye.xy+cloud*.083).rgb;
          vec2 dist=min(st,1.-st);
          float edge=1.-smoothstep(.009,.088,min(dist.x,dist.y)+.02*cloud);
          float facing=max(0.,dot(normal,eye));
          float rim=pow(1.-facing,3.);
          float base=clamp(1.-p.y*.086,.12,1.);
          float tower=smoothstep(3.5,6.,abs(p.x))*(1.-smoothstep(7.,11.,abs(p.x)));
          vec3 light=mix(vec3(.013,.53,.64),vec3(.423,.135,.79),tower);
          float lit=power*smoothstep(0.,.65,power-.28*tower);
          vec3 color=vec3(.122,.269,.456)+vec3(.68,.98,1.)*cloud;
          color+=light*lit*(.22+.69*base+.19*depth.g);
          color*=variation*(.83+.17*normal.z);
          color+=vec3(.65,.94,1.)*(.27*edge+.23*cracks.r+.3*cracks.g+.138*depth.r+.36*rim+.23*max(0.,normal.y));
          color+=vec3(.57,.77,.85)*lit*pow(base,4.)*.55;
        #endif
        gl_FragColor=vec4(mix(color,vec3(.37,.48,.66),smoothstep(16.,73.,distance(cameraPosition,p))*.81),1.);
      }`
  });
}
