// =============================================================
// art.js — ドット絵はすべてコードで描く。画像ファイルは使わない
// ここで塗るのは「昼の色」。夜の暗さと窓あかりは gl.js がかける
// =============================================================
import { rng } from './core.js';
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
const bay = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const R = a => a.map(hex);
/** 1点ずつ fn(x,y) を呼ぶ。返すのは [色の列, 明るさ0〜1]、なければ透明 */
export function paint(w, h, fn) {
  const c = canvas(w, h), g = c.getContext('2d'), d = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const r = fn(x, y); if (!r) continue; const [ramp, v] = r, k = clamp(Math.floor(v * ramp.length + (bay(x, y) - .5) * .9), 0, ramp.length - 1), i = (y * w + x) * 4; [d.data[i], d.data[i + 1], d.data[i + 2]] = ramp[k]; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); return c;
}
const STONE = R(['#2a2d4d', '#474f7c', '#6a76a6', '#95a4cb', '#c6d2ea', '#eef3fa']), ROOF = R(['#331a3f', '#6d2648', '#a83a4e', '#d8604f', '#f59a62']), GREEN = R(['#0f3340', '#1a5a54', '#2f8a63', '#62bb72', '#b4e58c']);
const ROCK = R(['#1c1d38', '#33375c', '#525a83', '#7d88ad']), GRASS = R(['#123b3f', '#1f6350', '#3a8d59', '#76bd62']), FAR = R(['#2b3a78', '#3c4d92', '#5063aa']), FAR2 = R(['#1f2a5e', '#2b3873', '#3a4a8a']), GOLD = R(['#6a3b16', '#a8651d', '#dc9a2e', '#f8cd5a', '#fff2b0']), STEEL = R(['#3b4366', '#6a7699', '#9facca', '#d4def0', '#ffffff']), PANEL = R(['#101c4a', '#1a2d6e', '#274393']);

/** 円筒の石塔。win は窓の位置、doors は門 */
export function tower({ cols, rows, pitch = 6, win = 4, base = 26, roof = 26, corbel = 8, ramp = ROOF, gate = false, seed = 1 }) {
  const r = rng(seed), body = cols * pitch + 10, W = body + 10, top = roof + corbel, H = top + rows * pitch + 2 + base, tint = Array.from({ length: 4000 }, () => r() * .16 - .08), cx = W / 2;
  const cv = paint(W, H, (x, y) => {
    const u = (x + .5 - cx) / (body / 2);
    if (y < roof) { const half = (y + 2) / roof * (body / 2 + 4) * (.86 + .14 * y / roof), q = (x + .5 - cx) / half; if (Math.abs(q) > 1) return; const tile = (y % 5 === 4 ? -.2 : 0) + ((x + (y / 5 | 0) * 3) % 6 === 0 ? -.1 : 0); return [ramp, .22 + .62 * Math.sqrt(1 - (q - .35) ** 2 * .55) * (q > -.75 ? 1 : .6) + tile - (q < -.2 ? .2 : 0)]; }
    if (y < top) { const over = 1 + 8 / body; if (Math.abs(u) > over) return; const k = y - roof; if (k > corbel - 3 && (x % 5) < 2) return Math.abs(u) > 1 ? null : [STONE, .12]; return [STONE, k === 0 ? .95 : .42 + .4 * Math.cos((u - .4) * 1.5) - (k === corbel - 4 ? .2 : 0)]; }
    const flare = y > H - base ? (y - H + base) / base * .1 : 0; if (Math.abs(u) > 1 + flare) return;
    const by = Math.floor(y / 5), bx = Math.floor((x + (by & 1) * 4) / 8), mortar = y % 5 === 0 || (x + (by & 1) * 4) % 8 === 0;
    let v = .30 + .5 * Math.cos((u - .42) * 1.45) + tint[(by * 57 + bx * 13) % 4000] - (mortar ? .13 : 0); if (u < -.7) v -= .12;
    if (y === top || y === H - base) v += .2; if (y === H - base + 1) v -= .25; return [STONE, v];
  });
  const g = cv.getContext('2d'), wx = (W - cols * pitch) / 2, wy = top + 1;
  for (let f = 0; f < rows; f++) for (let c = 0; c < cols; c++) { const x = wx + c * pitch, y = wy + f * pitch, o = (pitch - win) / 2; g.fillStyle = '#080a1c'; g.fillRect(x + o, y + o, win, win); if (win > 2) { g.fillStyle = '#dce6f6'; g.fillRect(x + o, y + o + win, win, 1); } }
  if (gate) { const x = cx - 9, y = H - 23; g.drawImage(paint(18, 23, (a, b) => { const d = Math.hypot(a + .5 - 9, Math.min(0, b - 9)); if (d > 9) return; if (d > 6.5) return [STONE, (a + b * 2) % 5 === 0 ? .4 : .92]; return [R(['#0a0818']), 0]; }), x, y); }
  // 旗ざお
  g.fillStyle = '#f8cd5a'; g.fillRect(cx - 1, 0, 2, 3);
  return { cv, W, H, wx, wy, cx, pitch, win };
}
export const door = paint(13, 17, (x, y) => { if (Math.hypot(x + .5 - 6.5, Math.min(0, y - 6.5)) > 6.6) return; return [GOLD, x === 6 ? .1 : y === 6 || y === 12 ? .72 : (x === 4 || x === 8) && y === 10 ? .95 : .2 + (x % 3) * .08]; });

