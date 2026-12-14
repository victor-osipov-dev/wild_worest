// Процедурный звук без внешних файлов: WebAudio-осцилляторы и шум.
// Игра про лес и лук, поэтому все эффекты короткие, тихие и «деревянные».
// Контекст создаётся только после жеста игрока (кнопка «Играть»/клик),
// иначе браузер блокирует автозапуск. Громкость можно выключить в паузе.
let ctx = null;
let master = null;
let noiseBuf = null;
let muted = false;
let volume = 0.8;
let wind = null;
const listeners = new Set();

try {
  muted = localStorage.getItem("ww_muted") === "1";
  const v = parseFloat(localStorage.getItem("ww_volume"));
  if (Number.isFinite(v)) volume = Math.max(0, Math.min(1, v));
} catch { /* приватный режим */ }

const MASTER_VOLUME = 0.55;
// Квадрат ползунка: изменения слышны по всей длине, а не только у нуля.
const masterGain = () => muted ? 0 : MASTER_VOLUME * volume * volume;

function ensure() {
  if (ctx) return ctx;
  const AC = typeof window !== "undefined"
    && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  try { ctx = new AC(); } catch { return null; }
  master = ctx.createGain();
  master.gain.value = masterGain();
  master.connect(ctx.destination);
  const len = Math.floor(ctx.sampleRate * 1.2);
  noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (!c) return;
  if (c.state === "suspended") c.resume().catch(() => {});
}

// Мягкая огибающая: без щелчков на старте и конце.
function env(t0, attack, dur, peak) {
  const g = ctx.createGain();
  const p = Math.max(0.0002, peak);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(p, t0 + Math.max(0.001, attack));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.01, attack + dur));
  return g;
}

function tone(freq, t0, dur, o = {}) {
  const osc = ctx.createOscillator();
  osc.type = o.type || "sine";
  osc.frequency.setValueAtTime(Math.max(20, freq), t0);
  const slide = o.slide || 0;
  if (slide) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, freq + slide), t0 + Math.max(0.01, dur));
  }
  const g = env(t0, o.attack ?? 0.006, dur, o.vol ?? 0.12);
  osc.connect(g); g.connect(master);
  osc.start(t0);
  osc.stop(t0 + Math.max(0.02, (o.attack ?? 0.006) + dur + 0.04));
}

function noise(t0, dur, o = {}) {
  if (!noiseBuf) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = o.type || "bandpass";
  f.frequency.setValueAtTime(Math.max(30, o.freq ?? 800), t0);
  f.Q.value = o.q ?? 1;
  if (o.slide) {
    f.frequency.exponentialRampToValueAtTime(
      Math.max(30, (o.freq ?? 800) + o.slide), t0 + Math.max(0.01, dur));
  }
  const g = env(t0, o.attack ?? 0.005, dur, o.vol ?? 0.1);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t0);
  src.stop(t0 + Math.max(0.02, (o.attack ?? 0.005) + dur + 0.05));
}

