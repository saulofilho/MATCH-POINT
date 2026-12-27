import { Match, DT, LEVELS, netHeight } from './engine.js';
import { sx, sy, shx, shy, unproject } from './project.js';
import { paint, crowd, people, WORLD } from './garden.js';
import { COURTS } from './courts.js';
import { draw as figure } from './figure.js';
import { tidy, dress, surprise, FIRST, ROWS, STYLES } from './looks.js';
import * as sound from './sound.js';
import * as input from './input.js';

const $ = s => document.querySelector(s), view = $('#view'), c = view.getContext('2d', { alpha: false });
const store = { get: () => { try { return JSON.parse(localStorage.getItem('match-point')) || {}; } catch { return {}; } }, set: v => { try { localStorage.setItem('match-point', JSON.stringify(v)); } catch { /* private window */ } } };
const opt = { players: 1, level: 'club', court: 'garden', length: 'short', mute: false, ...store.get() };
if (!COURTS[opt.court]) opt.court = 'garden';
const court = () => COURTS[opt.court];
opt.looks = [0, 1].map(i => tidy(opt.looks?.[i], i));
let KIT = opt.looks.map(dress), who = 0;
// The computer always wears the black shirt; a second person wears what they chose.
const kits = () => { KIT = [dress(opt.looks[0]), dress(opt.players === 2 ? opt.looks[1] : FIRST[1])]; };
const hands = two => [opt.looks[0].hand, two ? opt.looks[1].hand : 'right'];
const menu = () => mode === 'title' || mode === 'looks';
const LENGTH = { short: ['First to 3 games', 3, 1], set: ['One set', 6, 1], full: ['Best of three sets', 6, 2] };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

let scene, folk, sprites, cam = { x: 0, y: 0, w: 1600, h: 900, s: 1, follow: false };
let mode = 'title', match = demo(), call = null, cheer = 0, marks = [], trail = [], acc = 0, then = 0, clock = 0;

function demo() { return new Match({ brains: ['pro', 'pro'], games: 6, surface: court(), hands: hands(opt.players === 2) }); }

function resize() {
  const W = innerWidth, H = innerHeight, a = W / H, dpr = Math.min(2, devicePixelRatio || 1);
  let h = a >= 1.6 ? 930 : Math.min(1400, 1488 / a);
  if (h * a > 2150) h = 2150 / a;
  cam.w = h * a; cam.h = h; cam.s = H * dpr / h; cam.follow = cam.w < 1330;
  cam.y = -380 - (h - 930) * 0.3; cam.x = cam.follow ? -700 : -cam.w / 2;
  view.width = W * dpr; view.height = H * dpr;
  document.body.classList.toggle('narrow', cam.follow);
  const s = Math.min(2.4, Math.max(1, Math.ceil(cam.s * 4) / 4));
  if (!scene || scene.k !== s || scene.court !== opt.court) {
    scene = paint(s, court()); scene.k = s; scene.court = opt.court; sprites = people(s, court());
    document.documentElement.style.setProperty('--court', court().ui);
    document.documentElement.style.setProperty('--ground', court().ground[0]);
  }
}
const toWorld = (px, py) => unproject(cam.x + px / innerWidth * cam.w, cam.y + py / innerHeight * cam.h);

