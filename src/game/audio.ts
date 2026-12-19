let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let sfxBus: GainNode | null = null;
let musicBus: GainNode | null = null;
let muted = false;
let musicTimer = 0;
let musicStep = 0;
let started = false;

const MELODY = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 783.99, 523.25];

function context() {
  if (!ctx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    ctx = new AudioCtx();
    master = ctx.createGain();
    sfxBus = ctx.createGain();
    musicBus = ctx.createGain();
    master.gain.value = 1;
    sfxBus.gain.value = 1;
    musicBus.gain.value = 0.55;
    sfxBus.connect(master);
    musicBus.connect(master);
    master.connect(ctx.destination);
  }
  return ctx;
}

export function unlockAudio() {
  const audio = context();
  if (audio.state === "suspended") void audio.resume();
  started = true;
  if (!muted) scheduleMusic();
}

export function setMuted(next: boolean) {
  muted = next;
  if (!master || !ctx) return;
  master.gain.setTargetAtTime(next ? 0 : 1, ctx.currentTime, 0.02);
  if (next) {
    window.clearTimeout(musicTimer);
  } else if (started) {
    scheduleMusic();
  }
}

export function resumeAudio() {
  if (ctx && ctx.state === "suspended") void ctx.resume();
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType,
  gain: number,
  when = 0,
  bus: GainNode | null = sfxBus,
) {
  if (!ctx || !bus || muted) return;
  const start = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(amp);
  amp.connect(bus);
  osc.start(start);
  osc.stop(start + duration + 0.02);
  osc.onended = () => {
    osc.disconnect();
    amp.disconnect();
  };
}

function scheduleMusic() {
  window.clearTimeout(musicTimer);
  if (muted || !started || !ctx) return;
  const freq = MELODY[musicStep % MELODY.length];
  musicStep += 1;
  tone(freq, 0.32, "sine", 0.018, 0, musicBus);
  tone(freq / 2, 0.4, "triangle", 0.01, 0, musicBus);
  musicTimer = window.setTimeout(scheduleMusic, 480);
}

export function sfxClick() {
  tone(720, 0.05, "sine", 0.05);
}

export function sfxSwap() {
  tone(440, 0.07, "triangle", 0.06);
  tone(560, 0.08, "sine", 0.04, 0.04);
}

export function sfxBad() {
  tone(196, 0.12, "square", 0.03);
}

export function sfxMatch(chain: number) {
  const base = 520 + Math.min(chain, 6) * 45 + Math.random() * 18;
  tone(base, 0.09, "triangle", 0.07);
  tone(base * 1.25, 0.12, "sine", 0.05, 0.045);
  if (chain >= 2) tone(base * 1.5, 0.14, "triangle", 0.04, 0.09);
}

export function sfxSpecial() {
  tone(660, 0.08, "square", 0.035);
  tone(880, 0.14, "triangle", 0.06, 0.05);
}

export function sfxWin() {
  [523, 659, 784, 1046].forEach((freq, index) => tone(freq, 0.2, "triangle", 0.07, index * 0.09));
}

export function sfxLose() {
  tone(311, 0.18, "sine", 0.05);
  tone(220, 0.28, "triangle", 0.045, 0.1);
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") resumeAudio();
  });
}
