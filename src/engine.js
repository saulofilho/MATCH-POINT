// The match: ball, players, rules. No drawing in here, so node can test it.
export const COURT = { W: 4.115, L: 11.885, S: 6.4, POST: 6.3 };
export const DT = 1 / 120;
const G = 9.81, R = 0.034;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const netHeight = x => 0.914 + 0.156 * Math.min(1, Math.abs(x) / COURT.POST);

// err: how far shots stray. aim: how often the free side is found. serve: m/s.
export const LEVELS = {
  club:     { name: 'Club',     speed: 4.0, react: 0.36, err: 1.9, aim: 0.6, pace: 0.90, serve: 20 },
  pro:      { name: 'Pro',      speed: 4.6, react: 0.28, err: 1.65, aim: 0.68, pace: 1.04, serve: 25 },
  champion: { name: 'Champion', speed: 5.05, react: 0.22, err: 1.45, aim: 0.8, pace: 1.13, serve: 30 },
};
const HUMAN = { speed: 5.7, react: 0, err: 1.6, aim: 1, pace: 1, serve: 29 };

const BOUNCE = { drive: [0.76, 0.80], smash: [0.70, 0.80], serve: [0.70, 0.78], slice: [0.58, 0.68], drop: [0.55, 0.45], lob: [0.70, 0.62] };

// One step of flight. Returns 'bounce', 'net', 'cord' or null.
export function stepBall(b, dt) {
  const y0 = b.y;
  let ev = null;
  b.vz -= b.g * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (y0 !== 0 && y0 * b.y <= 0 && Math.abs(b.x) < COURT.POST) {
    const over = b.z - netHeight(b.x);
    if (over < -0.01) {
      b.y = Math.sign(y0) * 0.05; b.vy *= -0.07; b.vx *= 0.2; b.vz = Math.min(b.vz, 0) * 0.3;
      b.netted = true; ev = 'net';
    } else if (over < 0.045) {
      b.vy *= 0.5; b.vx *= 0.7; b.vz = 1.3; b.cord = true; ev = 'cord';
    }
  }
  if (b.z < R && b.vz < 0) {
    b.z = R;
    if (b.vz > -0.7) { b.vz = 0; const f = Math.exp(-1.4 * dt); b.vx *= f; b.vy *= f; }
    else {
      const [e, f] = b.bounces ? [0.68, 0.8] : BOUNCE[b.kind], s = b.surface;
      const k = s ? Math.min(0.94, f * s.pace) : f;
      b.vz *= -e * (s ? s.hop : 1); b.vx *= k; b.vy *= k; b.g = G; b.bounces++; ev = 'bounce';
    }
  }
  return ev;
}

// Velocity that lands the ball on (tx, ty); the arc rises until it clears the net.
export function launch(from, tx, ty, speed, g, clear) {
  const dx = tx - from.x, dy = ty - from.y;
  let T = Math.hypot(dx, dy) / speed, vz = 0;
  for (let i = 0; i < 90; i++) {
    vz = (R - from.z + 0.5 * g * T * T) / T;
    const tn = -from.y / (dy / T);
    if (tn <= 0 || tn > T) break;
    if (from.z + vz * tn - 0.5 * g * tn * tn > netHeight(from.x + dx * tn / T) + clear) break;
    T *= 1.025;
  }
  return { vx: dx / T, vy: dy / T, vz, g };
}

class Player {
  constructor(i, brain) {
    this.i = i; this.fwd = i === 0 ? 1 : -1; this.right = this.fwd; this.arm = this.fwd;   // arm: the side of the racket
    this.brain = brain; this.human = brain === 'human';
    this.k = this.human ? HUMAN : LEVELS[brain];
    this.x = 0; this.y = -this.fwd * 12.3; this.vx = this.vy = 0;
    this.input = { mx: 0, my: 0, press: null };
    this.armed = null; this.armT = 0;
    this.contact = null;     // where the ball will cross the hitting plane
    this.swing = null;       // the last hit, for the drawing
    this.spot = null; this.wait = 0; this.stride = 0; this.helper = false;
  }
}

