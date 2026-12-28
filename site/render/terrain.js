// Ported from OLD site/lib/valley.js (terrain, streamScene and the contacts helper): kept the ground and lake material with the uniforms
// the first act needs (wolves, paws, mirror, mirrorWeight, resolution, fracture, stress, denArch, the thin-ice zones), the per-tile
// ground, stands, rocks, shelves, contact shadows and the trees(s, tier, stream) updater; dropped camp, fieldLight, rinkOpen, stabilized,
// scan, wake, headlight, lightBar, the rink, the road and city paint and the tire ruts (their modules are not carried, D-51);
// reformatted to D-30/D-71.
// New: the thin ice reads thinIceZones (x, z, radius, dip; a shallow dip stains faintly) instead of OLD's fixed radius.
import * as T from '../vendor/three.module.min.js';
import {wausauSky, landscapeColor, relief} from './wausau.js';
import {forestStands} from './forest.js';
import {conifers} from './conifers.js';
import {instances, rockShape, stoneAndSnow} from './banks.js';
import {shade} from './optics.js';
import {strata} from './ice.js';
import {moonlight} from './moonlight.js';
import {ease} from './wolf/motion.js';
import {cellSize, den, archZ, ground, distance} from '../sim/region.js';
import {trailHalfWidth} from '../content/sled-trails.js';
import {thinIceZones} from '../content/thin-ice.js';

const {PI} = Math;
const V = (...v) => new T.Vector3(...v);
const foot = V();

