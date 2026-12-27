// A player: a small skeleton in metres, seen through the same camera as the court.
// The same bones thrown on the ground by the sun make the shadow.
import { sx, sy, shx, shy } from './project.js';
const K = 1.2;                       // the reference draws people a little large
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Keyframes: hand [right, forward, up] and where the racket points.
const POSE = {
  ready: [[0.26, 0.44, 1.02], [-0.25, 0.55, 0.75]],
  fore: [[[0.72, -0.34, 1.12], [0.55, -0.7, 0.5]], [[0.62, 0.44, 0], [0.95, 0.28, -0.05]], [[-0.22, 0.42, 1.5], [-0.62, -0.25, 0.7]]],
  back: [[[-0.5, -0.16, 1.02], [-0.45, -0.8, 0.45]], [[-0.46, 0.46, 0], [-0.95, 0.28, -0.05]], [[0.5, 0.42, 1.46], [0.68, -0.1, 0.72]]],
  serve: [[[0.42, -0.2, 1.62], [-0.1, -0.35, 0.9]], [[0.24, 0.3, 2.02], [0, 0.2, 1]], [[-0.34, 0.48, 0.74], [-0.45, 0.1, -0.85]]],
};

function joint(a, b, l1, l2, pole) {           // two bones from a to b, bent towards pole
  let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d);
  const max = (l1 + l2) * 0.999;
  if (len > max) { b = a.map((v, i) => v + d[i] / len * max); d = d.map(v => v / len * max); len = max; }
  const u = d.map(v => v / len), t = (len * len + l1 * l1 - l2 * l2) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - t * t));
  const dot = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2];
  let q = pole.map((v, i) => v - u[i] * dot); const ql = Math.hypot(...q) || 1;
  return [a.map((v, i) => v + u[i] * t + q[i] / ql * h), b];
}