export class Match {
  constructor({ brains = ['human', 'pro'], games = 3, sets = 1, rng = Math.random, first = 0, help = false, surface = null, hands = [] } = {}) {
    this.surface = surface; this.rng = rng; this.gamesTo = games; this.setsTo = sets;
    this.p = brains.map((b, i) => new Player(i, b));
    this.p.forEach((p, i) => { if (hands[i] === 'left') p.arm = -p.fwd; });
    if (help) this.p.forEach(p => p.helper = p.human);
    this.points = [0, 0]; this.games = [0, 0]; this.sets = [0, 0]; this.history = [];
    this.server = first; this.tie = false; this.tieFirst = 0;
    this.fault = 0; this.events = []; this.winner = null; this.time = 0;
    this.stats = [0, 1].map(() => ({ aces: 0, doubles: 0, winners: 0, errors: 0, points: 0 }));
    this.longest = 0;
    this.setup();
  }
  gauss() { return Math.sqrt(-2 * Math.log(1 - this.rng())) * Math.cos(6.2832 * this.rng()); }
  emit(type, o = {}) { this.events.push({ type, ...o }); }

  setup() {
    const s = this.p[this.server], r = this.p[1 - this.server];
    this.side = (this.points[0] + this.points[1]) % 2 === 0 ? 1 : -1;   // 1: right of the server
    this.phase = 'ready'; this.t = 0; this.rally = 0; this.touched = false;
    s.goal = [s.right * this.side * 1.0, -s.fwd * 12.15];
    r.goal = [-s.right * this.side * 3.5, -r.fwd * 12.7];
    for (const p of this.p) { p.armed = null; p.contact = null; p.spot = null; p.input.press = null; }
    this.ball = { x: s.x, y: s.y, z: 1, vx: 0, vy: 0, vz: 0, g: G, kind: 'serve', bounces: 0, hitter: this.server, held: true, surface: this.surface };
  }

  // Score as it is said: '40', 'Ad'.
  pointText(i) {
    const a = this.points[i], b = this.points[1 - i];
    if (this.tie) return String(a);
    if (a >= 3 && b >= 3) return a > b ? 'Ad' : '40';
    return ['0', '15', '30', '40'][Math.min(a, 3)];
  }

  award(w, call, kind) {
    if (this.phase === 'over') return;
    this.phase = 'over'; this.t = 0; this.dead = true;
    const st = this.stats;
    st[w].points++;
    if (kind === 'ace') st[w].aces++;
    if (kind === 'double') st[1 - w].doubles++;
    if (kind === 'winner') st[w].winners++;
    if (kind === 'error') st[1 - w].errors++;
    this.longest = Math.max(this.longest, this.rally);
    this.fault = 0; this.points[w]++;
    this.emit('point', { winner: w, call, kind, rally: this.rally });
    const [a, b] = [this.points[w], this.points[1 - w]];
    if (a >= (this.tie ? 7 : 4) && a - b >= 2) this.winGame(w);
    else if (this.tie && (a + b) % 2 === 1) this.server = 1 - this.server;
  }
  winGame(w) {
    const g = this.games, wasTie = this.tie;
    g[w]++; this.points = [0, 0];
    this.server = wasTie ? 1 - this.tieFirst : 1 - this.server;
    this.tie = false;
    this.emit('game', { winner: w });
    const lead = g[w] - g[1 - w], N = this.gamesTo;
    if (wasTie || (g[w] >= N && (lead >= 2 || N === 3))) {
      this.history.push([...g]); this.sets[w]++;
      if (this.sets[w] >= this.setsTo) { this.winner = w; this.emit('match', { winner: w }); }
      else this.emit('set', { winner: w });
      this.nextSet = true;
    } else if (N > 3 && g[0] === N && g[1] === N) { this.tie = true; this.tieFirst = this.server; }
  }

