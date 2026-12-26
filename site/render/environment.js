// Ported from OLD site/lib/environment.js: the panorama sampling shader chunk, kept whole.

// The same distant radiance field is used by the sky and the metal. The
// treeline in the panorama is 17% from the bottom (WebGL UV convention).
export const environment = `
  uniform sampler2D horizon;
  vec3 mountains(vec3 ray,float blur){
    vec2 st=vec2(.53+atan(ray.x,-ray.z)/2.12,.178+asin(clamp(ray.y,-1.,1.))*1.18);
    // Overlap two panorama windows at each side. Never put a reflected
    // mountain seam behind the wolf during either profile shot.
    float lon=atan(ray.x,-ray.z);
    float side=abs(lon);
    float v=clamp(st.y,.156,.995);
    vec3 sky=textureLod(horizon,vec2(st.x,v),blur).rgb;
    if(side>.72){
      vec3 flank=textureLod(horizon,vec2(.5+(side-1.57)*.43,v),blur).rgb;
      sky=mix(sky,flank,smoothstep(.72,.98,side));
    }
    return mix(sky,vec3(.004,.024,.059),smoothstep(.91,1.18,st.y));
  }`;