// Local pose in metres (right, forward, up).
export function pose(p, m) {
  const speed = Math.hypot(p.vx, p.vy), run = clamp(speed / 5, 0, 1);
  const vr = p.vx * p.arm / (speed || 1), vf = p.vy * p.fwd / (speed || 1);
  const sinceHit = p.swing ? m.time - p.swing.t : 9;
  let lunge = 0, side = 1, hand = POSE.ready[0], dir = POSE.ready[1], left = null, toss = 0, twist = 0;

  const key = (set, ph, z) => {                // ph -1 back, 0 contact, 1 finish
    const [a, b, c] = POSE[set], hit = set === 'serve' ? b : [[b[0][0], b[0][1], clamp(z / K, 0.35, 1.9)], b[1]];
    const [f, t, k] = ph < 0 ? [a, hit, ease(ph + 1)] : [hit, c, ease(Math.min(1, ph))];
    return [lerp(f[0], t[0], k), lerp(f[1], t[1], k)];
  };
  if (sinceHit < 0.62) {
    const s = p.swing, set = s.kind === 'serve' ? 'serve' : s.back ? 'back' : 'fore';
    [hand, dir] = key(set, sinceHit / 0.2, s.z);
    const back = clamp((sinceHit - 0.4) / 0.22, 0, 1);
    hand = lerp(hand, POSE.ready[0], back); dir = lerp(dir, POSE.ready[1], back);
    lunge = (1 - clamp((sinceHit - 0.12) / 0.4, 0, 1)) * (set === 'serve' ? 0.35 : 0.75 + 0.35 * (s.stretch || 0));
    side = s.back ? -1 : 1; twist = side * (0.3 - sinceHit);
    if (set === 'back' && sinceHit < 0.3) left = 'two';
  } else if (m.phase === 'toss' && p.i === m.server) {
    const k = ease(clamp(m.t / 0.45, 0, 1));
    hand = lerp(POSE.ready[0], POSE.serve[0][0], k); dir = lerp(POSE.ready[1], POSE.serve[0][1], k); toss = 1; lunge = 0.2;
  } else if (p.contact && (p.armed || !p.human) && p.contact.t < 0.62) {
    const c = p.contact, s = (c.x - p.x) * p.arm, set = c.z > 1.85 ? 'serve' : s < -0.1 ? 'back' : 'fore';
    const k = ease(clamp((0.62 - c.t) / 0.26, 0, 1));
    const [h2, d2] = key(set, clamp(-c.t / 0.13, -1, 0), c.z);
    hand = lerp(POSE.ready[0], h2, k); dir = lerp(POSE.ready[1], d2, k);
    side = s < -0.1 ? -1 : 1; lunge = k * 0.75 * clamp(1 - c.t / 0.5, 0, 1) * (set === 'serve' ? 0.3 : 1); twist = -side * 0.4 * k;
    if (set === 'back') left = 'two';
  } else if (m.phase === 'ready' && p.i === m.server) { hand = [0.4, 0.34, 0.86]; dir = [0.1, 0.75, 0.2]; toss = 0.4; }

  const idle = Math.sin(m.time * 5 + p.i * 2) * 0.02 * (1 - run);
  const hip = [0.0, 0.0, 0.88 - 0.06 * run - 0.25 * lunge + idle + Math.abs(Math.sin(p.stride * 2.2)) * 0.05 * run];
  const lean = 0.10 + 0.16 * run * vf + 0.14 * lunge;
  const neck = [hip[0] + 0.12 * run * vr + 0.10 * lunge * side, hip[1] + lean + 0.05, hip[2] + 0.55];
  const sh = 0.19, ca = Math.cos(twist), sa = Math.sin(twist);
  const shR = [neck[0] + sh * ca, neck[1] - sh * sa, neck[2] - 0.05], shL = [neck[0] - sh * ca, neck[1] + sh * sa, neck[2] - 0.05];
  // Feet: a stride along the way the player runs, or a lunge to the ball.
  const foot = s => {
    const ph = p.stride * 2.2 + (s > 0 ? 0 : Math.PI), a = Math.sin(ph) * 0.46 * run, up = Math.max(0, Math.cos(ph)) * 0.26 * run;
    const front = s === side ? -1 : 1;
    return [s * 0.17 + vr * a + lunge * (front > 0 ? side * 0.22 : -side * 0.06), vf * a + lunge * (front > 0 ? 0.52 : -0.62), 0.07 + up + (front < 0 ? 0.05 * lunge : 0)];
  };
  const legs = [-1, 1].map(s => { const h = [hip[0] + s * 0.1, hip[1], hip[2]]; const [k, f] = joint(h, foot(s), 0.44, 0.45, [s * 0.15, 1, 0]); return [h, k, f]; });
  const [elR, haR] = joint(shR, hand, 0.29, 0.28, [0.5, -0.5, -0.7]);
  let lt = left === 'two' ? [haR[0] + dir[0] * 0.1, haR[1] + dir[1] * 0.1, haR[2] + dir[2] * 0.1] : [-0.2 - 0.2 * run, 0.42 - 0.2 * run, 1.0 + 0.1 * lunge];
  if (toss === 1) lt = lerp([-0.1, 0.4, 0.9], [-0.05, 0.42, 1.95], ease(clamp(m.t / 0.25, 0, 1)));
  else if (toss) lt = [0.1, 0.42, 0.92];
  const [elL, haL] = joint(shL, lt, 0.29, 0.28, [-0.5, -0.5, -0.7]);
  const dl = Math.hypot(...dir), u = dir.map(v => v / dl);
  return { hip, neck, shR, shL, legs, elR, haR, elL, haL, u, head: [neck[0], neck[1] + 0.05, neck[2] + 0.17] };
}

