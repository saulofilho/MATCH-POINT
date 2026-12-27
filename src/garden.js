// Everything that does not move: grass, court, bushes, flowers. Painted once, in code.
import { X, Y, sx, sy, shx, shy } from './project.js';
import { netHeight } from './engine.js';

export const WORLD = { x0: -1080, y0: -660, x1: 1080, y1: 1020 };
export const INK = '#04060a';
let seed = 7;
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const pick = a => a[rnd() * a.length | 0];
const wave = (x, y) => Math.sin(x * 0.031 + y * 0.017) * 0.5 + Math.sin(x * 0.013 - y * 0.041 + 2) * 0.5;

let GREEN, PINK, WHITE, BLUE, RED, ROSE, T;
const wear = court => { T = court; GREEN = T.green; PINK = T.pink; WHITE = T.white; BLUE = T.blue; ROSE = T.rose; RED = T.field; };

function flower(c, x, y, r, col, lit) {
  c.fillStyle = css(mix([10, 8, 12], col, 0.35 + lit * 0.3));
  c.beginPath(); c.arc(x + r * 0.25, y + r * 0.35, r, 0, 7); c.fill();
  c.fillStyle = css(mix([10, 8, 12], col, 0.55 + lit * 0.45));
  const a = rnd() * 6;
  for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x + Math.cos(a + i * 1.57) * r * 0.5, y + Math.sin(a + i * 1.57) * r * 0.42, r * 0.52, 0, 7); c.fill(); }
}
function leaf(c, x, y, len, col) {
  const a = -0.5 - rnd() * 2.2;
  c.strokeStyle = css(col); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); c.stroke();
}
function blob(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }

// A bush: a dome lit from the upper left, black where the sun does not reach.
// top is the top of the dome, h its height; tall ones become cypresses.
function bush(c, { x, top, w, h, g = 'deep', f = null, dens = 1, size = 3.4, shadow = 1 }) {
  const pal = GREEN[g], rx = w / 2, cy = top + h * 0.5, ry = h / 2;
  const edge = a => 1 + 0.05 * Math.sin(a * 7 + x) + 0.035 * Math.sin(a * 13 + top);
  if (shadow) { c.fillStyle = INK; blob(c, x + rx * 0.62, top + h * 0.86, rx * 1.02, Math.min(ry * 0.36, rx * 0.5)); }
  c.fillStyle = css(pal[0]);
  c.beginPath();
  for (let a = 0; a < 6.3; a += 0.1) c.lineTo(x + Math.cos(a) * rx * edge(a) * 0.98, cy + Math.sin(a) * ry * edge(a) * 0.98);
  c.fill();
  c.lineWidth = 1.5; c.lineCap = 'round';
  const at = () => {
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * edge(a), nx = Math.cos(a) * r, ny = Math.sin(a) * r;
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), px = x + nx * rx, py = cy + ny * ry;
    return [px, py, -0.62 * nx - 0.55 * ny + 0.5 * nz + 0.2 * wave(px * 2.2, py * 2.2) - (nx > 0.35 && ny > 0.1 ? 0.35 : 0)];
  };
  for (let i = w * h / 9; i > 0; i--) {
    const [px, py, l] = at();
    if (l < 0.02) { if (rnd() < 0.5) leaf(c, px, py, 4, INK_RGB); continue; }
    leaf(c, px, py, 3 + rnd() * 3, mix(pal[0], pal[1], Math.min(1, l * (0.45 + rnd() * 0.9))));
  }
  if (!f) return;
  const list = [];
  for (let i = w * h / 62 * dens; i > 0; i--) { const q = at(); if (q[2] > 0.14 + rnd() * 0.16) list.push(q); }
  list.sort((a, b) => a[1] - b[1]);
  for (const [px, py, l] of list) flower(c, px, py, size * (0.75 + rnd() * 0.45), pick(f), Math.min(1, l * 1.25));
}
const INK_RGB = [4, 6, 9];

