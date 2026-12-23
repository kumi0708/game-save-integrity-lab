// =============================================================
// core.js — 計算だけを受け持つ。画面のことは何も知らない
// 冒険の書 = 16バイト。1バイト = 塔の1階、1ビット = 1つの窓
// =============================================================
export const FLOORS = 16, DATA = 15, SUM = 15;
export const NAMES = {
  ja: [...'・アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンガギグゲゴザジズゼゾダデドバビブベボパピプ♪'],
  en: [...'.ABCDEFGHJKNOPQRSTVWXYZabcdefghijklmnopqrstuvwxyz0123456789!?#$%&*+=~'],
};
const code = [...'トモシビ'].map(c => NAMES.ja.indexOf(c));
// 同じ番号が、日本語では「トモシビ」、英語では「LUMI」と読める表にする
[...'LUMI'].forEach((c, i) => { NAMES.en[code[i]] = c; });

export const rng = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const popcount = v => { let n = 0; for (; v; v &= v - 1) n++; return n; };

// ---------- 検査値（チェックサム） ----------
export const checksum = b => { let s = 0; for (let i = 0; i < DATA; i++) s = s + b[i] & 255; return s; };

/** 冒険の内容を16バイトにする */
export function encode({ name = code, lv, hp, mp, gold, place, hours, friends, items }) {
  const b = Uint8Array.from([...name, lv, hp >> 8, hp & 255, mp, gold >> 16 & 255, gold >> 8 & 255, gold & 255, place, hours, friends, items, 0]);
  b[SUM] = checksum(b); return b;
}
/** 16バイトを冒険の内容に読みもどす。壊れた値もそのまま返す */
export const decode = b => ({ name: [...b.slice(0, 4)], lv: b[4], hp: b[5] << 8 | b[6], mp: b[7], gold: b[8] << 16 | b[9] << 8 | b[10], place: b[11], hours: b[12], friends: b[13], items: b[14] });
export const nameText = (codes, lang) => codes.map(c => NAMES[lang][c % NAMES[lang].length]).join('');
export const HERO = encode({ lv: 42, hp: 318, mp: 96, gold: 21870, place: 3, hours: 57, friends: 0b10110101, items: 23 });

// ---------- 誤り訂正符号 SECDED(13,8)：1ビットは直し、2ビットは見つける ----------
const POS = [3, 5, 6, 7, 9, 10, 11, 12]; // データ8ビットの置き場所（1,2,4,8は検査ビット）
export function eccBits(v) {
  let s = 0; POS.forEach((p, i) => { if (v >> i & 1) s ^= p; });
  const c = [1, 2, 4, 8].reduce((a, p, i) => a | (s & p ? 1 << i : 0), 0);
  return c | (popcount(v) + popcount(c) & 1) << 4;
}
/** 状態は ok / fixed / double。bit は直した場所（0〜7データ、8〜12検査ビット） */
export function eccDecode(v, c) {
  let s = 0; POS.forEach((p, i) => { if (v >> i & 1) s ^= p; });
  s ^= c & 15; const odd = popcount(v) + popcount(c) & 1;
  if (!s && !odd) return { state: 'ok', v, c, bit: -1 };
  if (!odd) return { state: 'double', v, c, bit: -1 };
  if (!s) return { state: 'fixed', v, c: c ^ 16, bit: 12 };
  const d = POS.indexOf(s), k = [1, 2, 4, 8].indexOf(s);
  if (d >= 0) return { state: 'fixed', v: v ^ 1 << d, c, bit: d };
  if (k >= 0) return { state: 'fixed', v, c: c ^ 1 << k, bit: 8 + k };
  return { state: 'double', v, c, bit: -1 };
}