// The ground and lake material. sun is the shared light uniforms; reflection is the mirror render target; focus is a Vector2 the
// streaming updater keeps at the walker.
export function terrain(maps, low, sun, reflection, focus) {
  return new T.ShaderMaterial({
    defines: low ? {FROSTED: 1} : {},
    uniforms: {...sun, focus: {value: focus}, horizon: {value: maps.horizon}, lake: {value: maps.lake}, rock: {value: maps.granite},
      grains: {value: maps.graniteNormal}, inclusions: {value: maps.inclusions},
      wolves: {value: [new T.Vector4(), new T.Vector4()]}, paws: {value: Array.from({length: 8}, () => V())},
      weak: {value: thinIceZones.map(z => new T.Vector4(z.x, z.z, z.r, z.dip))}, fracture: {value: V(0, 0, 100)},
      stress: {value: 0}, denArch: {value: new T.Vector2(den.x, archZ)},
      mirror: {value: reflection.texture}, resolution: {value: new T.Vector2()}, mirrorWeight: {value: 0}},
    vertexShader: `
      attribute vec3 terrain;
      attribute float groomed;
      varying float trail;
      uniform vec2 focus;
      uniform vec3 paws[8];
      varying vec3 world,n;
      varying vec3 detail;
      void main(){
        world=position;n=normal;detail=terrain;trail=groomed;
        if(terrain.x>0. && distance(position.xz,focus)<10.){
          for(int j=0;j<8;j++){
            vec2 d=position.xz-paws[j].xy;
            float r2=dot(d,d);
            world.y+=paws[j].z*(.027*exp(-r2*6.)-.118*exp(-r2*19.));
          }
        }
        world.y-=4.5*smoothstep(51.,63.,distance(focus,position.xz));
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      ${wausauSky}
      ${landscapeColor}
      ${shade}
      ${moonlight}
      ${strata}
      uniform sampler2D rock,grains;
      uniform vec4 wolves[2];
      uniform vec3 paws[8];
      uniform vec2 denArch;
      uniform vec4 weak[${thinIceZones.length}];
      uniform float stress;
      uniform vec3 fracture;
      varying float trail;
      varying vec3 world,n;
      varying vec3 detail;
      void main(){
        float edge=detail.x;
        float d=distance(world,cameraPosition);
        if(d>=53.){
          gl_FragColor=vec4(foothills(world,n,edge,detail.y,detail.z,d),1.);
          return;
        }
        vec2 q=world.xz;
        vec3 ray=normalize(world-cameraPosition);
        vec3 slab=texture2D(lake,q*.116+vec2(.031,.24)).rgb;
        float powder=texture2D(lake,mat2(.3,.95,-.95,.3)*q*.067).g;
        float dust=texture2D(rock,q*.48).g;
        float pale=texture2D(lake,q*1.32).g;
        float open=clearing(world);
        vec2 bump=texture2D(grains,q*.63).rg-.5;
        vec3 normal=normalize(n+vec3(bump.x,0.,bump.y)*.22);
        vec3 lightRay=winterKey();
        float key=max(0.,dot(normal,lightRay));
        float ripple=sin(q.x*1.9+q.y*.52+dust*4.);
        float light=.36+.17*open+.55*open*key;
        vec3 snow=vec3(.57,.75,.94)*light*(.55+dust*.39+.59*pale+.46*slab.g+ripple*.032);
        snow+=vec3(.023,.083,.092)*northernLight(world);
        float rim=edge+slab.g*.82+dust*.56;
        float drift=sin(dot(q,vec2(.61,1.2))-.82*weather.x+dust*2.);
        snow+=vec3(.098,.11,.128)*climate.w*smoothstep(.46,.97,drift)*powder;
        // Cross-lit wind crust and isolated ice crystals close to the camera.
        float grainLight=pow(max(0.,dot(reflect(ray,normal),lightRay)),16.);
        snow+=vec3(.36,.43,.55)*grainLight*smoothstep(.69,.84,pale+.31*bump.x)*(1.-smoothstep(5.,19.,d));
        vec3 color=snow;
        if(rim<.82){
          vec2 scratches=vec2(slab.g-.175,powder-.17)*.71;
          vec3 reflectedRay=reflect(ray,normalize(vec3(.28*scratches.x,1.,.31*scratches.y)));
          float frost=smoothstep(.18,.48,slab.g+.48*(powder-.165));
          float fresnel=.34+.53*pow(1.-clamp(-ray.y,0.,1.),3.);
          vec3 reflection=mountains(reflectedRay,1.8);
          if(mirrorWeight>0.){
            vec2 uv=gl_FragCoord.xy/resolution;
            uv.x=1.-uv.x;
            uv+=scratches*vec2(.058,.16);
            vec2 spread=vec2(.001,.002+.014*frost);
            vec3 scene=texture2D(mirror,uv).rgb*.56;
            scene+=.22*(texture2D(mirror,uv+spread).rgb+texture2D(mirror,uv-spread).rgb);
            reflection=mix(reflection,scene,mirrorWeight);
          }
          vec3 deep=slab*vec3(.44,.78,1.07)+vec3(.002,.028,.063);
          deep*=.82+(powder-.1)*1.8;
          vec3 ice=mix(deep,reflection*vec3(.82,.98,1.08),fresnel*(1.-.78*frost));
          #ifdef FROSTED
            vec3 veins=texture2D(inclusions,q*.228).rgb;
            ice+=vec3(.43,.75,.91)*dot(veins,vec3(.8,.42,.44))*(1.-frost*.63);
          #else
            ice+=strata(q,-ray,scratches,frost);
          #endif
          ice+=vec3(.42,.62,.76)*frost*.57;
          ice*=.7+.33*open;
          ice+=vec3(.015,.082,.074)*northernLight(world);
          ice+=vec3(.18,.24,.29)*open*pow(max(0.,dot(reflectedRay,lightRay)),83.)*(.56+slab.r+frost*.6);
          // Thin ice stains dark, a shallow dip only faintly.
          float thin=0.;
          for(int i=0;i<${thinIceZones.length};i++){
            float radius=distance(q,weak[i].xy)-weak[i].z;
            thin=max(thin,min(1.,weak[i].w/15.)*(1.-smoothstep(-1.5,1.5,radius+powder)));
          }
          if(thin>0.){
            float seams=texture2D(inclusions,q*.054+scratches*.028).r;
            ice=mix(ice,ice*vec3(.42,.81,.83)+vec3(.02,.105,.102),thin*.81);
            ice+=seams*thin*vec3(.61+.83*stress,.92,1.12);
          }
          if(fracture.z<9.){
            vec2 delta=q-fracture.xy;
            float dist=length(delta);
            float phase=atan(delta.y,delta.x)*5.+powder*2.+dust*.55;
            float crack=1.-smoothstep(.01,.095,abs(sin(phase))*max(.28,dist));
            float radius=min(4.,fracture.z*18.);
            ice+=vec3(.56,.87,1.)*crack*(1.-smoothstep(radius-.9,radius,dist))*(1.-smoothstep(5.,9.,fracture.z));
          }
          // Narrow leads of open water within the frozen river.
          if(q.y< -297. && q.y> -495.){
            float line=abs(q.x-49.-21.*sin(q.y*.036)-2.8*sin(q.y*.33));
            float flow=weather.x*2.6;
            float foam=texture2D(lake,vec2(q.x*.17,(q.y-flow)*.076)).g;
            float lead=1.-smoothstep(3.2,4.65,line+.78*sin(q.y*.65)+foam);
            vec3 current=mix(vec3(.014,.057,.088),reflection,.29+.19*sin(q.x*4.+q.y*6.-flow+5.*foam));
            current+=vec3(.37,.62,.69)*foam*smoothstep(2.5,4.3,line);
            ice=mix(ice,current,lead);
          }
          color=mix(ice,snow,smoothstep(-.48,.82,rim));
        }
        // A packed blue bed with pairs of ski grooves and raised edges.
        if(trail<4. && edge>0.){
          float lip=trail-${trailHalfWidth}+.16*(powder-.3);
          float bed=1.-smoothstep(-.23,.16,lip);
          float grooves=1.-smoothstep(.048,.15,abs(abs(trail-1.46)-.53));
          float bank=1.-smoothstep(.03,.42,abs(lip-.19));
          color*=1.-bed*(.16+.19*grooves+.04*powder);
          color+=vec3(.027,.08,.113)*bed+vec3(.14,.167,.18)*bank;
        }
        // Sample contacts on the actual surface to keep them attached to
        // sloping banks. Paw weight fades as each foot leaves the ground.
        float contact=1.;
        for(int i=0;i<2;i++){
          vec2 delta=q-wolves[i].xy;
          if(dot(delta,delta)>5.)continue;
          vec2 axis=wolves[i].zw;
          vec2 local=vec2(dot(delta,axis),dot(delta,vec2(axis.y,-axis.x)));
          contact*=1.-.62*max(0.,1.65-length(axis)*.65)*exp(-dot(local*local,vec2(1.14,4.4)));
          for(int j=0;j<4;j++){
            vec3 paw=paws[4*i+j];
            vec2 offset=q-paw.xy;
            contact*=1.-paw.z*.68*exp(-dot(offset,offset)*46.);
          }
        }
        vec2 cave=q-denArch;
        contact*=1.-.67*exp(-dot(cave*cave,vec2(.043,.21)));
        color*=contact*mix(sunlight(world+vec3(0.,.035,0.)),1.,.69*climate.z);
        vec2 lamp=cave-vec2(2.3,-2.);
        color+=vec3(.52,.21,.035)*exp(-dot(lamp,lamp)*.42);
        color+=(vec3(.23,.148,.05)*detail.y+vec3(.92,.46,.12)*detail.z)*lamplight();
        color=winterColor(color,d);
        vec3 farColor=foothills(world,n,edge,detail.y,detail.z,d);
        gl_FragColor=vec4(mix(color,farColor,smoothstep(14.,53.,d)),1.);
      }`
  });
}