/** 島と、背景の山なみ */
export function island(w, seed = 3) {
  const r = rng(seed), top = Array.from({ length: w }, (_, x) => { const u = Math.abs(x / w * 2 - 1); return 3 + Math.round(9 * u ** 5 + Math.sin(x * .3) * .7); });
  const cv = paint(w, 14, (x, y) => { const t = top[x]; if (y < t) return; return y < t + 3 ? [GRASS, y === t ? .9 : .45] : [ROCK, .75 - (y - t) * .07 + ((x * 7 + y * 13) % 11 === 0 ? -.3 : 0)]; });
  const g = cv.getContext('2d'); for (let i = 0; i < w / 6; i++) { const x = r() * w | 0; if (top[x] < 6) { g.fillStyle = ['#b4e58c', '#ffd0dc', '#fff2b0'][r() * 3 | 0]; g.fillRect(x, top[x] - 1, 1, 1); } }
  return cv;
}
export function hills(w, h, seed, far) {
  const f = far ? FAR : FAR2, o = seed * 31; const y0 = x => h * (.45 - .22 * Math.sin((x + o) * .017) - .13 * Math.sin((x + o) * .043 + 1) - .05 * Math.abs(Math.sin((x + o) * .13)));
  return paint(w, h, (x, y) => { const t = y0(x); if (y < t) return; const s = y0(x + 3) - t; return [f, y - t < 1.2 ? .95 : .5 + s * .16 - (y - t) / h * .5]; });
}
export const tree = (() => paint(17, 24, (x, y) => { if (y > 19) return Math.abs(x - 8) < 1.5 ? [GOLD, .15] : null; const seg = y % 7, half = 1.5 + seg * .75 + (y / 7 | 0) * 1.3; if (Math.abs(x - 8) > half) return; return [GREEN, .32 + (x - 8) / half * .22 + (seg < 2 ? .22 : 0) - (seg === 6 ? .15 : 0)]; }))();

/** 月になったコイン電池。age は劣化の度合い */
export function coin(age) {
  const r = 27, n = 58, cv = paint(n, n, (x, y) => {
    const a = x + .5 - n / 2, b = y + .5 - n / 2, d = Math.hypot(a, b); if (d > r) return; const li = (a - b) / r * .3;
    let v = d > r - 2 ? .55 + li : d > r - 4 ? .28 + li : .66 + li * .6 + Math.sin(d * 2.1) * .03;
    const plus = Math.max(Math.abs(a), Math.abs(b + 5)) < 9 && Math.min(Math.abs(a), Math.abs(b + 5)) < 2.6, up = Math.max(Math.abs(a - 1), Math.abs(b + 6)) < 9 && Math.min(Math.abs(a - 1), Math.abs(b + 6)) < 2.6; if (plus) v = .12; else if (up) v = 1;
    const spot = Math.sin(x * .37 + 2) + Math.sin(y * .41 + x * .13) + Math.sin((x + y) * .23 + 1.3) + d / r * 1.3; if (spot > 4.4 - age * 4.2) return [GOLD, .12 + ((x * 5 + y * 3) % 7) * .05];
    return [age > .5 ? STEEL : R(['#7a4d22', '#c08b3e', '#f0c868', '#ffe6a0', '#fffbe2']), v];
  });
  const g = cv.getContext('2d'); g.fillStyle = '#5a4630'; digits(g, '3', 24, 42); g.fillRect(29, 42, 1, 3); g.fillRect(33, 42, 1, 3); g.fillRect(30, 45, 1, 1); g.fillRect(32, 45, 1, 1); g.fillRect(31, 46, 1, 1); return cv;
}
const GLYPH = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111', '+': '000010111010000', '-': '000000111000000' };
export function digits(g, s, x, y) { for (const c of String(s)) { [...(GLYPH[c] ?? '')].forEach((b, i) => { if (b === '1') g.fillRect(x + i % 3, y + (i / 3 | 0), 1, 1); }); x += 4; } }