// ---------- 冒険の書（SRAMの一部） ----------
const RETENTION = 2.0;
export class Book {
  constructor(src = HERO, seed = 7) {
    this.src = Uint8Array.from(src); const r = rng(seed);
    // 窓ごとに「持ちこたえる最低の電圧」と「力つきたとき倒れる側」が違う
    this.drv = Array.from({ length: FLOORS * 13 }, () => { const g = (r() + r() + r() + r() - 2) / 2; return Math.min(RETENTION, Math.max(.5, 1.35 + g * .85)); });
    this.pref = Array.from({ length: FLOORS * 13 }, () => r() < .5 ? 1 : 0);
    this.save();
  }
  /** 正しい内容を書きなおす */
  save() { this.b = Uint8Array.from(this.src); this.c = Uint8Array.from(this.b, eccBits); return this; }
  snapshot() { return { b: this.b.slice(), c: this.c.slice() }; }
  restore(s) { this.b = s.b.slice(); this.c = s.c.slice(); }
  bit(f, i) { return i < 8 ? this.b[f] >> i & 1 : this.c[f] >> i - 8 & 1; }
  good(f, i) { return i < 8 ? this.src[f] >> i & 1 : eccBits(this.src[f]) >> i - 8 & 1; }
  flip(f, i) { if (i < 8) this.b[f] ^= 1 << i; else this.c[f] ^= 1 << i - 8; }
  broken(withEcc = false) { let n = 0; for (let f = 0; f < FLOORS; f++) for (let i = 0; i < (withEcc ? 13 : 8); i++) if (this.bit(f, i) !== this.good(f, i)) n++; return n; }
  get empty() { return this.b.every(v => !v); }
  erase() { this.b.fill(0); this.c.fill(0); }
  /** 電池の劣化：電圧が足りなくなった窓だけが、それぞれの癖の側へ倒れる */
  sag(volt) { const out = []; for (let f = 0; f < FLOORS; f++) for (let i = 0; i < 13; i++) { const k = f * 13 + i; if (volt < this.drv[k] && this.bit(f, i) !== this.pref[k]) { this.flip(f, i); out.push([f, i]); } } return out; }
  /** 接触不良：書きこみの途中でデータ線が1本浮き、そこから先は1に固定される */
  shock(from, line) { const out = []; for (let f = from; f < FLOORS; f++) if (!(this.b[f] >> line & 1)) { this.b[f] |= 1 << line; out.push([f, line]); } return out; }
  /** 同じ列で 0→1 と 1→0 が起きると、合計は変わらない */
  cancelPair(r = Math.random) {
    const p = []; for (let i = 0; i < 8; i++) for (let a = 0; a < DATA; a++) for (let b = 0; b < DATA; b++) if (a !== b && this.bit(a, i) && !this.bit(b, i)) p.push([[a, i], [b, i]]);
    return p[r() * p.length | 0];
  }
  /** ECCが「1か所の誤り」と勘違いする3か所 */
  trickTriple(f = 4) {
    for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) for (let c = b + 1; c < 8; c++) { const v = this.src[f] ^ (1 << a | 1 << b | 1 << c), d = eccDecode(v, eccBits(this.src[f])); if (d.state === 'fixed' && d.v !== this.src[f]) return [[f, a], [f, b], [f, c]]; }
  }
}

// ---------- 門番：同じ傷でも、ここで結末が変わる ----------
export const GUARDS = ['none', 'sum', 'ecc'];
export const ENDINGS = ['safe', 'warped', 'erased', 'slipped', 'healed', 'column', 'refused', 'misfix'];
/** 冒険の書を読みこみ、調べた記録と結末を返す。book はまだ書きかえない */
export function inspect(book, guard) {
  const broken = book.broken(guard === 'ecc'), dataBroken = book.broken();
  if (book.empty) return { ending: 'empty', broken, open: false };
  if (guard === 'none') return { ending: dataBroken ? 'warped' : 'safe', broken: dataBroken, open: true };
  if (guard === 'sum') {
    const calc = checksum(book.b), kept = book.b[SUM];
    return calc !== kept ? { ending: 'erased', broken: dataBroken, calc, kept, open: false, erase: true } : { ending: dataBroken ? 'slipped' : 'safe', broken: dataBroken, calc, kept, open: true };
  }
  const rows = Array.from(book.b, (v, f) => eccDecode(v, book.c[f])), fixed = rows.filter(r => r.state === 'fixed').length, bad = rows.filter(r => r.state === 'double').length;
  const wrong = rows.some((r, f) => r.v !== book.src[f]);
  const ending = bad ? 'refused' : wrong ? 'misfix' : fixed > 1 ? 'column' : fixed ? 'healed' : 'safe';
  return { ending, broken, rows, fixed, bad, open: !bad };
}
export const sumSteps = b => { let s = 0; return Array.from(b.slice(0, DATA), v => s = s + v & 255); };