  step() {
    const dt = DT; this.time += dt; this.t += dt;
    const s = this.p[this.server], b = this.ball;
    if (this.phase === 'ready') {
      b.x = s.x + s.arm * 0.35; b.y = s.y + s.fwd * 0.4; b.z = 1.05;
      const set = this.p.every(p => Math.hypot(p.goal[0] - p.x, p.goal[1] - p.y) < 0.15);
      const go = s.human ? s.input.press : set && this.t > 1.3;
      if (go && set) {
        this.phase = 'toss'; this.t = 0; s.input.press = null;
        b.held = false; b.z = 1.7; b.vz = 6.1; b.g = G; b.vx = 0; b.vy = s.fwd * 0.12;
        this.aiToss = 0.92 + this.gauss() * 0.04; this.emit('toss');
      }
      if (this.t > 0.4 && !set) s.input.press = null;
    } else if (this.phase === 'toss') {
      b.vz -= G * dt; b.z += b.vz * dt; b.y += b.vy * dt;
      if (s.human ? s.input.press && this.t > 0.25 : this.t >= this.aiToss) this.serve(s);
      else if (b.z < 1.1) { this.phase = 'ready'; this.t = 0; b.held = true; }
    } else {
      const ev = stepBall(b, dt);
      if (Math.abs(b.x) > 13) b.vx *= 0.9;
      if (Math.abs(b.y) > 18.5) b.vy *= 0.9;
      if (ev) { this.emit(ev, { v: Math.hypot(b.vx, b.vy, b.vz) }); if (this.phase === 'rally') this.judge(ev); }
      if (this.phase === 'fault' && this.t > 1.1) this.setup();
      if (this.phase === 'over' && this.t > 2.3 && this.winner === null) {
        if (this.nextSet) { this.games = [0, 0]; this.nextSet = false; }
        this.setup();
      }
    }
    for (const p of this.p) this.move(p, dt);
    for (const p of this.p) p.input.press = null;
  }

  judge(ev) {
    const b = this.ball, h = b.hitter, me = this.p[h];
    if (ev !== 'bounce') return;
    if (b.bounces === 1) {
      const far = b.y * me.fwd > 0, ax = Math.abs(b.x), ay = Math.abs(b.y);
      let good = far && ax <= COURT.W + R && ay <= COURT.L + R;
      if (b.serve) good = far && ay <= COURT.S + R && ax <= COURT.W + R && b.x * me.right * this.side <= R;
      this.emit('mark', { x: b.x, y: b.y, good });
      if (b.serve && good && b.cord) { this.phase = 'fault'; this.t = 0; this.emit('call', { text: 'Let' }); return; }
      if (good) return;
      if (b.serve) {
        if (this.fault) this.award(1 - h, 'Double fault', 'double');
        else { this.fault = 1; this.phase = 'fault'; this.t = 0; this.emit('call', { text: 'Fault' }); }
      } else this.award(1 - h, b.netted || !far ? 'Net' : 'Out', 'error');
    } else if (b.serve) this.award(h, 'Ace', 'ace');
    else this.award(h, 'Winner', 'winner');
  }

  hitBall(p, v, kind, serve = false) {
    const b = this.ball;
    Object.assign(b, v, { kind, serve, bounces: 0, hitter: p.i, netted: false, cord: false, held: false });
    this.rally++; this.hitT = this.t;
    p.armed = null; p.contact = null; p.spot = null;
    const o = this.p[1 - p.i];
    o.armed = o.human ? null : 'drive'; o.armT = 0; o.wait = o.k.react * (0.7 + 0.6 * this.rng()); o.spot = null; o.leave = null;
    this.emit('hit', { by: p.i, kind, v: Math.hypot(v.vx, v.vy) });
  }

  serve(p) {
    const b = this.ball, q = clamp(1 - Math.abs(this.t - 0.92) / 0.4, 0, 1);
    let ax = p.input.mx, second = this.fault;
    if (!p.human) ax = [-1, 0, 1][Math.floor(this.rng() * 3)] * (second ? 0.4 : 0.9);
    const box = -p.right * this.side;                       // sign of x in the target box
    const x = box * clamp(2.05 + ax * box * 1.6, 0.42, 3.72);
    const sp = p.k.serve * (0.62 + 0.38 * q) * (second ? 0.8 : 1);
    const e = p.k.err * (second ? 0.55 : 1) * (1.25 - 0.5 * q);
    const y = p.fwd * (second ? 5.0 : 5.5);
    const v = launch(b, x + this.gauss() * 0.28 * e, y + this.gauss() * 0.42 * e, sp, second ? 15 : 11, 0.1);
    v.vz += this.gauss() * 0.1 * e;
    p.swing = { kind: 'serve', t: this.time, s: 0.2, z: b.z };
    this.phase = 'rally'; this.t = 0; this.rally = 0;
    this.hitBall(p, v, 'serve', true);
  }

