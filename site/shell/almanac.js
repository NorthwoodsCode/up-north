// Ported from OLD site/lib/almanac.js (shell layer: paints a canvas dial): the brass pocket-watch forecast dial drawn on a 2D canvas.
// A brass pocket watch drawn once when opening the forecast. All
// dimensions are in dial coordinates, with twelve o'clock pointing up.
export function dial(canvas, s) {
  const c = canvas.getContext('2d');
  const tau = 2 * Math.PI;
  const circle = (x, y, r, fill, edge, width = 1) => {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = width;
      c.stroke();
    }
  };
  function alloy(x, y, r) {
    const g = c.createLinearGradient(x - r * .45, y - r, x + r * .65, y + r);
    const stops = [[0, '#ffde90'], [.24, '#ad652f'], [.46, '#78441e'], [.62, '#ffe5a3'], [.77, '#ce8c44'], [1, '#452718']];
    for (const [stop, tint] of stops) g.addColorStop(stop, tint);
    return g;
  }
  function spoke(n, r, length, width, tint, offset = 0) {
    c.save();
    c.rotate(offset);
    for (let i = 0; i < n; i++) {
      c.fillStyle = tint;
      c.fillRect(-width / 2, -r, width, length);
      c.rotate(tau / n);
    }
    c.restore();
  }
  function gear(x, y, r, n, a) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    const brass = alloy(0, 0, r);
    spoke(n, r, r * .18, r * 2.85 / n, brass);
    circle(0, 0, .89 * r, '#32271b', brass, .13 * r);
    spoke(6, .87 * r, .87 * r, .09 * r, brass);
    circle(0, 0, .28 * r, brass);
    circle(0, 0, .115 * r, '#071623', '#f4bb63', 2);
    c.restore();
  }
  function hand(a, r, w, color) {
    c.save();
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, -r);
    c.lineTo(w, -r * .61);
    c.lineTo(.36 * w, -r * .34);
    c.lineTo(w * .68, 56);
    c.lineTo(0, 79);
    c.lineTo(-w * .68, 56);
    c.lineTo(-.36 * w, -r * .34);
    c.lineTo(-w, -r * .61);
    c.closePath();
    c.fillStyle = color;
    c.strokeStyle = '#42291d';
    c.lineWidth = 3;
    c.fill();
    c.stroke();
    circle(0, -r * .61, .46 * w, '#15252c');
    c.restore();
  }
  c.save();
  c.setTransform(canvas.width / 1000, 0, 0, canvas.height / 1000, canvas.width / 2, canvas.height / 2);
  c.clearRect(-500, -500, 1000, 1000);
  const brass = alloy(0, 0, 475);
  const gold = '#efc381';
  const steel = '#101d26';
  circle(0, 0, 484, '#301d15', '#e4a353', 3);
  circle(0, 0, 473, brass);
  spoke(184, 469, 17, 4, '#4c260983');
  circle(0, 0, 444, '#20160f', '#ffdb90', 4);
  const face = c.createRadialGradient(-60, -150, 20, 0, 0, 440);
  face.addColorStop(0, '#326172');
  face.addColorStop(.8, '#102e40');
  face.addColorStop(1, '#030a10');
  circle(0, 0, 431, face, '#975d34', 7);
  spoke(60, 419, 20, 3, '#f6c37f');
  spoke(12, 419, 30, 10, brass);
  circle(0, 0, 300, null, brass, 4);
  circle(0, 0, 290, null, '#c39354', 1);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold 56px Georgia,serif';
  c.fillStyle = '#ffe7b6';
  ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => {
    const a = tau * i / 12;
    c.fillText(t, 347 * Math.sin(a), -347 * Math.cos(a) + 3);
  });
  for (let i = 0; i < 4; i++) {
    const a = tau * (i + .5) / 4;
    circle(451 * Math.sin(a), 451 * Math.cos(a), 15, '#523622', gold, 2);
    circle(451 * Math.sin(a), 451 * Math.cos(a), 8, '#1b1211');
  }
  // A small enamel landscape follows the current light and cloud cover.
  const {day, gold: warm, storm} = s.sky;
  circle(0, -126, 139, brass, '#351f13', 5);
  c.save();
  circle(0, -126, 128);
  c.clip();
  const sky = c.createLinearGradient(0, -235, 0, -68);
  sky.addColorStop(0, storm > .35 ? '#456073' : day > .4 ? '#3285a8' : '#041638');
  sky.addColorStop(1, warm > .5 ? '#fe9360' : day > .4 ? '#ffebc2' : '#45c0b5');
  c.fillStyle = sky;
  c.fillRect(-140, -270, 280, 280);
  circle(0, -180, 36, day > .4 ? '#ffde8a' : '#ecf7ff');
  if (day < .4) circle(15, -194, 32, '#102849');
  for (let row = 0; row < 3; row++) {
    c.beginPath();
    c.moveTo(-140, 12);
    for (let j = -14; j <= 14; j++) c.lineTo(j * 10, -112 + row * 36 + 24 * Math.sin(j * .37 + row * 4) + 8 * Math.sin(j * 4.2));
    c.lineTo(140, 12);
    c.fillStyle = ['#446274', '#244456', '#0d2632'][row];
    c.fill();
  }
  if (s.sky.snow > .13) for (let j = 0; j < 47; j++) circle((j * 37) % 240 - 120, -220 + (j * 17) % 145, 3, '#ffffffc4');
  c.restore();
  c.save();
  circle(0, 152, 124, steel, brass, 8);
  c.clip();
  gear(-34, 127, 78, 21, s.minutes * .037);
  gear(62, 190, 46, 13, -s.minutes * .06);
  gear(-34, 236, 41, 11, -s.minutes * .07);
  c.restore();
  c.shadowColor = '#000b';
  c.shadowBlur = 13;
  c.shadowOffsetY = 8;
  hand(tau * (s.minutes % 720) / 720, 261, 23, brass);
  hand(tau * (s.minutes % 60) / 60, 380, 15, '#a6eee5');
  c.shadowBlur = c.shadowOffsetY = 0;
  circle(0, 0, 32, brass, '#4b2d17', 3);
  circle(0, 0, 15, '#241d16', gold, 2);
  c.restore();
}