// ---------- 窓の中：向かい合わせの2つのインバータ ----------
// x = Q − Q̄。dx/dt = V·tanh(Gx/2) − x なので、V·G/2 > 1 のときだけ谷が2つできる
export const CELL = { vmin: 1.2 }; CELL.G = 2 / CELL.vmin;
export const cellForce = (x, V) => V * Math.tanh(CELL.G * x / 2) - x;
export const cellEnergy = (x, V) => x * x / 2 - 2 * V / CELL.G * Math.log(Math.cosh(CELL.G * x / 2));
/** 安定点。粒子の一撃がこの距離をこえて押すと、0と1が入れかわる */
export function stablePoint(V) { if (V <= CELL.vmin) return 0; let x = V; for (let i = 0; i < 300; i++) x = V * Math.tanh(CELL.G * x / 2); return x; }
export const barrier = V => { const x = stablePoint(V); return cellEnergy(0, V) - cellEnergy(x, V); };
export class Cell {
  constructor(r = Math.random) { this.V = 3; this.x = stablePoint(3); this.r = r; }
  get bit() { return this.x >= 0 ? 1 : 0; }
  get holds() { return this.V > CELL.vmin; }
  write(v) { this.x = (v ? 1 : -1) * Math.max(.05, stablePoint(this.V)); }
  strike(q) { const was = this.bit; this.x += was ? -q : q; return was !== this.bit; }
  step(dt, noise = .16) { const n = 4; for (let i = 0; i < n; i++) { const g = this.r() + this.r() + this.r() + this.r() - 2; this.x += cellForce(this.x, this.V) * 5 * dt / n + noise * 1.7 * g * Math.sqrt(dt / n) * 2; } }
}

// ---------- 宇宙：放射線・ECC・見回り（スクラビング） ----------
export class Orbit {
  constructor(r = Math.random) { this.r = r; this.words = 32; this.ecc = true; this.scrub = true; this.rate = .8; this.period = 2; this.reset(); }
  reset() { this.err = new Uint16Array(this.words); this.hits = this.fixed = 0; this.at = 0; this.wait = 0; this.t = 0; }
  readable(w) { return this.ecc ? popcount(this.err[w]) < 2 : !(this.err[w] & 255); }
  get health() { let n = 0; for (let w = 0; w < this.words; w++) n += this.readable(w); return n / this.words; }
  hit(w = this.r() * this.words | 0, i = this.r() * (this.ecc ? 13 : 8) | 0) { this.err[w] ^= 1 << i; this.hits++; return { type: 'hit', w, i }; }
  /** 時間を進め、起きたできごとを返す */
  step(dt) {
    const ev = []; this.t += dt; this.wait -= dt;
    while (this.wait <= 0) { this.wait += -Math.log(1 - this.r()) / this.rate; ev.push(this.hit()); }
    if (this.ecc && this.scrub) {
      const from = this.at; this.at += dt * this.words / this.period;
      for (let k = Math.ceil(from); k < this.at; k++) { const w = k % this.words, n = popcount(this.err[w]); if (n === 1) { const i = Math.log2(this.err[w]); this.err[w] = 0; this.fixed++; ev.push({ type: 'fix', w, i }); } }
      this.at = this.at % this.words;
    }
    return ev;
  }
}