// Все звуки в одном месте: так проще держать баланс громкости.
const SOUNDS = {
  ui: (t) => {
    tone(720, t, 0.045, { type: "triangle", vol: 0.06 });
    tone(1080, t + 0.045, 0.05, { type: "triangle", vol: 0.04 });
  },
  bowDraw: (t) => {
    noise(t, 0.34, { type: "lowpass", freq: 520, slide: -260, vol: 0.045, q: 0.6 });
    tone(210, t, 0.34, { type: "triangle", slide: -70, vol: 0.03 });
  },
  bowRelease: (t) => {
    noise(t, 0.2, { type: "bandpass", freq: 1000, slide: -520, vol: 0.15, q: 0.8 });
    tone(320, t, 0.1, { type: "triangle", slide: -180, vol: 0.05 });
  },
  // Натяжение дошло до максимума: короткий «щелчок» тетивы, чтобы игрок
  // отпускал лук по звуку, не глядя на полоску.
  bowFull: (t) => {
    tone(620, t, 0.05, { type: "triangle", vol: 0.05 });
    tone(930, t + 0.04, 0.07, { type: "triangle", vol: 0.035 });
  },
  arrowHitFlesh: (t) => {
    tone(150, t, 0.11, { type: "sine", slide: -70, vol: 0.2 });
    noise(t, 0.09, { type: "lowpass", freq: 620, vol: 0.12 });
  },
  arrowHitWood: (t) => {
    tone(880, t, 0.045, { type: "square", vol: 0.05 });
    noise(t, 0.06, { type: "bandpass", freq: 1900, q: 1.6, vol: 0.11 });
  },
  arrowGround: (t) => {
    noise(t, 0.06, { type: "lowpass", freq: 380, vol: 0.07 });
  },
  animalDeath: (t) => {
    tone(180, t, 0.2, { type: "triangle", slide: -90, vol: 0.1 });
  },
  hurt: (t) => {
    tone(95, t, 0.26, { type: "sine", slide: -42, vol: 0.26 });
    noise(t, 0.14, { type: "lowpass", freq: 640, vol: 0.13 });
  },
  death: (t) => {
    tone(220, t, 0.7, { type: "sine", slide: -170, vol: 0.22 });
    noise(t, 0.55, { type: "lowpass", freq: 300, vol: 0.14 });
  },
  pickup: (t) => {
    tone(880, t, 0.08, { type: "triangle", vol: 0.1 });
    tone(1320, t + 0.065, 0.11, { type: "triangle", vol: 0.085 });
  },
  achievement: (t) => {
    for (const [f, d] of [[523, 0], [659, 0.09], [784, 0.18], [1046, 0.27]]) {
      tone(f, t + d, 0.22, { type: "triangle", vol: 0.09 });
    }
    tone(1568, t + 0.36, 0.35, { type: "sine", vol: 0.05 });
  },
  objective: (t) => {
    tone(392, t, 0.18, { type: "sine", vol: 0.085 });
    tone(523, t + 0.13, 0.22, { type: "sine", vol: 0.09 });
    tone(659, t + 0.26, 0.32, { type: "sine", vol: 0.065 });
  },
  monitorOn: (t) => {
    tone(1180, t, 0.07, { type: "square", vol: 0.035 });
    noise(t, 0.08, { type: "highpass", freq: 1800, vol: 0.04 });
  },
  monitorOff: (t) => {
    tone(760, t, 0.13, { type: "sine", slide: -430, vol: 0.05 });
    noise(t, 0.09, { type: "highpass", freq: 1500, vol: 0.025 });
  },
  acidWarn: (t) => {
    tone(110, t, 0.32, { type: "sine", vol: 0.18 });
    tone(104, t + 0.38, 0.4, { type: "sine", vol: 0.15 });
    noise(t, 0.5, { type: "lowpass", freq: 220, vol: 0.05 });
  },
  acidTick: (t) => {
    tone(72, t, 0.1, { type: "sine", vol: 0.08 });
  },
  cook: (t) => {
    noise(t, 0.6, { type: "highpass", freq: 3200, vol: 0.05 });
    noise(t + 0.12, 0.45, { type: "bandpass", freq: 2400, q: 0.7, vol: 0.035 });
  },
  cookReady: (t) => {
    tone(740, t, 0.1, { type: "triangle", vol: 0.09 });
    tone(988, t + 0.1, 0.2, { type: "triangle", vol: 0.07 });
  },
  eat: (t) => {
    noise(t, 0.1, { type: "lowpass", freq: 900, vol: 0.12 });
    noise(t + 0.16, 0.12, { type: "lowpass", freq: 700, vol: 0.1 });
    tone(220, t + 0.02, 0.1, { type: "triangle", slide: -60, vol: 0.04 });
  },
  door: (t) => {
    tone(300, t, 0.28, { type: "triangle", slide: -110, vol: 0.05 });
    noise(t, 0.24, { type: "lowpass", freq: 520, vol: 0.04 });
  },
  glass: (t) => {
    noise(t, 0.18, { type: "highpass", freq: 2400, vol: 0.1 });
    tone(2600, t + 0.03, 0.08, { type: "triangle", vol: 0.04 });
  },
  fuse: (t) => {
    noise(t, 0.5, { type: "highpass", freq: 1800, vol: 0.055 });
    tone(1200, t, 0.12, { type: "square", vol: 0.03 });
  },
  explosion: (t) => {
    noise(t, 0.65, { type: "lowpass", freq: 420, slide: -280, vol: 0.32 });
    tone(70, t, 0.55, { type: "sine", slide: -30, vol: 0.28 });
  },
  goal: (t) => {
    tone(523, t, 0.12, { type: "triangle", vol: 0.08 });
    tone(784, t + 0.1, 0.2, { type: "triangle", vol: 0.07 });
  },
  coin: (t) => {
    tone(1180, t, 0.05, { type: "square", vol: 0.04 });
    tone(1560, t + 0.05, 0.08, { type: "square", vol: 0.035 });
  },
  relic: (t) => {
    tone(660, t, 0.25, { type: "sine", vol: 0.06 });
    tone(990, t + 0.08, 0.3, { type: "sine", vol: 0.05 });
    noise(t, 0.35, { type: "highpass", freq: 2600, vol: 0.03 });
  },
  gate: (t) => {
    tone(170, t, 0.18, { type: "square", slide: -40, vol: 0.08 });
    noise(t, 0.14, { type: "highpass", freq: 1300, vol: 0.06 });
  },
  mineGo: (t) => {
    noise(t, 0.8, { type: "lowpass", freq: 140, vol: 0.13 });
    tone(58, t, 0.7, { type: "sine", vol: 0.1 });
  },
  splash: (t) => {
    noise(t, 0.3, { type: "bandpass", freq: 1200, slide: -600, vol: 0.1, q: 0.6 });
  },
  lowHealth: (t) => {
    tone(52, t, 0.16, { type: "sine", vol: 0.16 });
    tone(48, t + 0.22, 0.2, { type: "sine", vol: 0.12 });
  },
  hitMark: (t) => {
    tone(1250, t, 0.04, { type: "triangle", vol: 0.045 });
  },
  step: (t) => {
    noise(t, 0.05, { type: "lowpass", freq: 260, vol: 0.032 });
  },
  jump: (t) => {
    noise(t, 0.08, { type: "lowpass", freq: 340, vol: 0.05 });
    tone(165, t, 0.08, { type: "triangle", slide: 40, vol: 0.035 });
  },
  land: (t) => {
    noise(t, 0.09, { type: "lowpass", freq: 220, vol: 0.07 });
    tone(90, t, 0.08, { type: "sine", slide: -20, vol: 0.05 });
  },
};