export function draw(c, p, m, kit, shadow) {
  const q = pose(p, m);
  const W = ([r, f, u]) => [p.x + r * K * p.arm, p.y + f * K * p.fwd, u * K];
  const P = shadow ? v => { const w = W(v); return [shx(...w), shy(...w)]; } : v => { const w = W(v); return [sx(w[0], w[1]), sy(...w)]; };
  const near = v => { const w = W(v); return 18.5 * w[0] - 13.4 * w[1]; };
  const parts = [];
  const add = (v, f) => parts.push([near(v), f]);
  c.lineCap = c.lineJoin = 'round';
  const stroke = (pts, w, col) => { c.strokeStyle = shadow ? '#04050b' : col; c.lineWidth = w; c.beginPath(); pts.forEach((v, i) => i ? c.lineTo(...v) : c.moveTo(...v)); c.stroke(); };
  // Dark limb first, then a narrower light one towards the sun.
  const limb = (a, b, w, [lt, dk]) => {
    const A = P(a), B = P(b);
    stroke([A, B], w, dk);
    if (!shadow) stroke([[A[0] - w * 0.14, A[1] - w * 0.1], [B[0] - w * 0.14, B[1] - w * 0.1]], w * 0.68, lt);
  };
  for (const [h, k, f] of q.legs) add(k, () => {
    limb(h, k, 8, kit.skin);
    limb(k, f, 6.2, kit.skin);
    limb(lerp(k, f, 0.5), f, 6.6, ['#f3f0ee', '#a9a9bd']);
    if (!shadow) for (const t of [0.56, 0.7]) { const a = P(lerp(k, f, t)), b = P(lerp(k, f, t + 0.045)); c.lineCap = 'butt'; stroke([a, b], 6.7, kit.trim); c.lineCap = 'round'; }
    const toe = [f[0], f[1] + 0.17, Math.max(0.04, f[2] - 0.05)], heel = [f[0], f[1] - 0.05, f[2] - 0.02];
    limb(heel, toe, 6.4, ['#faf8f6', '#a6a6b8']);
    if (!kit.skirt) limb(h, lerp(h, k, 0.62), 11, kit.shorts);
  });
  if (kit.skirt) {
    // From the waist to half of each thigh, always over the legs.
    const hem = q.legs.map(([h, k]) => lerp(h, k, 0.5)), wide = (v, d) => [v[0] + d, v[1], v[2]];
    const top = Math.max(...q.legs.map(([, k]) => near(k)), near(q.hip)) + 0.01;
    parts.push([top, () => {
      const v = [wide(q.hip, -0.12), wide(q.hip, 0.12), wide(hem[1], 0.12), wide(hem[0], -0.12)].map(P);
      const fold = (d, w, col) => { c.fillStyle = c.strokeStyle = col; c.lineWidth = w; c.beginPath(); v.forEach(a => c.lineTo(a[0] - d, a[1] - d * 0.4)); c.closePath(); c.fill(); c.stroke(); };
      fold(0, 7, shadow ? '#04050b' : kit.shorts[1]); if (shadow) return;
      fold(1.6, 4, kit.shorts[0]);
      c.strokeStyle = kit.shorts[1]; c.lineWidth = 0.8; c.beginPath();
      for (const t of [0.3, 0.55, 0.8]) { const a = lerp(v[0], v[1], t), b = lerp(v[3], v[2], t); c.moveTo(a[0], a[1] + 3); c.lineTo(b[0], b[1] + 2); }
      c.stroke();
    }]);
  }
  add([q.hip[0], q.hip[1] + 0.02, 0], () => {
    limb([q.hip[0] - 0.06, q.hip[1], q.hip[2]], [q.hip[0] + 0.06, q.hip[1], q.hip[2]], 13, kit.shorts);
    const poly = [q.shL, q.shR, [q.hip[0] + 0.11, q.hip[1], q.hip[2] + 0.06], [q.hip[0] - 0.11, q.hip[1], q.hip[2] + 0.06]].map(P);
    c.fillStyle = c.strokeStyle = shadow ? '#04050b' : kit.shirt[1]; c.lineWidth = 8;
    const path = (d) => { c.beginPath(); poly.forEach(v => c.lineTo(v[0] - d, v[1] - d * 0.4)); c.closePath(); };
    path(0); c.fill(); c.stroke();
    if (!shadow) { c.fillStyle = c.strokeStyle = kit.shirt[0]; c.lineWidth = 4.6; path(2); c.fill(); c.stroke(); }
    if (!shadow && kit.top === 'stripe') { c.lineCap = 'butt'; for (const t of [0.24, 0.46, 0.68]) stroke([lerp(poly[0], poly[3], t), lerp(poly[1], poly[2], t)].sort((a, b) => a[0] - b[0]).map((v, i) => [v[0] + (i ? 1.8 : -3.6), v[1]]), 3, kit.trim); c.lineCap = 'round'; }
  });
  const arm = (s, e, h, racket) => add(lerp(e, h, 0.6), () => {
    if (racket) drawRacket(c, P, h, q.u, shadow ? '#04050b' : kit.racket, shadow);
    limb(s, e, 5.2, kit.skin); limb(e, h, 4.6, kit.skin); if (kit.top === 'long') { limb(s, e, 6.8, kit.shirt); limb(e, lerp(e, h, 0.82), 6, kit.shirt); }
    else if (kit.top === 'tank') limb(s, lerp(s, e, 0.08), 6.4, kit.shirt);
    else limb(s, lerp(s, e, 0.6), 7.4, kit.shirt);
  });
  arm(q.shL, q.elL, q.haL, false); arm(q.shR, q.elR, q.haR, true);
  add([q.head[0], q.head[1] + 0.05, 0], () => {
    limb(q.neck, q.head, 5, kit.skin);
    const [x, y] = P(q.head), f = P([q.head[0], q.head[1] + 0.12, q.head[2]]), fx = f[0] - x, fy = f[1] - y;
    head(c, kit, x, y, fx, fy, shadow);
  });
  if (!shadow) parts.sort((a, b) => a[0] - b[0]);
  for (const [, f] of parts) f();
}

