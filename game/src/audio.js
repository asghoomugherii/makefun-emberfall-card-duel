// Tiny WebAudio synth: no audio files, every sound is an oscillator envelope.
let ctx = null, muted = false;
export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }
function tone(freq, dur, type = "sine", gain = 0.08, slide = 0) {
  if (muted) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
  } catch { /* audio is decoration */ }
}
export const sfx = {
  deal:  () => tone(520, 0.09, "triangle", 0.05, 220),
  play:  () => { tone(660, 0.12, "triangle", 0.07, 180); },
  hit:   () => tone(160, 0.22, "sawtooth", 0.09, -90),
  shield:() => tone(340, 0.18, "sine", 0.07, 140),
  heal:  () => { tone(523, 0.16, "sine", 0.06); setTimeout(() => tone(784, 0.2, "sine", 0.06), 90); },
  burn:  () => tone(220, 0.3, "sawtooth", 0.05, 160),
  win:   () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.32, "triangle", 0.09), i * 130)),
  lose:  () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.36, "triangle", 0.08), i * 160)),
  turn:  () => tone(440, 0.1, "sine", 0.05, 110),
};