// Text painted on the grass, along the far sideline.
function lawn(text, x, y, size, { align = 'left', alpha = 0.93, weight = 700, max } = {}) {
  c.save(); c.transform(0.265, -0.134, 0.425 * 0.9, 0.185 * 0.9, sx(x, y), sy(x, y));
  c.font = `${weight} ${size * 100}px Barlow, sans-serif`; c.textAlign = align; c.textBaseline = 'alphabetic';
  c.globalAlpha = alpha; c.fillStyle = court().text; c.fillText(text, 0, 0, max); c.restore();
}
const names = () => { const [a, b] = opt.looks.map(l => l.name.trim()); return opt.players === 2 ? [a || 'White', b || 'Black'] : [a || 'You', LEVELS[opt.level].name]; };
const safe = t => t.replace(/[&<>"]/g, m => `&#${m.charCodeAt(0)};`);

function score() {
  if (menu()) { lawn('MATCH POINT', -7.0, -13.6, 3.7); return; }
  const n = names();
  if (cam.follow) return;                                 // narrow screens have the bar
  for (const i of [1, 0]) {
    const x = i ? -9.2 : -7.1;
    lawn(n[i], x, -13.6, 2, { max: 800 });
    let y = -4.4;
    for (const h of match.history) { lawn(String(h[i]), x, y, 2, { align: 'center', alpha: 0.5 }); y += 2; }
    if (!match.nextSet || match.winner === null) if (!match.nextSet) lawn(String(match.games[i]), x, y, 2, { align: 'center' });
    y += 3.2;
    if (match.winner === null) lawn(match.pointText(i), x, y, 2, { align: 'center' });
    if (match.server === i && match.winner === null) { c.fillStyle = '#d9e021'; c.beginPath(); c.ellipse(sx(x - 0.55, -14.5), sy(x - 0.55, -14.5), 7, 4.6, 0, 0, 7); c.fill(); }
  }
  if (call) lawn(call.text, -7.1, 14.2, 3.1, { align: 'right', alpha: Math.min(0.96, call.t * 3) });
}

function net() {
  const at = (x, z) => [sx(x, 0), sy(x, 0, z)];
  c.beginPath(); for (let x = -6.3; x <= 6.31; x += 0.7) c.lineTo(...at(x, netHeight(x))); c.lineTo(...at(6.3, 0.02)); c.lineTo(...at(-6.3, 0.02)); c.closePath();
  c.fillStyle = 'rgba(3,6,22,.42)'; c.fill();
  c.strokeStyle = 'rgba(2,3,10,.92)'; c.lineWidth = 1; c.beginPath();
  for (let x = -6.3; x <= 6.3; x += 0.125) { c.moveTo(...at(x, 0)); c.lineTo(...at(x, netHeight(x))); }
  for (let k = 0; k < 9; k++) { c.moveTo(...at(-6.3, 1.07 * k / 9)); c.lineTo(...at(0, 0.914 * k / 9)); c.lineTo(...at(6.3, 1.07 * k / 9)); }
  c.stroke();
  c.lineCap = 'butt'; c.strokeStyle = '#0c1a10'; c.lineWidth = 5;
  for (const x of [-6.32, 6.32]) { c.beginPath(); c.moveTo(...at(x, 0)); c.lineTo(...at(x, 1.1)); c.stroke(); }
  c.strokeStyle = '#d9d5da'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(...at(0, 0)); c.lineTo(...at(0, 0.914)); c.stroke();
  c.strokeStyle = '#9d9cb0'; c.lineWidth = 6; c.beginPath(); c.moveTo(...at(-6.32, 1.05)); c.lineTo(...at(0, 0.9)); c.lineTo(...at(6.32, 1.05)); c.stroke();
  c.strokeStyle = '#efecee'; c.lineWidth = 4.4; c.beginPath(); c.moveTo(...at(-6.32, 1.07)); c.lineTo(...at(0, 0.92)); c.lineTo(...at(6.32, 1.07)); c.stroke();
}

function ballShadow() {
  const b = match.ball; if (b.held) return;
  c.fillStyle = 'rgba(3,4,14,.9)'; c.beginPath(); c.ellipse(shx(b.x, b.y, b.z), shy(b.x, b.y, b.z) + 1, 5, 2.8, 0, 0, 7); c.fill();
}
function ball() {
  const b = match.ball, x = sx(b.x, b.y), y = sy(b.x, b.y, b.z) - 3;
  if (trail.length > 1 && !still) for (let i = 1; i < trail.length; i++) {
    c.strokeStyle = `rgba(217,224,33,${0.32 * i / trail.length})`; c.lineWidth = 7 * i / trail.length; c.lineCap = 'round';
    c.beginPath(); c.moveTo(...trail[i - 1]); c.lineTo(...trail[i]); c.stroke();
  }
  c.fillStyle = '#8a9014'; c.beginPath(); c.arc(x, y, 5.2, 0, 7); c.fill();
  c.fillStyle = '#dbe422'; c.beginPath(); c.arc(x - 0.8, y - 0.8, 4.3, 0, 7); c.fill();
}

// Where the ball can be met: a painted ring that turns yellow once you are set.
function ring() {
  if (mode !== 'play' || opt.level === 'champion' && opt.players === 1) return;
  for (const p of match.p) {
    if (!p.human || match.phase !== 'rally' || match.ball.hitter === p.i || !p.spot) continue;
    const x = sx(p.spot.bx, p.spot.by), y = sy(p.spot.bx, p.spot.by);
    c.strokeStyle = p.armed ? '#dbe422' : 'rgba(236,233,240,.8)'; c.lineWidth = p.armed ? 2 + 3 * Math.min(1, p.armT / 0.75) : 2;
    c.beginPath(); c.ellipse(x, y, 21, 10.5, 0, 0, 7); c.stroke();
  }
}

function render() {
  const b = match.ball;
  if (cam.follow) {
    const want = Math.max(-690, Math.min(690 - cam.w, sx(b.x, b.y) * 0.45 + sx(match.p[0].x, match.p[0].y) * 0.55 - cam.w * 0.44));
    cam.x += ((menu() ? -700 : want) - cam.x) * 0.07;
  }
  const k = scene.k;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(scene, (cam.x - WORLD.x0) * k, (cam.y - WORLD.y0) * k, cam.w * k, cam.h * k, 0, 0, view.width, view.height);
  c.setTransform(cam.s, 0, 0, cam.s, -cam.x * cam.s, -cam.y * cam.s);
  score();
  for (const m of marks) { c.fillStyle = `rgba(${court().mark},${0.5 * m.t / 6})`; c.beginPath(); c.ellipse(sx(m.x, m.y), sy(m.x, m.y), 6, 3, -0.4, 0, 7); c.fill(); }
  ring();
  for (const p of match.p) figure(c, p, match, KIT[p.i], true);
  ballShadow();
  const [me, op] = match.p, depth = o => 18.5 * o.x - 13.4 * o.y, far = b.y > 0;
  const pair = (p, has) => { const behind = has && depth(b) < depth(p); if (behind) ball(); figure(c, p, match, KIT[p.i], false); if (has && !behind) ball(); };
  pair(op, far); net(); pair(me, !far);
  // The people.
  const bx = sx(b.x, b.y), lift = cheer > 0.02 && !still;
  for (const f of folk) {
    if (f.y - 40 > cam.y + cam.h) break;
    if (f.x < cam.x - 30 || f.x > cam.x + cam.w + 30) continue;
    const up = lift && f.keen > 0.25 ? Math.abs(Math.sin(clock * (7 + f.ph * 3) + f.ph * 6)) * cheer * 9 * f.keen : 0;
    const turn = Math.max(-1, Math.min(1, (bx - f.x) / 320)) * 2.4;
    c.drawImage(sprites.body[f.shirt], f.x - 13 * f.w, f.y - up, 26 * f.w, 30);
    c.drawImage(sprites.head[f.head], f.x - 8 + turn, f.y - 11 - up * 1.15, 16, 18);
    if (court().dark && f.ph > 0.86) { c.fillStyle = `rgba(255,214,120,${0.75 + 0.25 * Math.sin(clock * 2 + f.x)})`; c.beginPath(); c.arc(f.x + 9, f.y + 3 - up * 1.4, 2.2, 0, 7); c.fill(); }
  }
}

function events() {
  for (const e of match.events.splice(0)) {
    const pan = Math.max(-0.8, Math.min(0.8, sx(match.ball.x, match.ball.y) / 700)), loud = !menu();
    if (e.type === 'hit') { trail = []; if (loud) sound.hit(e.kind, e.v, pan); }
    if (e.type === 'bounce' && loud) sound.bounce(e.v, pan);
    if ((e.type === 'net' || e.type === 'cord') && loud) { sound.net(); sound.gasp(); }
    if (e.type === 'mark') marks.push({ x: e.x, y: e.y, t: 6 });
    if (e.type === 'call' && loud) { say(e.text); sound.gasp(); }
    if (e.type === 'point') {
      cheer = Math.min(1, 0.3 + e.rally * 0.05 + (e.kind === 'winner' || e.kind === 'ace' ? 0.25 : 0));
      if (loud) { say(e.call); sound.clap(cheer * 0.7); }
    }
    if (e.type === 'game') { cheer = 1; if (loud) { say('Game ' + names()[e.winner]); sound.clap(0.7); } }
    if (e.type === 'set' && loud) say('Set ' + names()[e.winner]);
    if (e.type === 'match') { cheer = 1.4; if (loud) { say(e.winner === 0 && opt.players === 1 ? 'You win' : names()[e.winner] + ' wins'); sound.clap(1); } setTimeout(finish, 2600, match); }
  }
}
function say(text) { call = { text, t: 2 }; $('#live').textContent = text; bar(); }
function bar() {
  const n = names();
  $('#bar').innerHTML = [0, 1].map(i => `<div class="${match.server === i ? 'on' : ''}"><b>${safe(n[i])}</b>${match.history.map(h => `<i>${h[i]}</i>`).join('')}<span>${match.games[i]}</span><span>${match.pointText(i)}</span></div>`).join('') + (call ? `<em>${call.text}</em>` : '');
}

function tick(now) {
  const dt = Math.min(0.05, (now - then) / 1000 || 0); then = now;
  if (mode !== 'pause') {
    acc += dt; clock += dt;
    if (mode === 'play') input.read(match, opt.players === 2);
    while (acc >= DT) { match.step(); acc -= DT; events(); }
    const b = match.ball;
    if (b.held) trail = []; else { trail.push([sx(b.x, b.y), sy(b.x, b.y, b.z) - 3]); if (trail.length > 7) trail.shift(); }
    cheer *= Math.exp(-dt * 0.9);
    marks = marks.filter(m => (m.t -= dt) > 0);
    if (call && (call.t -= dt) <= 0) { call = null; bar(); }
    if (menu() && match.winner !== null) match = demo();
  }
  render(); if (mode === 'looks') preview(); requestAnimationFrame(tick);
}

// The changing room.
function looks() {
  const l = opt.looks[who], two = opt.players === 2;
  const line = ([label, style, colour, list]) => `<div class="pick" role="group" aria-label="${label}"><span>${label}</span><div>${
    style ? `<div class="row">${Object.entries(STYLES[style]).map(([k, t]) => `<button data-look="${style}" data-val="${k}" aria-pressed="${l[style] === k}">${t}</button>`).join('')}</div>` : ''}${
    colour ? `<div class="dots">${Object.entries(list).map(([k, hex]) => `<button class="dot" style="--c:${hex}" data-look="${colour}" data-val="${k}" aria-pressed="${l[colour] === k}" aria-label="${label} ${k}"></button>`).join('')}</div>` : ''}</div></div>`;
  return `<div class="mirror"><canvas id="mirror" role="img" aria-label="Your player, from the front and from behind"></canvas>
    <label>Name <input id="name" maxlength="9" autocomplete="off" spellcheck="false" placeholder="${two ? ['White', 'Black'][who] : 'You'}" value="${safe(l.name)}"></label></div>
    ${two ? `<div class="row" role="group" aria-label="Who to dress">${['Near player', 'Far player'].map((t, i) => `<button data-do="who${i}" aria-pressed="${who === i}">${t}</button>`).join('')}</div>` : ''}
    ${ROWS.map(line).join('')}
    <div class="foot"><button class="go" data-do="done">Done</button><button data-do="random">Surprise me</button><button data-do="reset">Start again</button></div>`;
}
function wear(look) {
  const turned = look.hand !== opt.looks[who].hand;
  look.name = opt.looks[who].name; opt.looks[who] = look; kits(); store.set(opt);
  if (turned) match = demo();
  document.querySelectorAll('#sheet [data-look]').forEach(b => b.setAttribute('aria-pressed', String(look[b.dataset.look]) === b.dataset.val));
}
function preview() {
  const v = $('#mirror'); if (!v) return;
  const d = Math.min(2, devicePixelRatio || 1), W = v.clientWidth, H = v.clientHeight;
  if (v.width !== Math.round(W * d) || v.height !== Math.round(H * d)) { v.width = Math.round(W * d); v.height = Math.round(H * d); }
  const g = v.getContext('2d'), k = H / 122, left = opt.looks[who].hand === 'left' ? -1 : 1;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = court().court; g.fillRect(0, 0, v.width, v.height);
  // Wait, forehand, wait, backhand.
  const t = still ? 0 : clock % 4.8, turn = t % 2.4, back = t > 2.4, kit = dress(opt.looks[who]);
  [-1, 1].forEach((fwd, i) => {
    const arm = fwd * left, s = back ? -0.85 : 0.9, p = { i: 0, x: 0, y: 0, vx: 0, vy: 0, fwd, right: fwd, arm, stride: 0, human: true, armed: 'drive', contact: null, swing: null };
    if (turn > 0.9 && turn < 1.5) p.contact = { t: 1.5 - turn, x: s * arm, z: 1.1 };
    if (turn >= 1.5) p.swing = { kind: 'drive', t: clock - (turn - 1.5), s, z: 1.1, back, stretch: 0 };
    const m = { time: clock, t: 0, phase: 'rally', server: 1 };
    g.setTransform(k * d, 0, 0, k * d, W * d * (i ? 0.7 : 0.27), H * d * 0.88);
    figure(g, p, m, kit, true); figure(g, p, m, kit, false);
  });
}

// Menus.
const pages = {
  title: () => `
    <button class="go" data-do="play">Play</button>
    ${row('players', { 1: 'One player', 2: 'Two players' })}
    ${opt.players === 2 ? '' : row('level', Object.fromEntries(Object.entries(LEVELS).map(([k, v]) => [k, v.name])))}
    ${row('court', Object.fromEntries(Object.entries(COURTS).map(([k, v]) => [k, v.name])))}
    <p class="note">${court().note}</p>
    ${row('length', Object.fromEntries(Object.entries(LENGTH).map(([k, v]) => [k, v[0]])))}
    <p>${help()}</p>
    <button data-do="looks">${opt.players === 2 ? 'Change the players' : 'Change your player'}</button><button data-do="mute">Sound ${opt.mute ? 'off' : 'on'}</button>`,
  looks: () => looks(),
  pause: () => `<h2>Paused</h2><button class="go" data-do="resume">Resume</button><p>${help()}</p>
    <button data-do="mute">Sound ${opt.mute ? 'off' : 'on'}</button><button data-do="title">Leave the match</button>`,
  end: () => { const n = names().map(safe), s = match.stats, r = (t, k) => `<tr><th>${t}</th><td>${s[0][k]}</td><td>${s[1][k]}</td></tr>`;
    return `<h2>${match.winner === 0 && opt.players === 1 ? 'You win' : n[match.winner] + ' wins'} ${match.history.map(h => h[match.winner] + '–' + h[1 - match.winner]).join(', ')}</h2>
    <table><tr><td></td><td>${n[0]}</td><td>${n[1]}</td></tr>${r('Points', 'points')}${r('Aces', 'aces')}${r('Double faults', 'doubles')}${r('Winners', 'winners')}${r('Errors', 'errors')}</table>
    <p>Longest rally: ${match.longest} shots.</p><button class="go" data-do="play">Play again</button><button data-do="title">Back to the garden</button>`; },
};
const row = (key, o) => `<div class="row" role="group" aria-label="${key}">${Object.entries(o).map(([k, t]) => `<button data-set="${key}" data-val="${k}" aria-pressed="${String(opt[key]) === k}">${t}</button>`).join('')}</div>`;
const kb = s => s.split(' ').map(k => `<kbd>${k}</kbd>`).join(' ');
function help() {
  if (matchMedia('(pointer: coarse)').matches) return 'Drag anywhere to run. Tap a shot early and it goes harder. The way you drag as you hit is the way it goes.';
  if (opt.players === 2) return `White: ${kb('W A S D')} to run, ${kb('F')} drive, ${kb('G')} slice, ${kb('H')} lob.<br>Black: arrows to run, ${kb(',')} drive, ${kb('.')} slice, ${kb('/')} lob.`;
  return `Arrows run: up goes to the net. ${kb('X')} drive, ${kb('Z')} slice, ${kb('C')} lob. Press early to hit harder, and hold an arrow to aim.<br>To serve, press ${kb('X')} to toss and again at the top. The mouse works too: point to run, click to hit.`;
}
function show(name) { mode = name === 'end' ? 'end' : name; const s = $('#sheet'); s.className = name; s.innerHTML = pages[name] ? pages[name]() : ''; s.hidden = !pages[name]; document.body.dataset.mode = name; if (pages[name]) s.querySelector('.go').focus({ preventScroll: true }); }
function start() {
  const L = LENGTH[opt.length], two = opt.players === 2;
  match = new Match({ brains: ['human', two ? 'human' : opt.level], games: L[1], sets: L[2], help: !two && opt.level === 'club', surface: court(), hands: hands(two) });
  call = null; marks = []; trail = []; cheer = 0; input.clear(); show('play'); bar(); $('#sheet').blur();
}
function finish(m) { if (m === match && mode === 'play') show('end'); }
function pause() { if (mode === 'play') show('pause'); }
function act(d) {
  if (d === 'play') start();
  if (d === 'resume') { input.clear(); show('play'); }
  if (d === 'title') { match = demo(); call = null; show('title'); }
  if (d === 'looks') { who = 0; show('looks'); }
  if (d === 'done') show('title');
  if (d === 'random') wear(surprise(opt.looks[who]));
  if (d === 'reset') wear({ ...FIRST[who] });
  if (d === 'who0' || d === 'who1') { who = +d[3]; show('looks'); $(`#sheet [data-do=${d}]`).focus({ preventScroll: true }); }
  if (d === 'mute') { opt.mute = !opt.mute; sound.mute(opt.mute); store.set(opt); if (pages[mode]) show(mode); }
}
$('#sheet').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; sound.wake();
  if (b.dataset.do) return act(b.dataset.do);
  if (b.dataset.look) { wear({ ...opt.looks[who], [b.dataset.look]: b.dataset.val }); return; }
  const k = b.dataset.set, v = b.dataset.val; opt[k] = k === 'players' ? +v : v; kits(); store.set(opt); if (k === 'court') { match = demo(); resize(); } show(mode);
  $(`[data-set="${k}"][data-val="${v}"]`).focus({ preventScroll: true });
});
$('#sheet').addEventListener('input', e => { if (e.target.id === 'name') { opt.looks[who].name = e.target.value.slice(0, 9); store.set(opt); } });
$('#sheet').addEventListener('keydown', e => { if (e.target.id === 'name' && e.key === 'Enter') act('done'); });
$('#pause').addEventListener('click', pause);
document.querySelectorAll('#pads button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); sound.wake(); input.tap(b.dataset.shot); }));
input.listen(view, {
  toWorld, playing: () => mode === 'play', duo: () => opt.players === 2,
  onKey: e => {
    sound.wake();
    if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'pause') act('resume'); else if (mode === 'looks' && e.code === 'Escape') act('done'); return true; }
    if (e.code === 'KeyM') { act('mute'); return true; }
    return false;
  },
});
addEventListener('blur', pause); document.addEventListener('visibilitychange', () => document.hidden && pause());
let later; addEventListener('resize', () => { clearTimeout(later); later = setTimeout(resize, 120); });

kits(); sound.mute(opt.mute);
await Promise.all(['700', '500'].map(w => document.fonts.load(`${w} 20px Barlow`))).catch(() => {});
folk = crowd(); resize(); show('title'); document.body.classList.add('ready');
for (let i = 0; i < 700; i++) { match.step(); match.events.length = 0; }
// For tests and pictures: window.mp.run(seconds) jumps ahead.
window.mp = { get match() { return match; }, opt, act, cam, render, dress: k => { opt.court = k; match = demo(); resize(); show('title'); }, tap: input.tap, run: s => { for (let i = 0; i < s * 120; i++) { if (mode === 'play') input.read(match, opt.players === 2); match.step(); events(); marks = marks.filter(m => (m.t -= DT) > 0); if (call && (call.t -= DT) <= 0) call = null; } render(); } };
requestAnimationFrame(tick);
