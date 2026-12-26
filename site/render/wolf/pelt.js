// Ported from OLD site/lib/pelt.js: winterWolf(), the fur skin, whiskers, paws and eyes built over the rig; nothing cut.
import * as T from '../../vendor/three.module.min.js';
import {moonlight} from '../moonlight.js';
import {seedStream} from '../../sim/seed.js';
import {faceUV, orbit, wolfHead} from './head.js';
import {restingJaw, scanPlane} from './motion.js';
import {anatomy} from './anatomy.js';
import {shade} from '../optics.js';

const V = (...a) => new T.Vector3(...a);
const {sin, cos, abs, PI} = Math;
const smooth = T.MathUtils.smoothstep;
const tau = 2 * PI;

// The winter coat shares every load-bearing joint with the inspection rig.
// Its short undercoat follows the flow of the surface. Long guard hairs
// grow out of that surface and comb back towards the tail or down the leg.
function material(rig, sun, white, face) {
  return new T.ShaderMaterial({
    uniforms: {...sun, scan: rig.finish.scan, grain: rig.finish.grain, snow: rig.finish.snow, awake: rig.power,
      moisture: {value: 0}, face: {value: face}, white: {value: white ? 1 : 0}, clock: {value: 0}, breeze: {value: 0},
      expression: {value: new T.Vector2()}},
    side: T.DoubleSide,
    vertexShader: `
      #include <skinning_pars_vertex>
      attribute vec3 coat;
      varying vec3 N,P,C,local;
      varying vec2 st;
      uniform float clock,breeze,moisture;
      void main(){
        vec3 transformed=position,objectNormal=normal;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec3 p=transformed;local=position;
        float gust=.69*sin(clock*2.+p.x*2.)+sin(clock*6.+p.y*5.+p.z*4.)+sin(clock*9.+p.x*8.);
        float wetTip=moisture*coat.z;
        p.y-=.023*wetTip;
        p.z+=.008*gust*breeze*coat.z*(1.-.63*wetTip);
        p.x-=.006*breeze*coat.z*(1.+.37*gust);
        P=(modelMatrix*vec4(p,1.)).xyz;
        N=normalize((vec4(normalMatrix*objectNormal,0.)*viewMatrix).xyz);
        C=coat;st=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader: `
      ${shade}
      ${moonlight}
      varying vec3 N,P,C,local;
      varying vec2 st;
      uniform sampler2D grain,face;
      uniform float snow,awake,white,clock,moisture;
      uniform vec2 expression;
      uniform vec3 scan;
      vec3 groom(vec2 q){
        float tuft=texture2D(grain,q*vec2(.038,.16)).g;
        q.y+=.013*tuft+.016*sin(q.x*4.+q.y*12.);
        return vec3(tuft,texture2D(grain,q*vec2(.13,1.31)).r,
          texture2D(grain,q*vec2(.32,3.1)).b);
      }
      void main(){
        float boundary=scan.z-dot(P.xz,scan.xy);
        if(boundary<0.)discard;
        vec3 n=normalize(N),v=normalize(cameraPosition-P);
        float key=dot(n,normalize(vec3(-.24,.81,-.53)));
        if(exploring)key=mix(key,dot(n,sunRay),climate.x*(1.-.72*climate.z));
        float sky=smoothstep(-.84,.72,n.y);
        float rim=pow(1.-min(1.,abs(dot(n,v))),3.8);
        float sun=sunlight(P+n*.007)*(.62+.38*clearing(P));
        float spec=pow(max(0.,dot(n,normalize(v+vec3(-.48,.75,-.12)))),22.);
        float t=C.x;
        float kind=C.y;
        vec3 col;
        // Shade the eye directly on the continuous sculpted socket.
        vec2 lid=(local.xy-vec2(${orbit.x},${orbit.y}))/vec2(${orbit.rx},${orbit.ry});
        bool eye=kind>2.5&&kind<3.5&&abs(lid.x)<1.3&&abs(lid.y+.46*lid.x)<1.26;
        if(kind<.5||(kind>1.5&&kind<5.5)||(kind>6.5&&kind<8.5)){
          // The streaks are elongated along the groom. Stable surface
          // coordinates keep the markings attached through a stride.
          bool body=kind>7.5;
          vec2 q=kind>1.5&&!body?st*.002:st;
          if(kind>3.5&&kind<4.5)q=vec2(local.x,local.z-.41*local.y);
          if(kind>4.5&&kind<5.5)q=vec2(local.y,.22*local.y+local.x+.6*local.z);
          if(body)q=vec2(local.x,local.y-.28*local.x-.54*abs(local.z));
          vec3 fleece=groom(q);
          if(body){
            // Blend two samples, keeping both charts undistorted through
            // the shoulders, and let the short hairs turn down the leg.
            vec2 shank=vec2(local.y,-local.x+.38*abs(local.z));
            fleece=mix(fleece,groom(shank),smoothstep(.05,.63,-local.y));
          }
          float clump=fleece.x,streak=fleece.y,detail=fleece.z;
          float dust=texture2D(grain,q*.89).r;
          float level=clamp(t+.19*(streak-.5)+.10*(detail-.5)+.18*(clump-.5),0.,1.);
          level=mix(level,.56+.44*level,white);
          vec3 fur=mix(vec3(.034,.046,.061),vec3(.49,.442,.377),smoothstep(.02,.66,level));
          fur=mix(fur,vec3(.96,.934,.87),smoothstep(.52,.97,level));
          if(body){
            // The fine fleece is sampled from the ruff, folded within the
            // patch to avoid tiling seams. Broader bands follow the spine.
            vec2 tuftUV=vec2(local.x-.51*local.z,local.y+.63*local.z+.14*local.x);
            vec2 patchUV=abs(fract(tuftUV*vec2(1.18,1.33)+.014*clump)-.5);
            float fibers=texture2D(face,vec2(.795,.126)+patchUV*vec2(.37,.45)).g;
            fur*=.76+.57*fibers;
            fur*=1.-.21*smoothstep(.95,1.4,-local.y);
            fur+=vec3(.067,.065,.063)*smoothstep(.31,.73,-local.y);
          }else if(kind>1.5){
            // Project the two sides independently. Let the groom fill the
            // crown and the join at the ruff, away from the reference edges.
            vec2 uv=st;
            float weight=1.,socket=0.;
            if(kind<3.5){
              weight=1.-smoothstep(928.,1140.,uv.x);
              uv.x+=105.*smoothstep(.433,.8,local.x);
              // Keep the pigmented tear line. The opening inside it belongs
              // to the moving lid, including when it is entirely closed.
              vec2 orbit=uv-vec2(530.,569.);
              float edge=length(vec2(orbit.x/32.,(orbit.y+.38*orbit.x)/29.));
              socket=1.-smoothstep(.76,1.21,edge);
            }
            if(kind>6.5)weight=.54*smoothstep(-.21,.36,local.x);
            if(kind>3.5&&kind<4.5)weight=.38+.29*smoothstep(.02,.125,abs(local.z));
            vec3 strands=texture2D(face,vec2(uv.x/1254.,1.-uv.y/1254.)).rgb;
            if(kind>4.5&&kind<5.5){
              // Follow the inner rim onto the narrow side of the ear.
              vec2 side=vec2(815.-852.*(local.x+.17*local.y),395.-667.*local.y);
              vec3 fringe=texture2D(face,vec2(side.x/1254.,1.-side.y/1254.)).rgb;
              strands=mix(fringe,strands,smoothstep(777.,839.,uv.x+188.*local.x));
            }
            if(kind<3.5){
              vec3 lidFur=texture2D(face,vec2((uv.x+13.)/1254.,1.-(uv.y-61.)/1254.)).rgb;
              strands=mix(strands,lidFur,socket);
              // Wrap short hairs across the bridge following its slope.
              // Sample the brow, bridge and two whisker pads separately
              // to leave the leather and upper lip to their own surfaces.
              float x=local.x,y=local.y,z=abs(local.z);
              float bridge=smoothstep(.305,.47,x);
              float top=smoothstep(-.018,.116,y+.43*max(0.,x-.34));
              float wrap=1.-smoothstep(.042,.158+.066*(1.-bridge),z);
              vec2 browUV=vec2(875.-870.*x+z*214.,323.+140.*x+z*738.);
              vec2 bridgeUV=vec2(430.-640.*(x-.36)+z*248.,665.+433.*(x-.36)+z*814.);
              vec3 brow=texture2D(face,vec2(browUV.x/1254.,1.-browUV.y/1254.)).rgb;
              vec3 snout=texture2D(face,vec2(bridgeUV.x/1254.,1.-bridgeUV.y/1254.)).rgb;
              vec3 back=mix(brow,snout,bridge);
              back*=.81+.06*bridge+.16*smoothstep(.019,.152,z);
              strands=mix(strands,back,top*wrap);
              vec2 padUV=vec2(175.+z*937.,832.-910.*(y+.17)+z*38.);
              vec3 pad=texture2D(face,vec2(padUV.x/1254.,1.-padUV.y/1254.)).rgb;
              strands=mix(strands,pad,smoothstep(.761,.831,x)*(1.-smoothstep(-.211,-.137,y)));
              float saddle=smoothstep(.327,.53,x)*smoothstep(-.128,-.02,y+.419*max(0.,x-.459));
              strands*=mix(vec3(1.),vec3(.806,.758,.69),saddle*(1.-smoothstep(.035,.161,z)));
              strands*=1.+.109*smoothstep(.19,.37,z)*(1.-smoothstep(-.17,.029,y));
              // Short darker hairs follow the edge of the nose leather.
              float edge=length(vec3((x-.797)/.113,(y+.151)/.102,z/.15));
              float contact=smoothstep(.646,.774,x)*(1.-smoothstep(.79,1.22,edge+.15*(detail-.5)));
              strands*=1.-.59*contact;
              strands*=1.-.66*exp(-z*157.)*smoothstep(.765,.823,x);
            }
            strands=pow(strands,vec3(1.29))*vec3(1.19,1.23,1.28);
            strands=mix(strands,.48+.52*strands,white);
            fur=mix(fur,strands*(.91+.18*detail),weight);
            if(kind>3.5&&kind<4.5){
              vec2 chin=vec2(local.x,local.z-.31*local.y);
              fur*=.86+.28*texture2D(grain,chin*vec2(.31,1.56)).g;
            }
          }
          if(kind>4.5&&kind<5.5){
            float d=length(vec2((abs(local.z)-.039)/.119,(local.y-.22)/.18));
            float ear=smoothstep(-.052,.051,local.x+.16*local.y);
            vec3 velvet=mix(vec3(.165,.105,.095),vec3(.52,.417,.33),smoothstep(.27,1.,d));
            fur=mix(fur,velvet*(.52+.9*detail),ear*(.29+.14*detail)*(1.-smoothstep(.77,1.08,d)));
          }
          float damp=moisture*(body?.31+.69*smoothstep(.21,1.35,-local.y):.19);
          fur*=(.98+.22*C.z)*(1.-damp*(.35+.14*clump));
          col=fur*(vec3(.49,.586,.706)*(.71+.37*sky)+vec3(.54,.62,.73)*max(0.,key)*sun);
          // Wrap moonlight through the tips and put a narrow longitudinal
          // sheen on fibers grazing the view, with cooler light off the ice.
          vec3 flow=mix(vec3(.16,-.33,.87),vec3(.04,-1.,.19),body?smoothstep(.04,.87,-local.y):0.);
          vec3 axis=normalize(flow-n*dot(n,flow)+.046*n);
          vec3 lightRay=winterKey();
          float glint=dot(axis,normalize(v+lightRay));
          float silk=pow(max(0.,1.-glint*glint),12.);
          float back=pow(max(0.,-dot(v,lightRay)),3.);
          float tips=min(1.,C.z*1.54);
          col+=vec3(.57,.78,1.)*((.087+.34*sky+.18*back)*rim+.092*silk*(.18+tips)+.091*tips)
            *(.47+.82*detail)*sun;
          float glitter=pow(max(0.,dot(reflect(-v,n),lightRay)),17.);
          col+=damp*vec3(.24,.32,.42)*(silk*(rim+.34*detail)+glitter*.56);
          col+=vec3(.39,.41,.44)*back*tips*smoothstep(-.25,.37,-key)*(.16+.32*detail)*sun;
          col+=vec3(.067,.088,.12)*(1.-sky)*(.39+streak)*smoothstep(.14,.64,level);
          float cap=smoothstep(.27,.93,n.y)*smoothstep(.42,.9,dust+.16*clump);
          col+=vec3(.72,.85,.99)*snow*(body||kind<.5?.52:.18)*cap*(.54+.51*tips)*(1.-damp);
          col+=vec3(.005,.049,.042)*northernLight(P)*sky;
          if(kind>2.5&&kind<4.5){
            // Contact shade tapers into the cheek. Evaluate the chin in
            // its closed position so the lower rim travels with the jaw.
            float x=local.x,y=local.y;
            if(kind>3.5){y+=${restingJaw}*x-.157;x+=.01;}
            float jowl=(x-.322)/.136;
            float seam=-.247-.092*smoothstep(.298,.624,x)+.055*smoothstep(.627,.83,x)-.042*exp(-jowl*jowl);
            float lip=seam-y+(detail-.5)*.012;
            float end=smoothstep(.287,.371,x)*(1.-smoothstep(.784,.849,x));
            float occlusion=kind<3.5?smoothstep(-.013,.009,lip):1.-smoothstep(.0,.026,lip);
            col*=1.-end*occlusion*.786;
          }
          if(eye){
            vec3 surround=col;
            // The lids close from above. The lighter lower crescent catches
            // the sky, while the brow occludes most of the upper iris.
            float cycle=mod(clock+2.4+.241*sin(clock*.81),4.73);
            float blink=smoothstep(.06,.14,cycle)*(1.-smoothstep(.14,.29,cycle));
            blink+=smoothstep(.39,.46,cycle)*(1.-smoothstep(.46,.59,cycle))*smoothstep(.61,.87,sin(clock*.77));
            float brow=local.z<0.?expression.x:expression.y;
            float lift=smoothstep(.05,.44,awake)*(1.-blink)*(1.-.14*climate.w)*(1.+brow);
            float x=lid.x,y=lid.y,span=max(0.,1.-x*x);
            float slope=-.456*x-.057-.087*x*x;
            float bottom=slope-.58*span;
            float top=bottom+lift*span*(1.077+.105*sin(3.14*x));
            // A deep limbal ring, irregular amber stroma and the shadow
            // cast by the upper lid break up the outline of the iris.
            vec2 p=vec2(x*1.46-.048-.049*sin(clock*2.1),y*1.08-.057-.024*cos(clock*1.3));
            p.x+=brow*.65;
            float r=length(p),a=atan(p.y,p.x);
            float grain1=texture2D(grain,vec2(a*.194,r*.026)).r;
            float rays=texture2D(grain,vec2(a*.059+.006*r,r*.014)).b;
            float dilation=.62+.067*(1.-climate.x)-.061*climate.x-.265*smoothstep(.15,.81,awake)+.041*smoothstep(.85,1.1,awake);
            float amberBand=smoothstep(dilation-.015,dilation+.058,r)*(1.-smoothstep(.66,.88,r));
            vec3 amber=mix(vec3(.18,.108,.061),vec3(.739,.541,.277),.27+.29*grain1+.29*rays);
            amber*=.76+.31*texture2D(grain,p*.099).r+.16*sin(a*18.+grain1*3.);
            float light=smoothstep(.022,.79,top-y);
            col=vec3(.014,.013,.015)+amber*amberBand*(.28+.72*light);
            float glass=1.-smoothstep(.62,1.04,r);
            vec2 skyUV=p+vec2(.14*dot(v,vec3(1.,.2,.32)),.15*v.y);
            float treeline=.111+.062*sin(13.*p.x)+.19*texture2D(grain,vec2(p.x*.095,.078)).r;
            col+=vec3(.11,.174,.25)*smoothstep(treeline-.04,treeline+.04,skyUV.y)*glass;
            col+=vec3(.27,.43,.6)*smoothstep(.17,.72,skyUV.y)*glass*.39;
            col+=vec3(.86,1.14,1.4)*exp(-distance(skyUV,vec2(.07,.174))*15.);
            col+=vec3(.38,.51,.59)*exp(-length((skyUV-vec2(.225,.211))*vec2(13.,31.)));
            // Moist inner rim and a fine lower tear line.
            col+=vec3(.22,.32,.4)*exp(-abs(y-bottom-.024)*62.)*span*lift;
            float line=min(top-y,y-bottom);
            float lashes=texture2D(grain,vec2(.53*x-.08*y,.041*y)).r;
            vec3 edge=vec3(.043,.035,.032)*(.68+.6*grain1);
            edge+=vec3(.22,.31,.36)*exp(-abs(y-bottom+.031)*66.)*span*lift;
            edge+=vec3(.15,.129,.104)*exp(-abs(y-top-.117)*24.)*span*(.33+grain1);
            edge*=1.-.64*lashes*smoothstep(top,top+.109,y);
            float upper=smoothstep(bottom,top+.008,y);
            float width=mix(.146,.055,upper)*(.57+lift*.49)+.072*lashes;
            float skin=smoothstep(width,width+.158,-line);
            edge=mix(edge,surround*(.84+.16*lift),skin);
            float feather=(1.-smoothstep(.97,1.29,abs(x)))*(1.-smoothstep(.94,1.25,abs(y+.46*x)));
            col=mix(surround,mix(edge,col,smoothstep(.0,.039,line)),feather);
          }
        }else if(kind>8.5){
          col=vec3(.19,.079,.086)*(.43+.3*sky)+vec3(.09,.065,.07)*spec;
        }else if(kind<1.5){
          float grainy=texture2D(grain,st*vec2(6.,1.9)).r;
          col=vec3(.73,.81,.91)*(t*(.51+.62*sky)+smoothstep(.008,.05,t)*(.13*spec+.08*rim+.032*sky)*(.13+grainy));
        }else{
          // Sample the pebbled skin above the nostril in the coat reference.
          // Wrap the grain around the wings, keeping the recesses matte.
          vec2 q=vec2(local.z+.38*local.x,local.y-.86*local.x);
          vec3 pores=texture2D(grain,q*.92).rgb;
          vec2 patchUV=abs(fract(q*vec2(9.,19.)+.056*pores.rg)-.5);
          float ridges=texture2D(face,(vec2(49.,414.)+patchUV*vec2(108.,44.))/1254.).g;
          vec3 wetN=normalize(n+.31*(pores-.5));
          float shine=pow(max(0.,dot(wetN,normalize(v+vec3(.1,.84,-.38)))),34.);
          float glaze=smoothstep(.14,.96,reflect(-v,wetN).y);
          float relief=clamp(.18+3.3*ridges+.42*(pores.b-.5),.38,1.84);
          float groove=exp(-abs(local.z)*193.)*(1.-smoothstep(-.213,-.116,local.y));
          vec3 leather=vec3(.069,.071,.076)*(.44+.62*sky+.28*key)*relief;
          leather+=vec3(.67,.81,1.)*(.32*shine*sun+.082*glaze+.039*rim)*relief;
          col=mix(vec3(.008,.007,.009),leather*(1.-.77*groove),smoothstep(.014,.111,t));
        }
        col+=vec3(.32,.91,1.)*exp(-boundary*68.);
        if(exploring)col=mix(col,winterColor(col,distance(P,cameraPosition)),.39);
        gl_FragColor=vec4(col,1.);
      }`
  });
}

// Catmull-Rom profiles use [axis, height, vertical radius, width, offset].
// For a leg the first two coordinates trade places.
function sample(rows, t) {
  const f = t * (rows.length - 1);
  const i = Math.floor(f);
  const u = f - i;
  const row = k => rows[Math.max(0, Math.min(rows.length - 1, k))];
  return row(i).map((b, j) => {
    const a = row(i - 1)[j];
    const c = row(i + 1)[j];
    const d = row(i + 2)[j];
    return b + .5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
  });
}

export function winterWolf(rig, sun, light = false, white = false, companion = false, face = null) {
  // The coat and the inspection model share pivots on either side of the scan.
  rig.finish.clipScan.value = true;
  const shell = [];
  const skin = [];
  const paint = material(rig, sun, white, face);
  const random = seedStream(62291);
  rig.root.traverse(o => {
    if (o.isMesh && o.geometry.attributes.lamp) {
      shell.push(o);
    }
  });
  const batches = new Map();
  let hairs = 0;
  function batch(joint) {
    if (!batches.has(joint)) {
      batches.set(joint, {pos: [], norm: [], uv: [], coat: [], indices: [], chase: []});
    }
    return batches.get(joint);
  }
  function put(b, p, n, u, v, tone, kind = 0, tip = 0) {
    if (!kind && b.mask) {
      kind = b.mask;
      if (kind === 3) {
        [u, v] = faceUV(p);
      }
      if (kind === 4) {
        u = 865 - 770 * p.x + 175 * abs(p.z);
        v = 757 - 570 * p.y + 75 * abs(p.z);
      }
      if (kind === 5) {
        u = 823 + b.side * p.z * 756 - 188 * p.x;
        v = 423 - 796 * p.y + 79 * p.z * b.side;
      }
      if (kind === 7) {
        u = 1004 - 285 * p.x + 198 * p.y;
        v = 863 - 421 * p.y - 113 * p.x + 93 * abs(p.z);
      }
    }
    b.pos.push(p.x, p.y, p.z);
    b.norm.push(n.x, n.y, n.z);
    b.uv.push(u, v);
    b.coat.push(tone, kind, tip);
    return b.pos.length / 3 - 1;
  }
  function shape(joint, rows, shade,
    {axis = false, fur = 0, kind = 0, density = 1, tilt = 0, fine = false, sculpt = null, detail = false} = {}) {
    const b = batch(joint);
    const rings = (rows.length - 1) * (fine || companion ? 1 : detail ? (light ? 3 : 5) : light ? 2 : 3);
    // A ring through both eye centers keeps their color on the coarse
    // Canvas surface. The rest of the pack uses the usual 12-sided rings.
    const coarse = b.mask === 3 && !kind ? 40 : kind === 6 ? 24 : 12;
    const sides = fine ? 10 : companion ? coarse : kind === 6 ? (light ? 48 : 88) :
    detail ? (light ? 28 : 56) : light ? 16 : kind ? 20 : 28;
    const samples = Array.from({length: rings + 1}, (_, i) => sample(rows, i / rings));
    function point(k, a) {
      const [x, y, h, w, z = 0] = samples[k];
      const p = V(x, y + Math.max(.001, h) * cos(a), z + Math.max(.001, w) * sin(a));
      if (axis) {
        p.set(p.y, p.x, p.z);
      }
      return sculpt ? sculpt(p, a) : p;
    }
    const start = b.pos.length / 3;
    for (let i = 0; i <= rings; i++) {
      for (let j = 0; j <= sides; j++) {
        const a = tau * j / sides;
        const p = point(i, a);
        const along = point(Math.min(rings, i + 1), a).sub(point(Math.max(0, i - 1), a));
        const across = point(i, a + .01).sub(point(i, a - .01));
        const n = across.cross(along).normalize().multiplyScalar(axis ? -1 : 1);
        const tone = typeof shade === 'function' ? shade(p, n, i / rings, a) : shade;
        const k = put(b, p, n, i / rings * abs(rows.at(-1)[0] - rows[0][0]), j / sides * 2, tone, kind);
        if (i && j) {
          const lo = k - sides - 2;
          const hi = k - sides - 1;
          if (axis) {
            b.indices.push(lo, k - 1, hi, hi, k - 1, k);
          } else {
            b.indices.push(lo, hi, k - 1, hi, k, k - 1);
          }
        }
      }
    }
    // The chase camera sees each paw at only a few pixels. Reuse the
    // same vertices with a sparse grid, keeping whole rings at both ends.
    if (!fine || b.paw) {
      const step = fine ? 2 : companion ? 1 : detail ? (light ? 3 : 5) : light ? 2 : 3;
      const around = 2;
      for (let i = 0; i < rings; i += step) {
        for (let j = 0; j < sides; j += around) {
          const lo = start + i * (sides + 1) + j;
          const hi = lo + around;
          const next = lo + Math.min(step, rings - i) * (sides + 1);
          if (axis) {
            b.chase.push(lo, next, hi, hi, next, next + around);
          } else {
            b.chase.push(lo, hi, next, hi, next + around, next);
          }
        }
      }
    }
    if (!fur) {
      return;
    }
    const at = (key, i) => V().fromArray(b[key], 3 * i);
    // Distribute roots by area so the density doesn't bunch at the poles.
    const count = (companion ? 110 : light ? 460 : 2720) * density;
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < sides; j++) {
        const k = start + i * (sides + 1) + j;
        const a = at('pos', k);
        const dx = at('pos', k + sides + 1).sub(a);
        const dy = at('pos', k + 1).sub(a);
        const n = at('norm', k);
        const dn = at('norm', k + sides + 1).sub(n);
        const dm = at('norm', k + 1).sub(n);
        const units = Math.floor(dx.clone().cross(dy).length() * count + random());
        for (let h = 0; h < units; h++) {
          const u = random();
          const v = random();
          const tone = b.coat[k * 3] * (1 - u) + b.coat[(k + sides + 1) * 3] * u;
          const root = a.clone().addScaledVector(dx, u).addScaledVector(dy, v);
          const normal = n.clone().addScaledVector(dn, u).addScaledVector(dm, v).normalize();
          const under = random() < .43;
          const tuft = sin(root.y * 39 + root.z * 23 + 3 * sin(root.x * 12));
          const length = (under ? .53 : 1) * (1 + .18 * tuft) * (typeof fur === 'function' ? fur(root, normal) : fur)
            * (.42 + .75 * random());
          if (length <= 0) {
            continue;
          }
          const vector = (axis ? V(-.23, -1, 0) : V(-1, tilt - .13, 0));
          vector.addScaledVector(normal, -vector.dot(normal) + (under ? .59 : .26) + .21 * random());
          vector.z += .18 * (random() - .5) + .16 * sin(root.y * 24 + root.z * 19);
          vector.y += .13 * tuft + .15 * (random() - .5) + .118 * cos(root.z * 24 + root.x * 11);
          vector.normalize();
          const breadth = vector.clone().cross(normal).normalize();
          const end = root.clone().addScaledVector(vector, length);
          const w = (light ? .0045 : .00215) * (.46 + random()) * Math.min(1, length * 25);
          const mid = root.clone().lerp(end, .48).addScaledVector(normal, length * .098);
          const color = tone + .23 * (random() - .46) + .047 * tuft;
          const s = b.uv[k * 2];
          const t = b.uv[k * 2 + 1] + v / sides;
          root.addScaledVector(normal, -.003);
          const id = put(b, root.clone().addScaledVector(breadth, w), normal, s, t, color * .79);
          put(b, root.clone().addScaledVector(breadth, -w), normal, s, t, color * .79);
          if (hairs % (light ? 4 : 6) === 0) {
            b.chase.push(id, id + 1, id + (light ? 2 : 4));
          }
          if (!light) {
            put(b, mid.clone().addScaledVector(breadth, w * .61), normal, s + .044, t, color, 0, .34);
            put(b, mid.clone().addScaledVector(breadth, -w * .61), normal, s + .044, t, color, 0, .34);
            b.indices.push(id, id + 1, id + 2, id + 2, id + 1, id + 3);
          }
          const tip = put(b, end, normal, s + length, t, color + .066, 0, Math.min(1, length * 4));
          b.indices.push(tip - 2, tip - 1, tip);
          hairs++;
        }
      }
    }
  }
  function oval(joint, x, y, z, rx, ry, rz, tone, kind = 1) {
    const rows = Array.from({length: 7}, (_, i) => {
      const angle = PI * i / 6;
      return [x - rx * cos(angle), y, ry * sin(angle), rz * sin(angle), z];
    });
    shape(joint, rows, tone, {kind, fine: true});
  }
  function whisker(joint, points, radius, tone) {
    const b = batch(joint);
    for (let j = 0; j < points.length; j++) {
      const p = points[j];
      const w = radius * (1 - j / points.length);
      const id = put(b, p.clone().add(V(0, w, 0)), V(0, .8, .5), .1 * j, 0, tone, 1);
      put(b, p.clone().add(V(0, -w, 0)), V(0, .8, .5), .1 * j, .05, tone, 1);
      if (j) {
        b.indices.push(id - 2, id - 1, id, id, id - 1, id + 1);
      }
    }
  }
  const {neck} = rig;
  const body = anatomy(rig, paint, light, companion);
  hairs += body.hairs;
  skin.push(body.mesh);
  batch(neck).mask = 7;
  shape(neck, [[-.36, .012, .018, .018], [-.17, .021, .488, .41], [.12, .078, .58, .495],
    [.36, .152, .568, .493], [.54, .241, .505, .44], [.7, .306, .415, .368], [.86, .352, .221, .195], [.924, .408, .03, .04]],
    (p, n) => {
      const throat = smooth(p.x, .08, .67) * (1 - smooth(abs(p.z), .14, .43));
      return .308 + .467 * smooth(-n.y, -.3, .64) + .205 * throat + .043 * sin(p.x * 13 - p.y * 5) + .038 * cos(19 * p.z + p.x * 16);
    },
    {fur: (p, n) => .112 + .079 * (1 - Math.abs(n.y)), tilt: -.51, density: 1.15});
  for (const {foot, front} of rig.limbs) {
    batch(foot).paw = true;
    const width = front ? 1 : .91;
    if (!companion) {
      oval(foot, .035, -.085, 0, .082, .026, .09, .085);
    }
    for (let j = 0; j < 4; j++) {
      const z = (j - 1.5) * .066 * width;
      const x = .204 - abs(z) * .52;
      shape(foot, [[x - .112, -.024, .028, .021, z * .82], [x - .04, -.028, .075, .049, z],
        [x + .028, -.046, .061, .045, z], [x + .072, -.066, .039, .035, z], [x + .086, -.069, .009, .011, z]],
        (p, n) => .63 + .14 * n.y + .04 * cos(p.x * 42), {fur: .021, density: 1.45, tilt: -.72, fine: true});
      if (!companion) {
        oval(foot, x, -.096, z, .048, .014, .031, .078);
      }
      if (!companion) {
        shape(foot, [[x + .058, -.061, .017, .014, z], [x + .086, -.066, .013, .011, z],
          [x + .102, -.076, .007, .006, z], [x + .11, -.092, .001, .001, z]], .134, {kind: 1, fine: true});
      }
    }
  }
  const widths = [.143, .172, .197, .217, .211, .191, .148, .008];
  for (const [i, node] of rig.tail.entries()) {
    const r = widths[i];
    const d = widths[i + 1];
    const length = i === 6 ? .409 : .275;
    const mid = i === 6 ? .118 : (r + d) * .5;
    shape(node, [[-length, 0, d, d * .88], [-length * .54, 0, mid, mid * .88],
      [.031, 0, r, r * .89], [.131, 0, r * .46, r * .46]], (p, n) => {
        const tip = smooth(i - p.x / .214, 5.2, 6.94);
        return .265 + .51 * smooth(-n.y, -.76, .67) - .26 * tip;
      },
      {fur: i === 6 ? .091 : .121, tilt: 0});
  }
  wolfHead(rig, {shape, oval, whisker, batch, random, light, companion});
  for (const [joint, b] of batches) {
    const g = new T.BufferGeometry();
    for (const [key, array, dim] of [['position', b.pos, 3], ['normal', b.norm, 3], ['uv', b.uv, 2], ['coat', b.coat, 3]])
    g.setAttribute(key, new T.Float32BufferAttribute(array, dim));
    g.setIndex(b.indices.concat(b.chase));
    g.userData.full = b.indices.length;
    g.userData.chase = b.chase.length;
    const mesh = new T.Mesh(g, paint);
    mesh.name = 'Winter coat';
    joint.add(mesh);
    skin.push(mesh);
  }
  function show(t, wind, exposed = 0, chase = false, moisture = 0) {
    body.animate();
    scanPlane(rig, exposed);
    for (const o of shell) {
      o.visible = exposed > 0;
      // The depth-only mesh and frost layer cannot discard at the scan edge.
      for (const child of o.children) {
        child.visible = exposed === 1;
      }
    }
    for (const o of skin) {
      const g = o.geometry;
      const ranges = g.userData;
      o.visible = exposed < 1 && (!chase || ranges.chase > 0);
      if (chase) {
        g.setDrawRange(ranges.full, ranges.chase);
      } else {
        g.setDrawRange(0, ranges.full);
      }
    }
    paint.uniforms.clock.value = t;
    paint.uniforms.moisture.value = moisture;
    paint.uniforms.breeze.value = wind;
    // The caption pose raises one brow and narrows the other. The natural
    // eyes are shaded on the skull, so move their lids with the same cue.
    for (const {socket, angle, s} of rig.eyes) {
      paint.uniforms.expression.value.setComponent(s < 0 ? 0 : 1, socket.rotation.z - angle);
    }
  }
  show(0, 0);
  return {show, hairs, skin};
}
