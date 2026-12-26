// Ported from OLD site/lib/winter-light.js: the shared winter light shader chunks, illuminate() and shadowRay(); the winter import was
// dropped, so shadowRay now reads {day, sunX, sunY, sunZ} from a sky object (s.sky or skyAt(minutes)) instead of asking the clock.

// Shared by near and distant terrain, sky, animals and downtown. The four
// channels are daylight, twilight, snowfall and squall strength.
export const winterLight = `
  #ifndef WINTER_LIGHT
  #define WINTER_LIGHT
  uniform vec4 climate;
  uniform vec3 sunRay;
  uniform float aurora;
  vec3 winterHaze(){
    vec3 haze=mix(vec3(.146,.259,.318),vec3(.677,.808,.91),climate.x);
    haze+=vec3(.34,.098,.042)*climate.y;
    return mix(haze,vec3(.346,.449,.548)+vec3(.21,.199,.192)*climate.x,climate.z*.88);
  }
  vec3 winterColor(vec3 color,float d){
    // Lift blue shadows with skylight and warm the sunlit snow at low angles.
    vec3 lift=vec3(.98,.586,.288)*climate.x+vec3(.64,.146,.024)*climate.y;
    color*=1.+lift*(1.-.44*climate.z);
    color+=vec3(.028,.034,.042)*climate.x;
    float falloff=max(d-5.,0.)*(.00098*climate.x+.0028*climate.z+.012*climate.w);
    return mix(color,winterHaze(),1.-exp(-falloff));
  }
  vec3 winterKey(){
    if(climate.x<.001)return normalize(vec3(.47,.314,-.87));
    return normalize(mix(normalize(vec3(.47,.314,-.87)),sunRay,smoothstep(0.,.38,climate.x)));
  }
  float lamplight(){return 1.-.93*climate.x*(1.-.76*climate.z);}
  #endif
`;

export function illuminate(uniforms, s, reduce) {
  const {day, gold, snow, storm, aurora, sunX, sunY, sunZ} = s.sky;
  uniforms.climate.value.set(day, gold, snow, storm);
  uniforms.aurora.value = aurora;
  uniforms.sunRay.value.set(sunX, sunY, sunZ).normalize();
  uniforms.weather.value.set(reduce ? 0 : s.time, reduce ? 0 : .52 + .22 * Math.sin(s.time * .14) + .48 * snow + 1.02 * storm);
}

// Keep the projected canopy and the moving wolf's shadow aligned. The
// minimum elevation caps shadow length at very low solar angles.
export function shadowRay(sky) {
  const {day, sunX, sunY, sunZ} = sky;
  const t = Math.min(1, day / .38);
  const d = t * t * (3 - 2 * t);
  const size = Math.hypot(sunX, sunY, sunZ);
  const y = Math.max(.31, .314 * (1 - d) + sunY * d / size);
  return {x: (.47 * (1 - d) + sunX * d / size) / y, z: (-.87 * (1 - d) + sunZ * d / size) / y};
}

// Wausau's sky is also drawn in the lake's reflection camera. Use world
// directions so a camera turn never moves the sun, moon or aurora.
export const winterSkyLight = `
  vec3 winterClouds(vec3 ray,vec3 sky,sampler2D clouds,float t){
    float a=atan(ray.x,-ray.z);
    float v=ray.y;
    float day=climate.x;
    float snow=climate.z;
    vec2 uv=ray.xz/(.18+max(0.,v))*.225+vec2(-.0026,.0005)*t;
    float large=texture2D(clouds,uv).r;
    float small=texture2D(clouds,uv*3.6+large*.16).r;
    float fine=texture2D(clouds,uv*11.+small*.037).r;
    float cover=.65*large+.27*small+.08*fine;
    float veil=smoothstep(.428-snow*.36,.69-snow*.25,cover)*smoothstep(.008,.16,v);
    float horizon=smoothstep(.01,.045,v);
    float solar=length(ray-sunRay);
    float moon=length(ray-normalize(vec3(.47,.314,-.87)));
    vec3 warm=mix(vec3(.99,.91,.72),vec3(1.,.43,.114),climate.y);
    float sunshine=day*(1.-snow*.97);
    sky+=warm*sunshine*(.44*exp(-solar*3.)+.52*exp(-solar*12.));
    sky+=vec3(.32,.47,.68)*(1.-day)*(.81*exp(-moon*5.)+.58*exp(-moon*21.));
    // Vertical rays across a folded curtain, with a violet upper edge.
    float fold=2.*a+.4*sin(7.*a+t*.081)+.14*sin(21.*a-t*.14);
    float base=.234+.077*sin(fold+t*.093)+.024*sin(5.*a-t*.14);
    float band=v-base;
    vec2 curtain=vec2(.23*fold+.019*cos(t*.21)+.05*v,.003*t+.028*v);
    float filament=texture2D(clouds,curtain).r;
    float sweep=texture2D(clouds,curtain*6.+filament*.24).r;
    band+=.055*(filament-.5);
    float glow=(.06+.8*filament+.36*sweep)*smoothstep(-.035,.022,band)*exp(-abs(band)*8.);
    sky+=aurora*glow*mix(vec3(.035,.971,.622),vec3(.456,.19,.861),smoothstep(.06,.23,band));
    vec3 cloud=mix(vec3(.116,.196,.286),vec3(.68,.79,.87),day);
    cloud*=.69+.65*small-.29*snow;
    cloud+=warm*(.24+.83*exp(-solar*3.7))*sunshine*(.2+climate.y)*(.9-cover);
    sky=mix(sky,cloud,veil*(.68+.31*snow));
    sky+=(1.-.93*veil)*horizon*(vec3(.74,.89,1.)*(1.-smoothstep(.021,.025,moon))*(1.-day)
      +vec3(2.1,1.72,1.29)*sunshine*(1.-smoothstep(.022,.028,solar)));
    return mix(sky,winterHaze(),snow*(.28+.65*exp(-abs(v)*6.)));
  }
`;