  strike(p) {
    const b = this.ball, o = this.p[1 - p.i], k = p.k, volley = b.bounces === 0;
    const s = (b.x - p.x) * p.arm, run = clamp(Math.hypot(p.vx, p.vy) / 6.5, 0, 1);
    const stretch = clamp((Math.abs(s) - 1.05) / 0.8, 0, 1), incoming = Math.hypot(b.vx, b.vy);
    let kind = p.armed, ax, ay, c = clamp(p.armT / 0.75, 0, 1);
    if (p.human) { ax = p.input.mx; ay = p.input.my * p.fwd; }
    else {
      const open = Math.abs(o.x) > 0.6 ? -Math.sign(o.x) : (this.rng() < 0.5 ? 1 : -1);
      ax = this.rng() < k.aim ? open * (0.55 + 0.45 * this.rng()) : (this.rng() * 2 - 1) * 0.8;
      ay = this.rng() * 1.2 - 0.3; c = 0.35 + 0.65 * this.rng();
      const near = Math.abs(o.y) < 6, r = this.rng();
      if (stretch > 0.5 && r < 0.45) kind = r < 0.25 ? 'lob' : 'slice';
      else if (near && r < 0.3) kind = 'lob';
      else if (r < 0.14) kind = 'slice';
      else if (r < 0.17 && Math.abs(p.y) < 10) { kind = 'slice'; ay = -1; }
      else kind = 'drive';
    }
    let sp, g = G * 1.45, ty = 8.7 + ay * 1.75, clear = 0.22;
    if (kind === 'drive' && b.z > 1.85) { kind = 'smash'; sp = 27 + 5 * c; g = G * 1.2; ty = 8 + ay * 2; clear = 0.1; }
    else if (kind === 'lob') { sp = Math.hypot(b.x, 10.2 + Math.abs(b.y)) / 1.75; g = G; ty = 9.7 + ay * 0.9; clear = 1.5; }
    else if (kind === 'slice') {
      if (ay < -0.5) { kind = 'drop'; sp = 10; g = G; ty = 2.6; clear = 0.25; }
      else { sp = 13.5 + 3 * c; g = G * 0.8; ty += 0.2; clear = 0.15; }
    } else { kind = 'drive'; sp = volley ? 17 + 4 * c : 16.5 + 7.5 * c; if (volley) { ty -= 1; g = G * 1.1; } }
    sp *= k.pace * (1 - 0.28 * stretch);
    const e = k.err * (1 + 1.5 * stretch + 0.6 * run + clamp((incoming - 17) / 14, 0, 1) + (kind === 'smash' ? 0.2 : 0));
    const v = launch(b, ax * 3.35 + this.gauss() * 0.27 * e, p.fwd * ty + this.gauss() * 0.5 * e, sp, g, clear);
    v.vz += this.gauss() * 0.13 * e;
    p.swing = { kind, t: this.time, s, z: b.z, back: s < -0.1, stretch };
    if (kind === 'smash') p.swing.kind = 'serve';
    if (!p.human) p.rush = Math.abs(p.y) < 9 || (this.rng() < 0.08 && ty > 9);
    this.touched = true;
    this.hitBall(p, v, kind);
  }

  // Follows a copy of the ball: when does it cross this player's hitting plane?
  look(p) {
    const b = { ...this.ball }, plane = p.y + p.fwd * 0.45;
    if (this.phase !== 'rally' || b.hitter === p.i || b.netted) return null;
    if ((b.y - plane) * p.fwd < -0.02) return null;
    for (let t = DT; t < 3; t += DT) {
      stepBall(b, DT);
      if (b.bounces > 1 || b.netted) return null;
      if ((b.y - plane) * p.fwd <= 0) return { t, x: b.x, z: b.z, bounced: b.bounces > 0 };
    }
    return null;
  }