export function sfx(name, opts = {}) {
  const c = ensure();
  if (!c || muted) return;
  if (c.state === "suspended") c.resume().catch(() => {});
  const fn = SOUNDS[name];
  if (!fn) return;
  const t0 = c.currentTime + (opts.delay || 0) + 0.001;
  try { fn(t0); } catch { /* звук не должен ломать игру */ }
}

// Ветер в кронах: очень тихий шумовой слой, включается после первого жеста.
export function startAmbient() {
  const c = ensure();
  if (!c || wind) return;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 360;
  f.Q.value = 0.3;
  const g = c.createGain();
  g.gain.value = 0.018;
  src.connect(f); f.connect(g); g.connect(master);
  src.start();
  wind = { src, g };
}

export function setMuted(next) {
  muted = !!next;
  if (master) master.gain.value = masterGain();
  try { localStorage.setItem("ww_muted", muted ? "1" : "0"); } catch { /* ignore */ }
  for (const cb of listeners) cb(muted);
}

export function toggleMuted() {
  setMuted(!muted);
  return muted;
}

export function isMuted() { return muted; }

// Громкость 0..1: ползунок в настройках. Хранится отдельно от mute,
// поэтому выключение звука не сбрасывает выставленный уровень.
export function setVolume(next) {
  volume = Math.max(0, Math.min(1, Number(next) || 0));
  if (master) master.gain.value = masterGain();
  try { localStorage.setItem("ww_volume", String(volume)); } catch { /* ignore */ }
}

export function getVolume() { return volume; }

export function onMuteChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
