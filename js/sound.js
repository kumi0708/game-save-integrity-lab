// sound.js — WebAudio の矩形波とノイズだけで鳴らす効果音（すべてオリジナル）
let ctx = null, on = true;
export const setSound = v => { on = v; };
export const isSoundOn = () => on;
const N = n => 440 * 2 ** ((n - 69) / 12);
function ac() { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); return ctx; }
function tone(n, at, d, { type = 'square', vol = .045, to = null } = {}) {
  if (!on || !navigator.userActivation?.hasBeenActive) return;
  const a = ac(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(N(n), t); if (to !== null) o.frequency.exponentialRampToValueAtTime(N(to), t + d);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + .02);
}
function noise(at, d, vol = .09) {
  if (!on || !navigator.userActivation?.hasBeenActive) return;
  const a = ac(), b = a.createBuffer(1, a.sampleRate * d, a.sampleRate), x = b.getChannelData(0); let h = 0;
  for (let i = 0; i < x.length; i++) { if (i % 9 === 0) h = Math.random() * 2 - 1; x[i] = h * (1 - i / x.length) ** 2; }
  const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g).connect(a.destination); s.start(a.currentTime + at);
}
export const sfx = {
  cursor: () => tone(84, 0, .04, { vol: .025 }), ok: () => { tone(76, 0, .05); tone(83, .05, .06); }, back: () => { tone(79, 0, .05); tone(72, .05, .06); },
  flip: v => tone(v ? 88 : 64, 0, .06), scan: i => tone(60 + i * 1.5, 0, .05, { vol: .03, type: 'triangle' }),
  ray: () => { tone(108, 0, .3, { to: 50 }); noise(.22, .35, .12); }, kick: () => { noise(0, .45, .2); tone(42, 0, .3, { to: 24, vol: .1 }); }, line: i => tone(50 + i, 0, .04, { vol: .03 }),
  thunder: () => { noise(0, 1.1, .2); tone(38, 0, .8, { to: 22, vol: .08 }); }, snuff: i => { noise(0, .07, .05); tone(62 - i * 1.6, 0, .1, { vol: .035 }); },
  fix: () => { tone(79, 0, .07); tone(86, .07, .07); tone(91, .14, .2); }, find: () => { tone(70, 0, .06); tone(70, .1, .06); }, deny: () => { tone(45, 0, .16); tone(45, .2, .3); },
  // 記録が消えたときの、オリジナルの短い旋律
  curse: () => { [[52, 0, .3], [58, .3, .3], [51, .6, .3], [57, .9, .3], [50, 1.2, .3], [56, 1.5, .3], [44, 1.8, 1.3]].forEach(([n, t, d]) => { tone(n, t, d, { vol: .05 }); tone(n - 11, t, d, { type: 'triangle', vol: .09 }); }); },
  fanfare: () => { [[72, 0, .1], [72, .11, .1], [79, .22, .2], [77, .44, .1], [79, .55, .1], [84, .66, .7]].forEach(([n, t, d]) => { tone(n, t, d); tone(n - 12, t, d, { type: 'triangle', vol: .08 }); }); },
  glitch: () => { for (let i = 0; i < 9; i++) tone(40 + (i * 37) % 50, i * .06, .05, { vol: .04 }); }, rise: () => { for (let i = 0; i < 14; i++) tone(55 + i * 2, i * .05, .06, { vol: .02, type: 'triangle' }); },
};