function drawRacket(c, P, h, u, col, shadow) {
  const at = d => h.map((v, i) => v + u[i] * d);
  let v = [-u[2] * u[0], -u[2] * u[1], 1 - u[2] * u[2]], l = Math.hypot(...v);
  v = l < 0.3 ? [1, 0, 0] : v.map(x => x / l);
  if (Math.abs(u[2]) > 0.8) v = [1, 0, 0];
  const mid = at(0.46), ring = [];
  for (let i = 0; i <= 20; i++) { const a = i / 20 * 6.2832; ring.push(P(mid.map((m, k) => m + u[k] * Math.cos(a) * 0.17 + v[k] * Math.sin(a) * 0.13))); }
  if (!shadow) {
    c.strokeStyle = 'rgba(214,60,74,.55)'; c.lineWidth = 0.6; c.beginPath();
    for (let i = 2; i < 9; i++) { c.moveTo(...ring[i]); c.lineTo(...ring[20 - i]); }
    for (let i = -3; i < 4; i++) { c.moveTo(...ring[(5 + i + 20) % 20]); c.lineTo(...ring[(15 - i) % 20]); }
    c.stroke();
  } else { c.fillStyle = 'rgba(4,5,11,.6)'; c.beginPath(); ring.forEach(p => c.lineTo(...p)); c.fill(); }
  c.strokeStyle = col; c.lineWidth = 2.1; c.beginPath(); ring.forEach(p => c.lineTo(...p)); c.closePath(); c.stroke();
  c.lineWidth = 2.6; c.beginPath(); c.moveTo(...P(at(-0.05))); c.lineTo(...P(at(0.29))); c.stroke();
}

