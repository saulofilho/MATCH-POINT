// Keyboard, mouse, touch and gamepad, all reduced to { mx, my, press }.
import { unproject } from './project.js';
const held = new Set();
export const pointer = { on: false, x: 0, y: 0 };      // on the court, in metres
let stick = null, last = 'keys', padWas = [];
const queue = [null, null];
const SOLO = { KeyX: 'drive', Space: 'drive', KeyK: 'drive', KeyZ: 'slice', KeyJ: 'slice', KeyC: 'lob', KeyL: 'lob' };
const DUO = { KeyF: [0, 'drive'], KeyG: [0, 'slice'], KeyH: [0, 'lob'], Comma: [1, 'drive'], Period: [1, 'slice'], Slash: [1, 'lob'] };

export function listen(view, { toWorld, playing, duo, onKey }) {
  addEventListener('keydown', e => {
    if (e.target.matches?.('input')) return;                // typing a name
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (!e.repeat && onKey(e)) return;
    if (!playing()) return;
    if (/^(Arrow|Key|Space|Comma|Period|Slash)/.test(e.code)) e.preventDefault();
    if (e.repeat) return;
    held.add(e.code); last = 'keys'; pointer.on = false;
    if (duo()) { const d = DUO[e.code]; if (d) queue[d[0]] = d[1]; } else if (SOLO[e.code]) queue[0] = SOLO[e.code];
  });
  addEventListener('keyup', e => held.delete(e.code));
  addEventListener('blur', () => held.clear());
  view.addEventListener('contextmenu', e => e.preventDefault());
  view.addEventListener('pointerdown', e => {
    if (!playing()) return;
    if (e.pointerType === 'mouse') { queue[0] = e.shiftKey || e.button === 1 ? 'lob' : e.button === 2 ? 'slice' : 'drive'; e.preventDefault(); }
    else { stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 }; last = 'touch'; view.setPointerCapture(e.pointerId); }
  });
  view.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { if (Math.hypot(e.movementX, e.movementY) < 1) return; last = 'mouse'; pointer.on = true; [pointer.x, pointer.y] = toWorld(e.clientX, e.clientY); }
    else if (stick && e.pointerId === stick.id) { stick.dx = e.clientX - stick.x0; stick.dy = e.clientY - stick.y0; }
  });
  const up = e => { if (stick && e.pointerId === stick.id) stick = null; };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
}
export const tap = kind => { queue[0] = kind; };
export const clear = () => { queue[0] = queue[1] = null; held.clear(); stick = null; };

const axis = (l, r, d, u) => [(held.has(r) ? 1 : 0) - (held.has(l) ? 1 : 0), (held.has(u) ? 1 : 0) - (held.has(d) ? 1 : 0)];
// Screen direction to court direction, for sticks that point where the thumb points.
const screenDir = (dx, dy, full) => { const n = Math.hypot(dx, dy); if (n < full * 0.18) return [0, 0]; const [x, y] = unproject(dx, dy), l = Math.hypot(x, y), k = Math.min(1, n / full); return [x / l * k, y / l * k]; };

export function read(match, duo) {
  const pads = [...(navigator.getGamepads?.() || [])].filter(Boolean);
  for (let i = 0; i < (duo ? 2 : 1); i++) {
    const p = match.p[i], arrows = axis('ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'), wasd = axis('KeyA', 'KeyD', 'KeyS', 'KeyW');
    let m = duo ? (i ? arrows : wasd) : [Math.sign(arrows[0] + wasd[0]), Math.sign(arrows[1] + wasd[1])];
    if (i === 0 && !duo) {
      if (last === 'mouse' && pointer.on) { const dx = pointer.x - p.x, dy = pointer.y - p.y, d = Math.hypot(dx, dy); m = d < 0.25 ? [0, 0] : [dx / Math.max(d, 1.1), dy / Math.max(d, 1.1)]; }
      if (stick) m = screenDir(stick.dx, stick.dy, 46);
    }
    const g = pads[i];
    if (g) {
      const s = screenDir(g.axes[0] || 0, g.axes[1] || 0, 0.95); if (s[0] || s[1]) m = s;
      const b = [0, 2, 3, 1].map(k => g.buttons[k]?.pressed), w = padWas[i] || [];
      if (b[0] && !w[0]) queue[i] = 'drive'; if (b[1] && !w[1]) queue[i] = 'slice'; if ((b[2] && !w[2]) || (b[3] && !w[3])) queue[i] = 'lob';
      padWas[i] = b;
    }
    p.input.mx = m[0]; p.input.my = m[1];
    if (queue[i]) { p.input.press = queue[i]; queue[i] = null; }
  }
}
