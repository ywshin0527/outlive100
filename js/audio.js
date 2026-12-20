// OUTLIVE 100 — 효과음 (WebAudio로 직접 합성, 파일 없음)
let ac = null, master = null, enabled = true, ambient = null;

export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination); } catch (e) { ac = null; }
}
export function setSound(on) { enabled = on; if (master) master.gain.value = on ? 0.5 : 0; }
export function soundOn() { return enabled; }

function noiseBuf(len) { const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
let nb = null;
function burst({ dur = 0.1, f = 1000, q = 1, type = 'lowpass', vol = 0.4, decay = dur }) {
  if (!ac || !enabled) return;
  nb ||= noiseBuf(1);
  const s = ac.createBufferSource(); s.buffer = nb;
  const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  const g = ac.createGain(); const t = ac.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + decay);
  s.connect(fl); fl.connect(g); g.connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
function tone({ f = 440, f2, dur = 0.15, type = 'square', vol = 0.15, vib = 0 }) {
  if (!ac || !enabled) return;
  const o = ac.createOscillator(); o.type = type; const t = ac.currentTime;
  o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  if (vib) { const l = ac.createOscillator(); l.frequency.value = vib; const lg = ac.createGain(); lg.gain.value = f * 0.06; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur); }
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}

export const sfx = {
  step: () => burst({ dur: 0.05, f: 500, vol: 0.06 }),
  swing: () => burst({ dur: 0.12, f: 1800, type: 'bandpass', q: 2, vol: 0.15 }),
  hit: () => { burst({ dur: 0.1, f: 300, vol: 0.5 }); tone({ f: 120, f2: 60, dur: 0.1, type: 'sine', vol: 0.3 }); },
  gun: () => { burst({ dur: 0.18, f: 2800, vol: 0.6, decay: 0.18 }); tone({ f: 110, f2: 45, dur: 0.14, type: 'sine', vol: 0.45 }); },
  smg: () => { burst({ dur: 0.12, f: 3200, vol: 0.45, decay: 0.12 }); tone({ f: 120, f2: 60, dur: 0.08, type: 'sine', vol: 0.3 }); },
  reload: () => { burst({ dur: 0.05, f: 2500, type: 'bandpass', q: 4, vol: 0.25 }); setTimeout(() => burst({ dur: 0.05, f: 1800, type: 'bandpass', q: 4, vol: 0.25 }), 120); },
  cock: () => { burst({ dur: 0.06, f: 3000, type: 'bandpass', q: 5, vol: 0.35 }); tone({ f: 900, f2: 600, dur: 0.05, type: 'square', vol: 0.05 }); },
  empty: () => tone({ f: 1400, f2: 1300, dur: 0.04, type: 'square', vol: 0.06 }),
  shotgun: () => { burst({ dur: 0.4, f: 1500, vol: 0.9, decay: 0.4 }); tone({ f: 70, f2: 30, dur: 0.3, type: 'sine', vol: 0.6 }); },
  glass: () => { for (let k = 0; k < 4; k++) setTimeout(() => tone({ f: 2000 + Math.random() * 2000, dur: 0.08, type: 'triangle', vol: 0.08 }), k * 30); },
  boom: () => { burst({ dur: 0.8, f: 400, vol: 1, decay: 0.8 }); tone({ f: 60, f2: 25, dur: 0.6, type: 'sine', vol: 0.7 }); },
  groan: () => tone({ f: 90 + Math.random() * 40, f2: 70, dur: 0.6, type: 'sawtooth', vol: 0.05, vib: 6 }),
  scream: () => { tone({ f: 900, f2: 1400, dur: 0.7, type: 'sawtooth', vol: 0.08, vib: 12 }); },
  hurt: () => { tone({ f: 220, f2: 110, dur: 0.2, type: 'square', vol: 0.12 }); burst({ dur: 0.1, f: 600, vol: 0.3 }); },
  pickup: () => { tone({ f: 660, dur: 0.06, vol: 0.08 }); setTimeout(() => tone({ f: 990, dur: 0.08, vol: 0.08 }), 60); },
  craft: () => { burst({ dur: 0.08, f: 800, vol: 0.3 }); setTimeout(() => burst({ dur: 0.08, f: 900, vol: 0.3 }), 120); setTimeout(() => tone({ f: 880, dur: 0.12, vol: 0.08 }), 260); },
  ui: () => tone({ f: 520, dur: 0.05, vol: 0.06, type: 'triangle' }),
  break: () => { burst({ dur: 0.25, f: 700, vol: 0.5 }); tone({ f: 150, f2: 50, dur: 0.25, type: 'square', vol: 0.1 }); },
  wood: () => burst({ dur: 0.15, f: 400, vol: 0.35, type: 'bandpass', q: 3 }),
  eat: () => { for (let k = 0; k < 3; k++) setTimeout(() => burst({ dur: 0.05, f: 1200, vol: 0.12 }), k * 90); },
  day: () => { [523, 659, 784].forEach((f, k) => setTimeout(() => tone({ f, dur: 0.3, type: 'triangle', vol: 0.08 }), k * 150)); },
  night: () => { [392, 330, 262].forEach((f, k) => setTimeout(() => tone({ f, dur: 0.4, type: 'triangle', vol: 0.08 }), k * 200)); },
  kick: () => { burst({ dur: 0.08, f: 500, vol: 0.5 }); tone({ f: 160, f2: 70, dur: 0.1, type: 'sine', vol: 0.4 }); },
  dash: () => burst({ dur: 0.14, f: 2400, type: 'bandpass', q: 1.5, vol: 0.18 }),
  jump: () => tone({ f: 300, f2: 520, dur: 0.08, type: 'triangle', vol: 0.05 }),
  coin: () => tone({ f: 1320 + Math.random() * 200, dur: 0.05, type: 'square', vol: 0.035 }),
  level: () => { [523, 659, 784, 1047].forEach((f, k) => setTimeout(() => tone({ f, dur: 0.18, type: 'square', vol: 0.06 }), k * 80)); },
  laser: () => { tone({ f: 1800, f2: 420, dur: 0.11, type: 'sawtooth', vol: 0.09 }); tone({ f: 2600, f2: 900, dur: 0.07, type: 'sine', vol: 0.08 }); },
  sniper: () => { burst({ dur: 0.35, f: 2200, vol: 0.6, decay: 0.35 }); tone({ f: 90, f2: 40, dur: 0.25, type: 'sine', vol: 0.4 }); },
  flame: () => burst({ dur: 0.08, f: 700, vol: 0.12 }),
  rocket: () => { burst({ dur: 0.3, f: 900, vol: 0.5, decay: 0.3 }); tone({ f: 200, f2: 80, dur: 0.3, type: 'sawtooth', vol: 0.08 }); },
  zhit: () => burst({ dur: 0.04, f: 900, vol: 0.18 }),
  block: () => tone({ f: 1800, f2: 1500, dur: 0.05, type: 'square', vol: 0.05 }),
  heli: () => { for (let k = 0; k < 24; k++) setTimeout(() => burst({ dur: 0.06, f: 250, vol: 0.4 }), k * 80); },
};

export function setAmbient(kind) {
  if (!ac || !enabled) return;
  if (ambient) { try { ambient.stop(); } catch (e) { } ambient = null; }
  if (!kind) return;
  nb ||= noiseBuf(1);
  const s = ac.createBufferSource(); s.buffer = nb; s.loop = true;
  const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = kind === 'rain' ? 1800 : 380;
  const g = ac.createGain(); g.gain.value = kind === 'rain' ? 0.07 : 0.035;
  s.connect(fl); fl.connect(g); g.connect(master); s.start(); ambient = s;
}