// The head: hair behind, face, hair on top, hat. (fx, fy) is where the player looks.
function head(c, kit, x, y, fx, fy, shadow) {
  const away = fy < 0, dot = (px, py, r, col) => { c.fillStyle = shadow ? '#04050b' : col; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill(); };
  const oval = (px, py, a, b, col, turn = 0) => { c.fillStyle = shadow ? '#04050b' : col; c.beginPath(); c.ellipse(px, py, a, b, turn, 0, 7); c.fill(); };
  const back = () => {
    if (kit.cut === 'short') oval(x - fx * 0.32, y + 1.2 - fy * 0.2, 5.2, 5.4, kit.hair);
    if (kit.cut === 'long') oval(x - fx * 0.45, y + 2.4 - fy * 0.3, 5.8, 8, kit.hair);
    if (kit.cut === 'tail') { oval(x - fx * 0.32, y + 1 - fy * 0.2, 5.2, 5.2, kit.hair); oval(x - fx * 1.25, y + 3.5 - fy * 0.7, 2.7, 6.6, kit.hair, fx * 0.07); dot(x - fx * 0.95, y - 1.4 - fy * 0.5, 1.5, kit.trim); }
    if (kit.cut === 'curly') dot(x - fx * 0.35, y - 0.4 - fy * 0.25, 5.4, kit.hair);
    if (kit.cut === 'curly') for (let i = 0; i < 9; i++) { const a = i * 0.7 + 2.9; dot(x - fx * 0.35 + Math.cos(a) * 5.6, y - 0.8 - fy * 0.25 + Math.sin(a) * 5.8, 3.6, i % 3 ? kit.hair : kit.hairDark); }
  };
  if (!away) back();
  dot(x, y, 6.6, kit.skin[1]);
  if (!shadow) dot(x - 1 + fx * 0.12, y - 0.4 + fy * 0.12, 5.6, kit.skin[0]);
  if (away) back();
  const dome = (r, lift, col, a = 2.9, b = 6.5) => { c.fillStyle = shadow ? '#04050b' : col; c.beginPath(); c.arc(x, y - lift, r, a, b); c.fill(); };
  if (kit.cut === 'shaved') { if (!shadow) { c.globalAlpha = 0.55; dome(6.7, 0.6, kit.hair, 3.1, 6.3); if (away) dot(x - fx * 0.3, y + 0.6, 4.6, kit.hair); c.globalAlpha = 1; } }
  else if (kit.cut === 'curly') { if (kit.hat !== 'cap' && kit.hat !== 'bucket') for (let i = 0; i < 6; i++) { const a = 3.2 + i * 0.6; dot(x + Math.cos(a) * 5, y - 2.4 + Math.sin(a) * 4.8, 3.5, i % 2 ? kit.hair : kit.hairDark); } dome(6.4, 2.2, kit.hair, 3, 6.4); }
  else dome(7, 1.2, kit.hair);
  if (kit.hat === 'none') return;
  const [lt, dk] = kit.hatPaint, brim = () => oval(x + fx * 0.95, y - 2.2 + fy * 0.7, 5, 1.9, lt, Math.atan2(fy, fx || 0.01) * 0.5 * (away ? 1 : 0));
  const band = (w, col, py) => { c.strokeStyle = shadow ? '#04050b' : col; c.lineWidth = w; c.lineCap = 'butt'; c.beginPath(); c.ellipse(x, py, 6.7, 2, 0, away ? 0.1 : 0.05, 3.1); c.stroke(); c.lineCap = 'round'; };
  if (kit.hat === 'cap') { dome(7.2, 2, dk, 3.2, 6.25); dome(6.6, 2.4, lt, 3.2, 6.25); brim(); }
  if (kit.hat === 'visor') { band(2.8, lt, y - 3.4); brim(); }
  if (kit.hat === 'band') band(2.4, lt, y - 4);
  if (kit.hat === 'bucket') { oval(x, y - 2, 9.4, 3.6, dk); oval(x - 0.6, y - 2.6, 8.8, 3, lt); dome(6.4, 3.4, dk, 3.1, 6.3); dome(5.8, 3.8, lt, 3.1, 6.3); }
}