// Writes the contact uniforms of one wolf: slot 0 is the walker, slot 1 the companion. o is {x, z, heading, lift}; each paw weight
// fades as its foot leaves the snow. uniforms is the terrain material's uniforms.
export function contacts(uniforms, i, o, rig) {
  const scale = (i ? 1.17 : 1) * (1 + .71 * (o.lift ?? 0));
  uniforms.wolves.value[i].set(o.x, o.z, Math.sin(o.heading) * scale, -Math.cos(o.heading) * scale);
  for (const [j, leg] of rig.limbs.entries()) {
    leg.foot.getWorldPosition(foot);
    const height = foot.y - ground(foot.x, foot.z);
    uniforms.paws.value[4 * i + j].set(foot.x, foot.z, 1 - ease(.09, .33, height));
  }
}

// Tile geometries and instance buffers belong to a tile. Materials, rock shapes, branch geometry and textures are shared for the
// scene lifetime. Returns trees(s, tier, stream): s.tiles is the window sim/tiles.js keeps; stream builds the pending tiles.
export function streamScene(group, land, material, maps, low, lighting, focus) {
  const shake = V();
  const plant = conifers(maps, low, lighting, focus, shake);
  const stone = stoneAndSnow(maps, lighting.uniforms);
  const stems = forestStands(lighting.uniforms, low, focus);
  const shapes = [0, 1, 2].map(i => rockShape(low, i));
  const tiles = new Map();
  // Exposed granite breaks into low shelves. Use the boulder material for the same snow line and relief on the broad tops and
  // steep joint faces.
  const ledge = new T.CylinderGeometry(.85, 1, 1.56, 7, 1, false, 0, 2 * PI);
  ledge.translate(0, .21, 0);
  const m = new T.Object3D();
  const normal = V();
  const up = V(0, 1, 0);
  const patch = new T.PlaneGeometry(2, 2).rotateX(-PI / 2);
  const blob = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 st; varying float strength; void main(){st=uv;vec4 p=instanceMatrix*vec4(position,1.);` +
      `strength=1.-smoothstep(18.,44.,distance(cameraPosition,p.xyz));gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `varying vec2 st; varying float strength; void main(){` +
      `gl_FragColor=vec4(.006,.046,.087,.54*strength*(1.-smoothstep(.0,.48,length(st-.5))));}`
  });

  function build(tile) {
    const {x, z, props} = tile;
    const groundMesh = new T.Mesh(relief(x, z, cellSize, low ? 32 : 56), material);
    land.add(groundMesh);
    const stand = new T.Group();
    group.add(stand);
    stems(stand, tile);
    const rock = [[], [], []];
    const shelves = [];
    const clusters = new Map();
    const shadows = [];
    for (const p of props) {
      if (p.tree) {
        const trunk = p.kind === 'pine' ? .46 : p.kind === 'cedar' ? .29 : 0;
        if (!p.kind || p.kind === 'sapling' || trunk) {
          const u = Math.floor(p.x / 16) * 16 + 8;
          const v = Math.floor(p.z / 16) * 16 + 8;
          const key = u + v * 2048;
          if (!clusters.has(key)) clusters.set(key, {x: u, z: v, trees: []});
          clusters.get(key).trees.push({...p, y: p.y + p.h * trunk - .24, h: p.h * (1 - trunk), near: true});
        }
      } else if (p.ledge) {
        for (let j = 0; j < 3; j++) {
          m.position.set(p.x + .12 * j, p.y + p.h * (j * .34 - .04), p.z);
          m.scale.set(p.r * (1.04 - .056 * j), p.h * .34, p.r * .94);
          m.rotation.set(.06, .08 * p.angle + .11 * j, -.085);
          m.updateMatrix();
          shelves.push(m.matrix.clone());
        }
      } else {
        m.position.set(p.x, p.y, p.z);
        m.scale.set(p.r, p.h * 1.17, p.r * .88);
        m.rotation.set(0, p.angle, .11);
        m.updateMatrix();
        rock[p.type % 3].push(m.matrix.clone());
      }
      normal.set(ground(p.x - .6, p.z) - ground(p.x + .6, p.z), 1.2, ground(p.x, p.z - .6) - ground(p.x, p.z + .6)).normalize();
      m.quaternion.setFromUnitVectors(up, normal);
      m.position.set(p.x, p.y + .09, p.z);
      m.scale.setScalar(p.tree ? p.h * .26 : p.r * 1.64);
      m.updateMatrix();
      shadows.push(m.matrix.clone());
    }
    instances(stand, patch, blob, shadows);
    instances(stand, ledge, stone, shelves);
    rock.forEach((list, i) => instances(stand, shapes[i], stone, list));
    for (const c of clusters.values()) c.select = plant(stand, c.trees);
    return {
      draw(s, tier) {
        groundMesh.visible = nearest(tile, s) < 63;
        stand.visible = distance(s, tile) < 89;
        if (stand.visible) {
          for (const c of clusters.values()) c.select(tier > 1 && distance(s, c) < (tier === 2 ? 22 : 33));
        }
      },
      dispose() {
        groundMesh.removeFromParent();
        groundMesh.geometry.dispose();
        stand.removeFromParent();
        stand.traverse(o => {
          if (o.isInstancedMesh) o.dispose();
        });
      }
    };
  }

  let active;
  let pending = [];
  function nearest(tile, s) {
    const dx = Math.max(0, Math.abs(tile.x - s.x) - cellSize / 2);
    const dz = Math.max(0, Math.abs(tile.z - s.z) - cellSize / 2);
    return Math.hypot(dx, dz);
  }

  return (s, tier, stream = false) => {
    if (active !== s.tiles) {
      active = s.tiles;
      for (const [key, tile] of tiles) {
        if (!active.has(key)) {
          tile.dispose();
          tiles.delete(key);
        }
      }
      pending = [...active].filter(([key]) => !tiles.has(key));
    }
    // The detailed surface meets the distant mesh by 63 m. Stream the reserve row one tile per animation frame, prioritising visible
    // gaps on first entry, restore or a sudden change in direction.
    if (stream && pending.length) {
      pending.sort((a, b) => nearest(a[1], s) - nearest(b[1], s));
      do {
        const [key, tile] = pending.shift();
        tiles.set(key, build(tile));
      } while (pending.length && nearest(pending[0][1], s) < 63);
    }
    focus.set(s.x, s.z);
    if (s.shake && lighting.uniforms.weather.value.x > 0) shake.set(s.shake.x, s.shake.z, s.time - s.shake.time);
    else shake.set(0, 0, 100);
    for (const tile of tiles.values()) tile.draw(s, tier);
  };
}