// Where the red field begins, and where the crowd begins.
export const fieldTop = x => 408 - 26 * Math.tanh((x - 40) / 160) + 9 * Math.sin(x * 0.021) + 5 * Math.sin(x * 0.057) + Math.max(0, -x - 700) * 0.05;
export const crowdTop = x => 474 - 24 * Math.tanh((x + 60) / 240) + 8 * Math.sin(x * 0.017 + 1) + 4 * Math.sin(x * 0.05);

function grass(c, scale) {
  const n = 420, t = document.createElement('canvas'); t.width = t.height = n * scale;
  const g = t.getContext('2d'); g.scale(scale, scale);
  g.fillStyle = T.ground[0]; g.fillRect(0, 0, n, n);
  const tones = T.ground.slice(1);
  g.lineWidth = 0.9;
  for (let i = 0; i < 46000; i++) {
    const x = rnd() * n, y = rnd() * n, l = 1.5 + rnd() * 2.5;
    if (T.speck) { g.fillStyle = tones[i % 6]; g.fillRect(x, y, 1.2, 1); continue; }
    g.strokeStyle = tones[i % 6]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 2, y - l); g.stroke();
  }
  c.fillStyle = c.createPattern(t, 'repeat');
}
function patternFill(c, scale, fn) { c.save(); fn(); const s = 1 / scale; c.clip(); c.scale(s, s); c.fillRect(WORLD.x0 * scale, WORLD.y0 * scale, 2160 * scale, 1680 * scale); c.restore(); }

