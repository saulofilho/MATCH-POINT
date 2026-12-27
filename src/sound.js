// All sound is made here: strings, court, net and the people in the garden.
let ac = null, out, noise, bed;
export let muted = false;
export function mute(v) { muted = v; if (out) out.gain.setTargetAtTime(v ? 0 : 0.8, ac.currentTime, 0.02); }
export function wake() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.8; out.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = src(), f = filt('bandpass', 480, 0.6); bed = ac.createGain(); bed.gain.value = 0.012;
  s.loop = true; s.connect(f).connect(bed).connect(out); s.start();
}
const src = () => { const s = ac.createBufferSource(); s.buffer = noise; return s; };
const filt = (type, freq, q) => { const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; };
function burst(freq, q, vol, len, pan = 0, t = ac.currentTime) {
  const s = src(), f = filt('bandpass', freq, q), g = ac.createGain(), p = ac.createStereoPanner();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0004, t + len); p.pan.value = pan;
  s.connect(f).connect(g).connect(p).connect(out); s.start(t, Math.random() * 2, len + 0.05);
}
function thud(f0, f1, vol, len, pan = 0) {
  const o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner(), t = ac.currentTime;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len * 0.6);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0004, t + len); p.pan.value = pan;
  o.connect(g).connect(p).connect(out); o.start(t); o.stop(t + len);
}
const vary = v => v * (0.94 + Math.random() * 0.12);
export function hit(kind, v, pan) {
  if (!ac) return; const p = Math.min(1, v / 28), soft = kind === 'slice' || kind === 'drop' || kind === 'lob';
  thud(vary(soft ? 250 : 330 + p * 90), 130, 0.28 + p * 0.3, 0.11, pan);
  burst(vary(soft ? 1500 : 1900 + p * 700), 1.4, 0.2 + p * 0.5, soft ? 0.07 : 0.05, pan);
}
export function bounce(v, pan) { if (ac) { thud(vary(170), 80, Math.min(0.4, v * 0.018), 0.08, pan); burst(vary(700), 1, Math.min(0.12, v * 0.006), 0.04, pan); } }
export function net() { if (ac) { burst(320, 0.8, 0.5, 0.18); burst(1200, 1, 0.12, 0.1); } }
export function clap(size) {                     // size 0..1
  if (!ac) return; const t = ac.currentTime, len = 1 + size * 2;
  for (let i = 0; i < 40 + size * 260; i++) { const k = Math.random(); burst(900 + Math.random() * 1500, 2.2, 0.03 + 0.05 * Math.random() * (0.5 + size), 0.03, Math.random() * 1.6 - 0.8, t + 0.05 + k * k * len); }
  bed.gain.setTargetAtTime(0.02 + size * 0.09, t, 0.12); bed.gain.setTargetAtTime(0.012, t + len * 0.5, 0.6);
}
export function gasp() { if (ac) { const t = ac.currentTime; bed.gain.setTargetAtTime(0.07, t, 0.05); bed.gain.setTargetAtTime(0.012, t + 0.3, 0.3); } }