  // The best place to meet the ball, and whether it is going out.
  plan(p) {
    const b = { ...this.ball }, vol = !b.serve && Math.abs(p.y) < 8.5;
    let best = null, score = 1e9, land = null;
    for (let t = DT, n = 0; t < 4; t += DT, n++) {
      const ev = stepBall(b, DT);
      if (b.netted) break;
      if (ev === 'bounce' && b.bounces === 1) land = [b.x, b.y];
      if (b.bounces > 1) break;
      if (n % 4 || b.y * p.fwd > -1.3) continue;
      if (b.bounces === 0 && !vol) continue;
      if (b.z < 0.25 || b.z > 2.4) continue;
      let s = (b.x - p.x) * p.arm;
      s = s > -0.3 ? 0.9 : -0.85;
      const x = b.x - s * p.arm, y = b.y - p.fwd * 0.45;
      if (Math.abs(y) > 17.2) continue;
      const need = Math.hypot(x - p.x, y - p.y) / p.k.speed + 0.12;
      const v = Math.abs(b.z - 1.05) * 0.9 + Math.max(0, need - t) * 6 + t * 0.35;
      if (v < score) { score = v; best = { x, y, t, bx: b.x, by: b.y, bz: b.z }; }
    }
    if (land && best) best.out = Math.max(Math.abs(land[0]) - COURT.W, Math.abs(land[1]) - COURT.L);
    return best;
  }

  move(p, dt) {
    const b = this.ball, k = p.k, incoming = this.phase === 'rally' && b.hitter !== p.i;
    let tx = 0, ty = 0;                                    // wanted velocity
    const toward = (x, y, v) => {
      const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
      if (d > 0.04) { const w = Math.min(v, d * 7); tx = dx / d * w; ty = dy / d * w; }
      return d;
    };
    p.contact = null;
    if (this.phase === 'ready' || this.phase === 'toss' || this.phase === 'fault') {
      if (this.phase !== 'fault') toward(p.goal[0], p.goal[1], 4.2);
      if (p.human && p.i !== this.server && this.phase === 'toss') p.goal = [clamp(p.x + p.input.mx * 0.8, -5, 5), clamp(p.y + p.input.my * 0.8, ...this.reachY(p))];
    } else if (this.phase === 'over') {
      if (this.t < 0.5) { tx = p.vx * 0.9; ty = p.vy * 0.9; }
    } else {
      if (incoming) {
        p.contact = this.look(p);
        if (p.human && p.input.press) { if (!p.armed) p.armT = 0; p.armed = p.input.press; }
        if (p.armed) p.armT += dt;
        if (!p.spot || (this.t * 120 | 0) % 14 === 0) p.spot = this.plan(p);
      }
      const c = p.contact, s = c ? (c.x - p.x) * p.arm : 9;
      const planted = p.armed && c && c.t < 0.42 && Math.abs(s) < 2.1;
      const stick = Math.hypot(p.input.mx, p.input.my);
      if (p.human) {
        if (planted) {
          const want = s > -0.1 ? 0.9 : -0.85;
          tx = clamp((s - want) * p.arm * 9, -3.4, 3.4);
        } else if (stick > 0.1) { const n = Math.max(1, stick); tx = p.input.mx / n * k.speed; ty = p.input.my / n * k.speed; }
        else if (p.helper && incoming && p.spot) { if (this.t - this.hitT > 0.4) toward(p.spot.x, p.spot.y, 2.3); }
        else if (p.helper && !incoming) toward(0, -p.fwd * 12.2, 3);
      } else if (incoming) {
        p.wait -= dt;
        if (p.wait <= 0 && p.spot) {
          if (!p.leave) p.leave = p.spot.out > 0.12 + this.rng() * 0.6 / k.aim * 0.5 ? 'yes' : 'no';
          if (p.leave === 'yes' && !b.serve) p.armed = null;
          toward(p.spot.x, p.spot.y, k.speed);
        }
      } else toward(p.rush ? 0 : -this.p[1 - p.i].x * -0.12, -p.fwd * (p.rush ? 3.2 : 12.4), k.speed * 0.72);
      // Hit it.
      if (p.armed && c && c.t <= DT * 1.5 && Math.abs(s) < 1.95 && c.z < 2.8 && (!b.serve || c.bounced)) {
        stepBall(b, 0); this.strike(p);
      }
    }
    const a = 34 * dt, dx = tx - p.vx, dy = ty - p.vy, d = Math.hypot(dx, dy);
    if (d > a) { p.vx += dx / d * a; p.vy += dy / d * a; } else { p.vx = tx; p.vy = ty; }
    p.x = clamp(p.x + p.vx * dt, -7.4, 7.4);
    p.y = clamp(p.y + p.vy * dt, ...this.reachY(p));
    p.stride += Math.hypot(p.vx, p.vy) * dt;
  }
  reachY(p) { return p.fwd > 0 ? [-16.6, -1.1] : [1.1, 16.6]; }
}