export function paint(scale, court) {
  seed = 7; wear(court);
  const cv = document.createElement('canvas');
  cv.width = (WORLD.x1 - WORLD.x0) * scale; cv.height = (WORLD.y1 - WORLD.y0) * scale;
  const c = cv.getContext('2d');
  c.setTransform(scale, 0, 0, scale, -WORLD.x0 * scale, -WORLD.y0 * scale);
  grass(c, scale);
  patternFill(c, scale, () => { c.beginPath(); c.rect(WORLD.x0, WORLD.y0, 2160, 1680); });
  const quad = (x0, y0, x1, y1) => { c.beginPath(); c.moveTo(sx(x0, y0), sy(x0, y0)); c.lineTo(sx(x1, y0), sy(x1, y0)); c.lineTo(sx(x1, y1), sy(x1, y1)); c.lineTo(sx(x0, y1), sy(x0, y1)); c.closePath(); };

  // Court.
  const [W, L] = [5.95, 14.3];
  quad(-W, -L, W, L); c.fillStyle = T.court; c.fill();
  c.save(); c.clip();
  // A lawn is mown in bands.
  if (T.stripe) { c.fillStyle = T.stripe; for (let y = -L; y < L; y += 2.86) { c.beginPath(); for (const [px, py] of [[-W, y], [W, y], [W, y + 1.43], [-W, y + 1.43]]) c.lineTo(sx(px, py), sy(px, py)); c.fill(); } }
  for (let i = 0; i < 52000; i++) {
    c.fillStyle = T.grain[rnd() < 0.5 ? 0 : 1];
    c.fillRect(-640 + rnd() * 1280, -310 + rnd() * 620, 1.3, 1.3);
  }
  c.restore();
  const line = (x0, y0, x1, y1, w = 0.1) => { const h = w / 2; x0 === x1 ? quad(x0 - h, y0 - h, x0 + h, y1 + h) : quad(x0 - h, y0 - h * 1.5, x1 + h, y0 + h * 1.5); c.fillStyle = '#d8d3d8'; c.fill(); };
  for (const x of [-4.115, 4.115]) line(x, -11.885, x, 11.885);
  for (const y of [-11.885, 11.885]) { line(-4.115, y, 4.115, y, 0.12); line(0, y - Math.sign(y) * 0.28, 0, y - Math.sign(y) * 0.02, 0.09); }
  for (const y of [-6.4, 6.4]) line(-4.115, y, 4.115, y);
  line(0, -6.4, 0, 6.4);
  // The net's shadow lies on the far side.
  c.beginPath();
  for (let x = -6.3; x <= 6.31; x += 0.3) c.lineTo(shx(x, 0, netHeight(x)), shy(x, 0, netHeight(x)));
  c.strokeStyle = 'rgba(3,5,18,.92)'; c.lineWidth = 4; c.stroke();
  c.lineTo(sx(6.3, 0), sy(6.3, 0)); c.lineTo(sx(-6.3, 0), sy(-6.3, 0)); c.fillStyle = 'rgba(3,6,30,.34)'; c.fill();

  // Behind the far end: pink beds and dark bushes.
  const far = x => -241 + (x - 477) * 0.435;               // the ground 18 m up the court
  if (T.sea) sea(c, far); else {
  c.fillStyle = INK; c.beginPath(); c.moveTo(150, WORLD.y0);
  for (let x = 250; x <= 1100; x += 20) c.lineTo(x, far(x) - 4 + 8 * Math.sin(x * 0.05)); c.lineTo(1100, WORLD.y0); c.fill();
  const beds = [];
  for (let x = 250; x < 1120; x += 46) for (let k = 0; k < 9; k++) beds.push({ x: x + rnd() * 20 + k * 26, top: far(x) - 52 - k * 40 + rnd() * 10, w: 84 + rnd() * 24, h: 62 + rnd() * 12, g: k % 3 ? 'olive' : 'teal', f: k > 4 && k % 2 ? null : ROSE, dens: 0.95, size: 3.5, shadow: k === 0 ? 0 : 1 });
  beds.sort((a, b) => a.top + a.h - b.top - b.h).forEach(b => bush(c, b));
  }

  // Upper left: trees with a long shadow over the grass.
  if (T.palms) { for (const p of [[-470, -262, 150], [-900, -230, 220], [-610, -196, 180], [-960, -110, 230], [-752, -92, 200]]) palm(c, ...p); }
  else {
  c.fillStyle = INK;
  for (const [x, y, r] of [[-960, -150, 70], [-860, -196, 74], [-770, -236, 70], [-690, -286, 74], [-610, -330, 74], [-540, -372, 80], [-440, -430, 90]]) blob(c, x, y, r, r * 0.55);
  c.beginPath(); c.moveTo(-1080, -660); c.lineTo(-1080, -150); c.lineTo(-960, -150); c.lineTo(-440, -430); c.lineTo(-360, -660); c.fill();
  [[-600, -560, 200, 190, 'olive'], [-1010, -480, 230, 220, 'deep'], [-800, -540, 230, 220, 'olive'], [-430, -640, 210, 170, 'deep'], [-690, -430, 170, 120, 'teal', PINK], [-890, -370, 190, 150, 'olive'], [-560, -460, 140, 90, 'olive', ROSE], [-1020, -300, 170, 130, 'teal', PINK], [-790, -330, 130, 90, 'deep', ROSE], [-930, -250, 110, 70, 'olive', PINK]]
    .forEach(([x, top, w, h, g, f]) => bush(c, { x, top, w, h, g, f }));
  }

  // The near garden.
  const front = x => x < -128 ? 236 + (x + 450) * 0.435 : 139 - (x - 319) * 0.506;   // may not rise over this line
  c.fillStyle = '#060b07';
  c.beginPath(); c.moveTo(-1080, 1020);
  for (let x = -1080; x <= 1100; x += 15) c.lineTo(x, Math.min(front(x) + 62, fieldTop(x) + 4) + 7 * Math.sin(x * 0.043) + 4 * Math.sin(x * 0.11));
  c.lineTo(1100, 1020); c.fill();
  const B = [];
  const put = (x, w, h, g, f, down = 0, o = {}) => B.push({ x, top: Math.max(front(x - w * 0.36), front(x + w * 0.36)) + 6 + down, w, h, g, f, ...o });
  // Left: round white, pink and blue domes.
  put(-1000, 210, 200, 'olive', PINK); put(-860, 200, 190, 'olive', WHITE, 30);
  put(-690, 226, 206, 'olive', PINK, 4, { dens: 1.15 }); put(-800, 130, 100, 'teal', BLUE, 170);
  put(-486, 214, 190, 'olive', WHITE, 2, { dens: 1.2 }); put(-600, 120, 90, 'teal', BLUE, 148);
  put(-322, 134, 150, 'teal', BLUE, 0, { dens: 1.25 }); put(-960, 170, 130, 'deep', ROSE, 190); put(-880, 180, 120, 'olive', PINK, 230);
  put(-226, 92, 74, 'olive', PINK, 0); put(-400, 90, 60, 'teal', BLUE, 120); put(-262, 80, 50, 'deep', null, 62);
  // Right: dark trees, cypresses, a few red beds.
  put(20, 110, 90, 'deep', null, 6); put(106, 130, 130, 'deep', null, 2); put(210, 150, 176, 'deep', null, 2); put(318, 110, 206, 'deep', null, 8);
  put(286, 100, 90, 'teal', null, 150); put(424, 84, 250, 'deep', null, 0); put(500, 160, 190, 'deep', null, 4); put(470, 96, 100, 'teal', null, 170);
  put(610, 150, 210, 'olive', null, 0); put(560, 110, 100, 'deep', RED, 196); put(700, 96, 270, 'deep', null, 2); put(800, 190, 220, 'deep', null, 4);
  put(730, 130, 120, 'teal', null, 210); put(650, 110, 90, 'olive', RED, 240); put(920, 200, 260, 'olive', PINK, 0); put(840, 140, 130, 'olive', RED, 240);
  put(1040, 200, 280, 'deep', null, 0); put(960, 150, 130, 'teal', BLUE, 270); put(400, 110, 80, 'deep', RED, 190); put(1040, 150, 120, 'olive', RED, 330);
  // Low blue flowers along the red field.
  for (let x = -1060; x < 1080; x += 58 + rnd() * 40) { const t = fieldTop(x) - 34; if (t > front(x) + 40) B.push({ x, top: t, w: 74 + rnd() * 30, h: 46, g: 'teal', f: pick([BLUE, BLUE, PINK, null]), size: 3, shadow: 0 }); }
  B.sort((a, b) => a.top + a.h - b.top - b.h).forEach(b => bush(c, b));
  // Branches in the gaps of the dark trees.
  c.lineCap = 'round';
  for (const [x, y] of [[214, 330], [506, 178], [806, 90]]) for (let i = 0; i < 7; i++) {
    const a = -1.57 + (i - 3) * 0.3; c.strokeStyle = i % 2 ? '#5b4a2c' : '#3c3420'; c.lineWidth = 3.4 - Math.abs(i - 3) * 0.5;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * 12, y - 14, x + Math.cos(a) * 34, y + Math.sin(a) * 34); c.stroke();
  }

  if (T.palms) for (const p of [[330, 372, 150], [560, 330, 210], [760, 300, 250], [960, 260, 250], [-900, 372, 150], [-610, 392, 120]]) palm(c, ...p);

  // The flower field.
  c.fillStyle = T.soil; c.beginPath(); c.moveTo(-1080, 1020);
  for (let x = -1080; x <= 1100; x += 12) c.lineTo(x, fieldTop(x)); c.lineTo(1100, 1020); c.fill();
  const F = [];
  for (let y = 370; y < 1020; y += 6.2) for (let x = -1080; x < 1080; x += 8.4) {
    const px = x + rnd() * 8, py = y + rnd() * 6;
    if (py > fieldTop(px) - 3 && py < crowdTop(px) + 30) F.push([px, py]);
  }
  F.sort((a, b) => a[1] - b[1]);
  c.lineWidth = 1.4;
  for (const [x, y] of F) {
    if (rnd() < 0.42) leaf(c, x + 4, y + 2, 5, pick([[20, 44, 18], [38, 70, 28], [12, 26, 12]]));
    flower(c, x, y, 4 + rnd() * 1.3, pick(RED), 0.55 + rnd() * 0.45);
    if (T.eye) { c.fillStyle = '#e2b21e'; c.beginPath(); c.arc(x, y, 1.5, 0, 7); c.fill(); }
  }
  // The long shadow across it.
  c.fillStyle = INK; c.beginPath(); c.moveTo(-1080, 418);
  for (let x = -1080; x <= -190; x += 14) c.lineTo(x, 424 + 6 * Math.sin(x * 0.05) + 4 * Math.sin(x * 0.13));
  c.quadraticCurveTo(-96, 428, -110, 446);
  for (let x = -130; x >= -1080; x -= 14) c.lineTo(x, 462 + (x < -500 ? 10 : 0) * Math.min(1, (-x - 500) / 200) + 5 * Math.sin(x * 0.043) + 3 * Math.sin(x * 0.12));
  c.fill();
  if (T.dark) {                                  // the lamps light the court and little else
    c.save(); c.globalCompositeOperation = 'multiply'; c.scale(1, 0.56);
    const g = c.createRadialGradient(0, 0, 420, 0, 0, 1120);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#8f95c4'); g.addColorStop(1, '#2c3162');
    c.fillStyle = g; c.fillRect(-1100, -1300, 2200, 3300); c.restore();
  }
  return cv;
}

