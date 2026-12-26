// Ported from OLD site/lib/winter-rescue.js into render: a Three.js builder for the fire station and rescue gear.
import * as T from '../vendor/three.module.min.js';

// The station sign names a real public fire department. Source and fiction label are due by M5 (O-3, D-29).
export const STATION_SIGN = 'CONOVER FIRE';

// Bevel the unit box without softening the six broad faces. Shared across
// the cab, turnout gear, sled and ice to catch highlights at grazing angles.
export function roundedBlock(radius = .09) {
  const g = new T.BoxGeometry(1, 1, 1, 4, 4, 4);
  const {position, normal} = g.attributes;
  const v = new T.Vector3();
  const n = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    n.copy(v).clampScalar(-.25, .25).multiplyScalar(2 - 4 * radius);
    v.sub(v.clone().clampScalar(-.25, .25)).normalize();
    n.addScaledVector(v, radius);
    position.setXYZ(i, n.x, n.y, n.z);
    normal.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

// Reflect bands of sky, dark forest and snow across curved polished trim.
function polished() {
  return new T.ShaderMaterial({
    vertexShader: `
      varying vec3 p,n,tint;
      void main(){
        vec4 point=modelMatrix*instanceMatrix*vec4(position,1.);
        p=point.xyz;
        n=mat3(instanceMatrix)*normal;
        tint=instanceColor;
        gl_Position=projectionMatrix*viewMatrix*point;
      }`,
    fragmentShader: `
      varying vec3 p,n,tint;
      void main(){
        vec3 d=reflect(normalize(p-cameraPosition),normalize(n));
        float treeLine=.047*sin(d.x*52.)+.033*cos(d.x*107.);
        vec3 col=mix(vec3(.07,.107,.166),vec3(.83,.92,1.),smoothstep(.096,.18,d.y+treeLine));
        col*=1.-.59*smoothstep(.22,.9,d.y);
        col+=vec3(.55,.64,.78)*(1.-smoothstep(-.28,-.065,d.y));
        col+=vec3(.83,.45,.16)*pow(max(dot(d,normalize(vec3(.42,.16,1.))),0.),77.);
        if(tint.r<.4){
          float edge=smoothstep(-.066,.023,d.y+treeLine*.74);
          col=mix(vec3(.041,.084,.14),vec3(.218,.35,.49),edge);
          col+=vec3(.114,.2,.23)*smoothstep(.021,.116,d.y);
        }else col*=sqrt(tint);
        gl_FragColor=vec4(col,1.);
      }`
  });
}

export function fireStation({scene, part, halo, texture, floor, box, cube, ball, lamp}) {
  const enamel = new T.MeshPhongMaterial({shininess: 41, specular: 0x79758a});
  const chrome = polished();
  const rubber = 0x111626;
  const red = 0xe91f1d;
  const white = 0xf2f5ff;
  const gold = 0xffda72;
  const round = new T.CylinderGeometry(.5, .5, 1, 20);
  const x = -4.56;
  const z = 22;
  const y = floor(z) + .172;
  const cab = (u, v, t, w, h, d, col, geo = box, mat = enamel, roll = 0, tilt = 0) =>
  part(x + u, y + v, z + t, w, h, d, col, roll, geo, mat, tilt);
  const trim = (u, v, t, w, h, d) => cab(u, v, t, w, h, d, white, box, chrome);
  // Chassis, compartment body and the three-piece cab.
  cab(0, .61, -3.02, 2.58, .54, 5.89, rubber);
  cab(0, 1.66, -4.27, 2.86, 1.75, 3.63, 0xbb181a);
  cab(0, 1.21, -1.21, 2.98, 1.41, 2.53, red);
  cab(0, 2.35, -1.22, 2.91, 1.07, 2.33, white);
  cab(0, 2.88, -1.26, 3.02, .24, 2.54, white);
  trim(0, 2.756, -1.26, 3.07, .046, 2.61);
  trim(0, .48, .119, 3.14, .28, .61);
  cab(0, .331, .128, 3.01, .061, .52, rubber);
  cab(0, .48, .439, .5, .172, .014, 0xefe3bf);
  for (const side of [-1, 1]) {
    const u = side * 1.46;
    // Storage shutters and side ladder.
    for (let j = 0; j < 3; j++) {
      const t = -3.11 - j * 1.16;
      cab(u, 1.82, t, .041, 1.27, 1.09, 0x878e9b);
      for (let k = 0; k < 9; k++) trim(u * 1.01, 1.32 + k * .13, t, .051, .023, 1.05);
      cab(u * 1.01, 1.35, t, .075, .08, .32, rubber);
    }
    for (const h of [2.59, 2.94]) trim(u * .91, h, -4.33, .058, .061, 3.6);
    for (let j = 0; j < 12; j++) trim(u * .91, 2.765, -2.61 - j * .306, .044, .35, .044);
    for (const t of [-.797, -4.82]) {
      // Moulded tyres, wheel lips and lug nuts.
      for (let j = 0; j < 22; j++) {
        const a = j * Math.PI / 11;
        cab(side * 1.259, .473 + .608 * Math.cos(a), t + .608 * Math.sin(a), .527, .025, .08, 0x232533, cube, enamel, 0, a);
      }
      cab(side * 1.26, .473, t, 1.215, .54, 1.215, rubber, round, enamel, Math.PI / 2);
      cab(side * 1.548, .473, t, .636, .061, .636, white, round, chrome, Math.PI / 2);
      cab(side * 1.59, .473, t, .24, .071, .24, rubber, round, enamel, Math.PI / 2);
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4;
        cab(side * 1.606, .473 + .205 * Math.cos(a), t + .205 * Math.sin(a), .06, .065, .065, white, ball, chrome);
      }
      trim(side * 1.51, 1.092, t, .25, .088, 1.09);
    }
    // Glazing sits in dark rubber seals behind angled wipers.
    cab(side * .701, 2.303, .008, 1.355, .859, .105, rubber);
    cab(side * .701, 2.303, .052, 1.287, .782, .061, 0x486789, box, chrome, 0, -.054);
    cab(side * 1.442, 2.31, -1.14, .116, .82, 1.8, rubber);
    cab(side * 1.494, 2.31, -1.14, .051, .751, 1.7, 0x355577, box, chrome);
    trim(side * 1.52, 2.31, -1.43, .033, .84, .037);
    cab(side * .62, 2.078, .099, 1.09, .033, .03, rubber, cube, enamel, side * .17);
    cab(side * .85, 1.995, .112, .54, .036, .03, rubber, cube, enamel, side * .34);
    for (const h of [2.07, 2.6]) trim(side * 1.559, h, -.14, .43, .043, .06);
    trim(side * 1.766, 2.326, -.115, .215, .681, .174);
    cab(side * 1.773, 2.34, -.018, .15, .556, .025, 0x4a6076, box, chrome);
    trim(side * 1.51, 1.84, -1.77, .052, .068, .43);
    for (const h of [1.31, 1.53]) cab(side * 1.491, h, -1.22, .034, .045, 2.21, gold, cube, lamp);
    cab(side * 1.492, 1.419, -1.22, .036, .098, 2.21, white, cube, lamp);
    // Twin sealed beams with amber markers and steady red emergency lenses.
    trim(side * 1.129, 1.05, .092, .555, .716, .155);
    cab(side * 1.129, 1.05, .18, .486, .63, .04, rubber);
    for (const dx of [.998, 1.25]) {
      cab(side * dx, 1.14, .205, .208, .15, .054, 0xfff6df, box, lamp);
      cab(side * dx, .93, .205, .208, .127, .054, 0xff3b1c, box, lamp);
    }
    cab(side * 1.129, 1.296, .205, .422, .063, .051, 0xffb635, box, lamp);
    halo(x + side * 1.113, y + 1.14, z + .33, 2.08, 0xffb256).material.opacity = .79;
    cab(side * 1.395, 1.605, .037, .07, .46, .057, gold);
    for (const dx of [.43, .74, 1.05]) {
      cab(dx * side, 3.15, -.33, .282, .149, .266, dx === .74 ? 0xffddbb : 0xff2016, box, lamp);
    }
    halo(x + side * .92, y + 3.15, z - .16, 1.48, 0xff2516).material.opacity = .52;
    trim(side * .903, .459, .441, .246, .15, .083);
    cab(side * .903, .459, .492, .147, .081, .026, rubber);
  }
  trim(0, 2.31, .069, .044, .85, .052);
  trim(0, 3.042, -.33, 2.503, .093, .32);
  trim(0, 3.23, -.33, 2.468, .043, .32);
  for (const u of [-1.28, -.28, 0, .28, 1.28]) cab(u, 2.887, .023, .127, .081, .078, 0xffa12d, box, lamp);
  trim(0, 1.058, .095, 1.606, .871, .16);
  cab(0, 1.058, .176, 1.473, .76, .056, rubber);
  for (let k = -8; k <= 8; k++) cab(k * .082, 1.058, .211, .018, .73, .016, 0x858b96, cube);
  for (let k = 0; k < 9; k++) trim(0, .726 + .085 * k, .219, 1.45, .036, .059);
  cab(0, 1.074, .267, .25, .25, .06, gold, box, enamel, .785);
  cab(0, 1.074, .301, .183, .183, .022, red, box, lamp, .785);
  const map = texture(768, 106, c => {
    c.font = 'bold 84px Barlow, sans-serif';
    c.textAlign = 'center';
    c.fillStyle = '#611312';
    c.fillText(STATION_SIGN, 385, 90, 726);
    c.fillStyle = '#fff4c2';
    c.fillText(STATION_SIGN, 382, 86, 726);
    for (const h of [3, 100]) c.fillRect(5, h, 758, 4);
  });
  const label = new T.Mesh(new T.PlaneGeometry(2.46, .34), new T.MeshBasicMaterial({map, transparent: true}));
  label.position.set(x, y + 1.688, z + .071);
  scene.add(label);
  const fill = new T.PointLight(0xffba78, 13, 7, 1.6);
  fill.position.set(-2.77, y + 2.27, z + 2.83);
  scene.add(fill);
  return greeter({part, box, ball, scene, lamp, round, enamel}, -2.15, floor(22.7), 22.7);
}