/** 人工衛星の胴体 */
export const satBody = (() => { const cv = paint(38, 66, (x, y) => { if (y < 10) { const d = Math.hypot(x - 18.5, (y - 1) * 1.9); return d < 15 && y < 8 ? [STEEL, .9 - d / 22 + (x > 18 ? .1 : -.1)] : Math.abs(x - 18.5) < 1.2 ? [STEEL, .4] : null; } if (y > 56) return Math.abs(x - 18.5) < 6 + (y - 56) * .6 ? [STEEL, .3 + (x - 10) * .03] : null; if (x < 4 || x > 33) return; const fold = Math.sin(x * 1.7 + y * .6) * .16 + Math.sin(y * 1.3 - x * .5) * .14; return [GOLD, .52 + fold + (x > 26 ? .18 : x < 8 ? -.22 : 0) - (y === 10 || y === 56 ? .3 : 0)]; }); const g = cv.getContext('2d'); g.fillStyle = '#101c4a'; g.fillRect(9, 20, 20, 14); g.fillStyle = '#d4def0'; g.fillRect(9, 19, 20, 1); return cv; })();
export const satWing = (w, h, pitch) => paint(w, h, (x, y) => x === 0 || y === 0 || x === w - 1 || y === h - 1 ? [STEEL, .75] : [PANEL, .35 + ((x - 1) % pitch === 0 ? .4 : 0) + (x + y) / (w + h) * .3]);

// ---------- 人物 ----------
const sprite = (rows, pal) => { const c = canvas(Math.max(...rows.map(r => r.length)), rows.length), g = c.getContext('2d'); rows.forEach((r, y) => [...r].forEach((k, x) => { if (pal[k]) { g.fillStyle = pal[k]; g.fillRect(x, y, 1, 1); } })); return c; };
const HEROP = { 1: '#1a1730', 2: '#9a5230', 3: '#ffd9b0', 4: '#241a30', 5: '#ff5a4d', 6: '#38b7a6', 7: '#f8cd5a', 8: '#d07a42', 9: '#1f7f86' };
const heroTop = ['....111111....', '...18888221...', '..1888822221..', '..1822332221..', '..1233333321..', '..1234334321..', '..1234334321..', '...13333331...', '..1555555551..', '.155666666551.', '.131666669131.', '.131777779131.', '..1166666911..'];
export const hero = [[...heroTop, '...12211221...', '...1111.111...'], [...heroTop, '..1221..1221..', '..111....111..']].map(r => sprite(r, HEROP));
export const heroBad = sprite(heroTop.concat(['...12211221...', '...1111.111...']), { ...HEROP, 2: '#5b1fa8', 8: '#8d4bff', 3: '#9dffb0', 5: '#ff3df0', 6: '#222', 7: '#ff3df0', 9: '#555' });
export const knight = sprite(['.......55.....', '......5551....', '...11111551...', '..122222321...', '.12222233321..', '.12111111121..', '.12144114421..', '.12111111121..', '..122222321...', '.11111111111..', '1232222223321.', '1232277223321.', '1112277223111.', '..122222321...', '..12211221....', '..1111.1111...'], { 1: '#1a1730', 2: '#8e9cc4', 3: '#dbe5f6', 4: '#ffe27a', 5: '#ff5a4d', 7: '#f8cd5a' });
export const owl = sprite(['.11........11.', '.121.1111.121.', '.122122221221.', '.122222222221.', '12333322333321', '12344332443321', '12344332443321', '12333377333321', '.122227722221.', '12215555551221', '12215555551221', '12221555512221', '.112222222211.', '...171..171...'], { 1: '#1a1730', 2: '#4f8f7e', 3: '#f6f0d0', 4: '#1a1730', 5: '#b7f2b0', 7: '#f8cd5a' });