// The sea behind the far end, with its foam along the sand.
function sea(c, far) {
  const edge = (x, d) => far(x) - 26 - d + 9 * Math.sin(x * 0.021 + d) + 5 * Math.sin(x * 0.057 + d * 0.3);
  const fill = (d, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(-200, WORLD.y0); for (let x = -200; x <= 1100; x += 12) c.lineTo(x, edge(x, d)); c.lineTo(1100, WORLD.y0); c.fill(); };
  fill(-9, '#b8965f'); fill(0, '#f7f3ea'); fill(9, '#58c9c0'); fill(40, '#1fa6b0'); fill(92, '#0f7fa0'); fill(170, '#0a5c8a');
  c.lineCap = 'round';
  for (let i = 0; i < 1500; i++) {
    const x = -200 + rnd() * 1300, d = 16 + rnd() * rnd() * 420, y = edge(x, d), l = 5 + rnd() * 18;
    c.strokeStyle = rnd() < 0.45 ? 'rgba(255,255,250,.62)' : 'rgba(4,50,92,.4)'; c.lineWidth = 0.8 + rnd() * 1.3;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + l * 0.435); c.stroke();
  }
}

// A palm with its foot at (x, y); its shadow falls to the right like all the others.
function palm(c, x, y, h) {
  const lean = (rnd() - 0.4) * h * 0.22, n = 11, turn = rnd();
  const crown = (px, py, squash, shade) => {
    for (let i = 0; i < n; i++) {
      const a = (i + turn) / n * 6.283, len = h * (0.36 + 0.06 * Math.sin(i * 2.4)), ex = Math.cos(a) * len, ey = (Math.sin(a) * 0.55 + 0.34) * len * squash;
      const mx = ex * 0.55, my = ey * 0.4 - len * 0.26 * squash, light = Math.max(0.1, 0.62 - 0.4 * Math.cos(a) - 0.2 * Math.sin(a));
      for (let t = 0.08; t <= 1; t += 0.035) {
        const u = 1 - t, qx = px + 2 * u * t * mx + t * t * ex, qy = py + 2 * u * t * my + t * t * ey;
        const dx = 2 * u * mx + 2 * t * (ex - mx), dy = 2 * u * my + 2 * t * (ey - my), dl = Math.hypot(dx, dy) || 1, w = len * 0.2 * Math.sin(Math.min(1, t * 1.15 + 0.12) * 2.9);
        for (const s of [-1, 1]) {
          c.strokeStyle = shade || css(mix(GREEN.deep[0], s < 0 ? [96, 164, 66] : GREEN.deep[1], light * (0.7 + rnd() * 0.4))); c.lineWidth = h * 0.011;
          c.beginPath(); c.moveTo(qx, qy); c.lineTo(qx + (dx / dl * 0.6 - dy / dl * s * 0.8) * w, qy + (dy / dl * 0.6 + dx / dl * s * 0.8) * w * squash + w * 0.25 * squash); c.stroke();
        }
      }
    }
  };
  const trunk = (tx, ty, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (tx - x) * 0.25, y + (ty - y) * 0.55, tx, ty); c.stroke(); };
  c.lineCap = 'round';
  trunk(x + h * 0.68, y - h * 0.08, h * 0.05, INK); crown(x + h * 0.68, y - h * 0.08, 0.42, INK);
  trunk(x + lean, y - h, h * 0.055, '#4a321c'); c.save(); c.translate(-h * 0.009, 0); trunk(x + lean, y - h, h * 0.028, '#a67c4c'); c.restore();
  crown(x + lean, y - h, 1);
}