// The volunteer's elbow is the pivot for the greeting. The boots and upper
// arm stay planted, including when reduced motion freezes the gesture.
function greeter({part, box, ball, scene, lamp, round, enamel}, x, y, z) {
  const cloth = 0x333649;
  const black = 0x181921;
  const helmet = 0xffbb15;
  const skin = 0xc78864;
  const body = (u, v, t, w, h, d, col, geo = ball, roll = 0, mat) =>
  part(x + u, y + v, z + t, w, h, d, col, roll, geo, mat);
  const tape = (u, v, t, w, d, roll = 0) => {
    body(u, v, t, w, .083, d, 0xceeb3b, round, roll, lamp);
    body(u, v, t, w + .005, .039, d + .005, 0xfff9e0, round, roll, lamp);
  };
  for (const side of [-1, 1]) {
    const u = side * .156;
    body(u, .106, .046, .23, .227, .409, black, box);
    body(u, .035, .05, .237, .071, .421, black, box);
    body(u, .35, 0, .234, .513, .275, cloth, round);
    body(u, .477, .046, .238, .255, .286, black);
    body(u * .836, .668, 0, .261, .531, .301, cloth, round, side * .112);
    body(u, .559, -.004, .252, .102, .282, cloth);
    tape(u, .257, 0, .24, .292);
  }
  const coat = new T.LatheGeometry([[0, .745], [.267, .745], [.283, .78], [.261, .983], [.265, 1.16],
    [.314, 1.321], [.295, 1.393], [.189, 1.47], [0, 1.49]].map(v => new T.Vector2(...v)), 20);
  body(0, 0, 0, 1, 1, .736, cloth, coat);
  tape(0, .825, 0, .577, .438);
  tape(0, 1.265, 0, .62, .456);
  for (const side of [-1, 1]) {
    body(side * .179, .983, .153, .177, .18, .095, cloth, box);
    body(side * .179, 1.056, .154, .194, .055, .115, black, box);
    body(side * .263, 1.321, 0, .233, .258, .318, cloth);
  }
  body(0, 1.111, .206, .047, .704, .039, black, box);
  for (let i = 0; i < 4; i++) body(.01, .925 + i * .132, .234, .082, .031, .034, 0xa4a8ad, box);
  body(-.164, 1.318, .208, .12, .209, .071, black, box);
  for (let i = 0; i < 3; i++) body(-.164, 1.33 - i * .021, .251, .078, .009, .007, 0xc0b28c, box);
  body(-.19, 1.465, .204, .018, .148, .017, black, round);
  body(-.346, 1.187, 0, .199, .396, .24, cloth, round, -.284);
  body(-.403, 1.018, 0, .226, .231, .239, cloth);
  body(-.4, .894, .027, .207, .33, .236, cloth, round);
  tape(-.401, .803, .027, .211, .241);
  body(-.414, .686, .059, .169, .241, .214, black);
  body(-.358, .699, .146, .074, .159, .084, black, ball, -.31);
  body(.395, 1.225, 0, .227, .427, .233, cloth, round, .917);
  body(.556, 1.113, 0, .23, .25, .257, cloth);
  const elbow = new T.Group();
  elbow.position.set(x + .556, y + 1.112, z);
  scene.add(elbow);
  function sleeve(geo, col, u, v, t, w, h, d, angle = 0) {
    const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({color: col}));
    mesh.scale.set(w, h, d);
    mesh.position.set(u, v, t);
    mesh.rotation.z = angle;
    elbow.add(mesh);
  }
  sleeve(round, cloth, 0, .16, 0, .197, .35, .216);
  sleeve(round, 0xe0f444, 0, .254, 0, .21, .078, .223);
  sleeve(round, 0xffffff, 0, .254, 0, .216, .041, .23);
  sleeve(round, black, 0, .36, 0, .171, .13, .173);
  sleeve(ball, black, 0, .453, 0, .182, .191, .122);
  for (let i = 0; i < 4; i++) sleeve(ball, black, (i - 1.5) * .043, .539, 0, .05, i === 3 ? .097 : .145, .058, (1.5 - i) * .121);
  sleeve(ball, black, -.092, .453, .02, .072, .126, .078, .47);
  body(0, 1.482, 0, .417, .179, .367, black, round);
  body(0, 1.656, 0, .359, .435, .351, black);
  body(0, 1.649, .104, .266, .341, .239, skin);
  for (const side of [-1, 1]) {
    body(side * .059, 1.677, .213, .032, .019, .018, black);
    body(side * .058, 1.704, .208, .071, .014, .014, 0x573732, ball, side * .145);
    body(side * .13, 1.656, .104, .046, .088, .06, skin);
  }
  body(0, 1.641, .22, .043, .061, .043, skin);
  body(0, 1.584, .217, .074, .014, .015, 0x753d31);
  body(0, 1.815, -.032, .542, .056, .611, black);
  body(0, 1.834, -.032, .54, .057, .613, helmet, ball, 0, enamel);
  body(0, 1.836, 0, .42, .364, .441, helmet, ball, 0, enamel);
  body(0, 1.896, 0, .047, .282, .425, helmet, ball, 0, enamel);
  body(0, 1.909, .197, .149, .146, .041, black, box);
  body(0, 1.913, .223, .077, .079, .015, 0xffe79b, box, .785, lamp);
  return (time, reduce) => {
    elbow.rotation.z = reduce ? -.12 : -.13 + .189 * Math.sin(time * 3.5);
  };
}