// The crowd, seen from behind. Each person is a body and a head that follows the ball.
const HEAD = ['#0b0a0c', '#0b0a0c', '#15100e', '#0b0a0c', '#d9cf3c', '#c9bf34', '#8f1712', '#6d6a26', '#3a2416'];
export function crowd() {
  seed = 99;
  const list = [];
  for (let y = 440, k = 0; y < 1040; y += 12.5, k++) for (let x = -1080 + (k % 2) * 11; x < 1080; x += 21) {
    const px = x + rnd() * 9, py = y + rnd() * 7;
    if (py < crowdTop(px) + 8 || rnd() < 0.05) continue;
    list.push({ x: px, y: py, shirt: rnd() * 9 | 0, head: rnd() * HEAD.length | 0, w: 0.9 + rnd() * 0.2, ph: rnd(), keen: rnd() });
  }
  return list.sort((a, b) => a.y - b.y);
}
export function people(scale, court) {
  const make = (w, h, fn) => { const v = document.createElement('canvas'); v.width = w * scale; v.height = h * scale; const c = v.getContext('2d'); c.scale(scale, scale); fn(c); if (court.dark) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(8,12,56,.46)'; c.fillRect(-9, -9, 99, 99); } return v; };
  return {
    body: court.shirts.map(col => make(26, 30, c => {
      const p = () => { c.beginPath(); c.moveTo(2, 30); c.lineTo(2, 11); c.quadraticCurveTo(3, 3, 13, 3); c.quadraticCurveTo(23, 3, 24, 11); c.lineTo(24, 30); };
      p(); c.fillStyle = col; c.fill(); c.clip();
      c.fillStyle = 'rgba(4,6,24,.42)'; c.beginPath(); c.moveTo(26, 0); c.lineTo(17, 5); c.quadraticCurveTo(21, 12, 19, 30); c.lineTo(26, 30); c.fill();
      c.fillStyle = 'rgba(4,6,24,.2)'; c.fillRect(8, 15, 1.2, 15);
    })),
    head: HEAD.map((col, i) => make(16, 18, c => {
      c.fillStyle = i % 3 ? '#a5694a' : '#5c3524'; c.fillRect(5.5, 11, 5, 6);
      c.fillStyle = col; c.beginPath(); c.ellipse(8, 8, 5.4, 6.4, 0, 0, 7); c.fill();
      if (i === 4 || i === 5) c.fillRect(2.8, 8, 10.4, 8);
      if (i === 6 || i === 7) { c.beginPath(); c.ellipse(8, 10, 7.4, 2.6, 0, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(255,255,230,.17)'; c.beginPath(); c.ellipse(6, 5.4, 2, 2.6, 0.5, 0, 7); c.fill();
    })),
  };
}
