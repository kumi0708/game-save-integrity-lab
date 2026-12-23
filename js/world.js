// =============================================================
// world.js — あかりの塔・窓の中・宇宙。3つの場面を1枚の画面に描く
// 計算は core.js の結果を使い、ここでは「見せ方」だけを決める
// =============================================================
import { Book, Cell, FLOORS, Orbit, cellEnergy, stablePoint } from './core.js';
import { calm, clamp, coin, digits, door, hero, heroBad, hills, island, knight, owl, satBody, satWing, tower, tree } from './art.js';
import { Stage } from './gl.js';
const ease = k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2, AMBER = '#ffa92e', SUMC = '#5fe6ff', ECCC = '#7dff9e', BAD = '#ff4fd0';
const COINS = [0, .35, .7, 1].map(coin), T1 = tower({ cols: 8, rows: 16, gate: true, seed: 4 }), AN = tower({ cols: 5, rows: 16, roof: 16, corbel: 6, base: 26, ramp: [[15, 51, 64], [26, 90, 84], [47, 138, 99], [98, 187, 114], [180, 229, 140]], seed: 9 });
const FAR_T = [21, 34].map(s => tower({ cols: 8, rows: 16, pitch: 3, win: 2, base: 12, roof: 16, corbel: 5, seed: s }));
const ISLE = island(230), ISLE_S = [island(96, 5), island(84, 8)];

export class World {
  constructor(cv) {
    this.stage = new Stage(cv); this.cv = cv; this.book = new Book(); this.others = [new Book(rand16(11), 12), new Book(rand16(23), 31)]; this.cell = new Cell(); this.orbit = new Orbit();
    this.mode = 'castle'; this.t = 0; this.volt = 3; this.age = 0; this.alt = 0; this.annex = 0; this.guard = 'sum'; this.storm = this.stormTo = 0; this.flash = 0; this.shake = 0; this.irisR = 9999; this.eye = [0, 0];
    this.jobs = []; this.ps = []; this.beams = []; this.lum = new Float32Array(FLOORS * 13); this.scan = null; this.marks = new Map(); this.door = 0; this.actor = { x: -26, bad: 0, on: true, face: 1 }; this.guardY = 0; this.fire = 0; this.hover = null; this.wordFx = new Map(); this.hl = 0; this.onOrbit = () => {};
    let last = performance.now(); const loop = now => { const real = Math.min(1, (now - last) / 1000); last = now; this.tick(Math.min(.05, real), real); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  /** CSSの大きさから、ドットの大きさと配置を決める */
  layout(cssW, cssH, wide) {
    const dpr = devicePixelRatio || 1, want = wide ? Math.min(cssH / 223, cssW / 380) : Math.min(cssH / 200, cssW / 180), s = this.s = Math.max(1, Math.floor(want * dpr)) / dpr;
    const W = Math.ceil(cssW / s), H = Math.ceil(cssH / s); this.stage.size(W, H); this.cv.style.width = W * s + 'px'; this.cv.style.height = H * s + 'px';
    Object.assign(this, { W, H, wide }); this.water = wide ? Math.max(167, H - 64) : H - 20; this.ALT = Math.round(H * 1.7);
    this.tx = wide ? Math.max(166, Math.round(W * .43)) : W > 240 ? Math.round(W * .4) : Math.min(58, W - 119); this.ty = this.water - 7 - T1.H; this.gy = this.ty + T1.wy;
    this.moon = wide ? [Math.round(W * .84), 56] : W > 240 ? [Math.round(W * .8), 44] : [W - 26, 34]; this.ax = this.tx + T1.W + 1;
    this.sp = wide ? 5 : W > 190 ? 4 : 4; this.sat = wide ? [Math.round(W * .60), Math.round(H * .36)] : [W >> 1, Math.round(H * .42)];
    this.bg = [hills(W, 74, 2, true), hills(W, 48, 5, false)];
    const ww = 13 * this.sp + 1, wh = 16 * this.sp + 1; this.wing = satWing(ww, wh, this.sp);
    this.cellK = Math.min(38, (W - 16) / 7.4); this.cellY = wide ? Math.round(H * .40) : Math.round(H * .46); this.cellX = wide ? Math.round(W * .60) : W >> 1;
  }
  win(f, i) { return i < 8 ? [this.tx + T1.wx + (7 - i) * 6 + 1, this.gy + f * 6 + 1] : [this.ax + AN.wx + (i - 8) * 6 + 1, this.gy + f * 6 + 1]; }
  /** 画面の座標から、どの窓・どの言葉かを調べる */
  pick(cx, cy) {
    const x = cx / this.s, y = cy / this.s;
    if (this.mode === 'castle') { const f = Math.floor((y - this.gy) / 6), c = Math.floor((x - this.tx - T1.wx) / 6), a = Math.floor((x - this.ax - AN.wx) / 6); if (f < 0 || f > 15) return null; if (c >= 0 && c < 8) return [f, 7 - c]; if (this.annex > .9 && a >= 0 && a < 5) return [f, 8 + a]; }
    if (this.mode === 'space') for (let w = 0; w < 32; w++) { const [a, b] = this.word(w, 0); if (y >= b && y < b + this.sp && x >= a && x < a + this.sp * (this.orbit.ecc ? 13 : 8)) return [w, Math.floor((x - a) / this.sp)]; }
    return null;
  }
  word(w, i) { const ww = 13 * this.sp + 1, left = w < 16, x = left ? this.sat[0] - 21 - ww : this.sat[0] + 21; return [x + 1 + i * this.sp, this.sat[1] - 8 * this.sp + (w % 16) * this.sp + 1]; }

  // ---------- 動きの土台 ----------
  tween(d, f = () => {}) { return new Promise(ok => this.jobs.push({ t: 0, d: Math.max(.001, d), f, ok })); }
  wait(d) { return this.tween(d); }
  burst(x, y, n, cols, sp = 40, o = {}) { if (calm) n = Math.min(n, 5); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = sp * (.25 + Math.random()); this.ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 60, life: .4 + Math.random() * .7, s: Math.random() < .3 ? 2 : 1, c: cols[Math.random() * cols.length | 0], ...o }); } }
  quake(v) { if (!calm) this.shake = v; }
  bolt(v = 1) { this.flash = calm ? .15 : v; }
  async iris(x, y, mid) { this.eye = [x, y]; const R = Math.hypot(this.W, this.H); await this.tween(.45, k => { this.irisR = R * (1 - ease(k)); }); mid(); this.eye = [this.W / 2, this.H / 2]; await this.tween(.5, k => { this.irisR = R * ease(k); }); this.irisR = 9999; }
  async go(mode) {
    const from = this.mode; if (from === mode) return; this.hover = null;
    if (from !== 'cell' && mode !== 'cell') { const a = this.alt, b = mode === 'space' ? 1 : 0; this.mode = mode; await this.tween(calm ? .3 : 1.7, k => { this.alt = a + (b - a) * ease(k); }); return; }
    const p = from === 'castle' ? this.win(6, 4) : [this.W / 2, this.H / 2]; await this.iris(p[0] + 2, p[1] + 2, () => { this.mode = mode; this.alt = mode === 'space' ? 1 : 0; });
  }

  // ---------- 塔に起きること ----------
  async ray(f, i) {
    const [x, y] = this.win(f, i), b = { x, y, k: 0, a: 1 }; this.beams.push(b); await this.tween(.22, k => { b.k = k; });
    this.book.flip(f, i); this.burst(x + 2, y + 2, 26, ['#ffffff', '#ff9bf0', '#ff4fd0', '#9b6bff'], 60); this.flash = Math.max(this.flash, .22); this.quake(2);
    this.tween(.5, k => { b.a = 1 - k; }).then(() => this.beams.splice(this.beams.indexOf(b), 1));
  }
  async kick(from, line, tickFn = () => {}) {
    this.quake(9); this.fire = 0; await this.wait(.35); const col = this.win(0, line)[0];
    for (let f = 0; f < FLOORS; f++) { this.scan = { f, c: '#ffe27a' }; tickFn(f); if (f === from) { this.quake(6); this.burst(col, this.win(f, 0)[1], 14, ['#fff', '#ffe27a']); } if (f >= from) { if (!(this.book.b[f] >> line & 1)) this.book.b[f] |= 1 << line; this.burst(col + 2, this.win(f, 0)[1] + 2, 3, ['#fff2b0', '#ff9a3d'], 24); } await this.wait(.06); }
    this.scan = null;
  }
  setVolt(v) {
    this.volt = v; this.age = Math.max(this.age, clamp((2.4 - v) / 2)); const fell = this.book.sag(v); for (const o of this.others) o.sag(v);
    for (const [f, i] of fell) if (i < 8 || this.annex > .5) { const [x, y] = this.win(f, i); this.burst(x + 2, y + 2, 2, ['#8d7bff', '#5b6bb0'], 10, { g: 20 }); } return fell.length;
  }
  async snuff(f) { const y = this.win(f, 7)[1]; for (let i = 0; i < 8; i++) if (this.book.bit(f, i)) { const [x] = this.win(f, i); this.ps.push({ x: x + 1, y, vx: 4 + Math.random() * 6, vy: -8 - Math.random() * 10, g: -6, life: .7 + Math.random() * .6, s: 2, c: '#6f6a92', smoke: 1 }); } this.book.b[f] = 0; this.book.c[f] = 0; }
  fireworks() { this.fire = 5; }

  tick(dt, real) {
    this.t += dt; for (const j of [...this.jobs]) { j.t += real; const k = clamp(j.t / j.d); j.f(k); if (k === 1) { this.jobs.splice(this.jobs.indexOf(j), 1); j.ok(); } }
    this.ps = this.ps.filter(p => (p.life -= dt) > 0); for (const p of this.ps) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; }
    this.shake = Math.max(0, this.shake - dt * 16); this.flash = Math.max(0, this.flash - dt * 2.6); this.storm += (this.stormTo - this.storm) * Math.min(1, dt * 2.5); const an = this.guard === 'ecc' ? 1 : 0; this.annex += clamp(an - this.annex, -dt * 1.6, dt * 1.6);
    if (this.storm > .6 && Math.random() < dt * .35) this.bolt(.55);
    if (this.fire > 0) { this.fire -= dt; if (Math.random() < dt * 3.2) { const x = this.tx + 30 + (Math.random() - .3) * 170, y = 14 + Math.random() * 60, c = [['#ffe27a', '#fff'], ['#7dff9e', '#5fe6ff'], ['#ff8fc8', '#ff5a4d']][Math.random() * 3 | 0]; this.burst(x, y, 46, c, 62, { g: 24 }); } }
    if (this.mode === 'cell') this.cell.step(Math.min(dt, .03));
    if (this.mode === 'space' && this.alt > .98) { const ev = this.orbit.step(dt); for (const e of ev) this.orbitFx(e); this.onOrbit(ev); }
    if (this.W) this.draw(dt);
  }
  orbitFx({ type, w, i }) { const [x, y] = this.word(w, i); if (type === 'hit') { const b = { x, y, k: 1, a: 1, thin: 1 }; this.beams.push(b); this.tween(.35, k => { b.a = 1 - k; }).then(() => this.beams.splice(this.beams.indexOf(b), 1)); this.burst(x + 1, y + 1, 7, ['#fff', '#ff9bf0', '#ff4fd0'], 34, { g: 0 }); } else this.burst(x + 1, y + 1, 8, ['#fff', '#7dff9e'], 26, { g: 0 }); }

  // ---------- 描く ----------
  draw(dt) {
    const S = this.stage, B = S.base, G = S.glow; S.begin(); B.globalAlpha = G.globalAlpha = 1;
    if (this.mode === 'cell') this.drawCell(B, G); else { const off = Math.round(this.alt * this.ALT); if (this.alt < .99) this.drawCastle(B, G, off, dt); if (this.alt > .3) this.drawSpace(B, G, off - this.ALT); }
    for (const b of this.beams) this.drawBeam(G, b);
    for (const p of this.ps) { const g = p.smoke ? B : G; g.globalAlpha = clamp(p.life * 2.2); g.fillStyle = p.c; g.fillRect(p.x | 0, p.y | 0, p.s, p.s); } B.globalAlpha = G.globalAlpha = 1;
    const j = this.shake > .2 ? [(Math.random() - .5) * this.shake, (Math.random() - .5) * this.shake] : [0, 0], off = Math.round(this.alt * this.ALT), v = clamp(this.volt / 3), cell = this.mode === 'cell' ? 1 : 0;
    S.render({ scene: { t: this.t, alt: off, altMax: this.ALT, water: this.water, storm: cell ? 0 : this.storm * (1 - this.alt), flash: this.flash, mode: cell, volt: v, moon: [this.moon[0], this.moon[1] + off] }, final: { t: this.t, alt: off, water: this.water, storm: this.storm, iris: this.irisR, mode: cell, rain: clamp(this.storm * 1.3 - .3) * (1 - this.alt), calm: calm ? 1 : 0, eye: this.eye, jolt: j } });
  }
  drawBeam(g, b) { const len = b.thin ? 60 : this.H + 40, dx = .42, sx = b.x + 2 + len * dx, sy = b.y + 2 - len, n = len * b.k; g.globalAlpha = b.a; for (let i = 0; i < n; i++) { const x = sx - i * dx, y = sy + i; g.fillStyle = '#ff4fd0'; if (!b.thin) g.fillRect(x - 1 | 0, y | 0, 4, 1); g.fillStyle = '#ffffff'; g.fillRect(x | 0, y | 0, b.thin ? 1 : 2, 1); } if (b.k < 1) { g.fillStyle = '#fff'; g.fillRect((sx - n * dx | 0) - 2, (sy + n | 0) - 2, 6, 6); } g.globalAlpha = 1; }

  drawCastle(B, G, off, dt) {
    const { W, t, tx, ty, water } = this, y0 = off, v = clamp(this.volt / 3), power = this.volt < .25 ? 0 : .3 + .7 * v;
    B.drawImage(this.bg[0], 0, water - 70 + y0 - Math.round(off * .06)); B.drawImage(this.bg[1], 0, water - 42 + y0);
    // 月（電池）と、塔へ流れる電流
    const [mx, my] = this.moon, c = COINS[Math.min(3, Math.floor(this.age * 3.99))]; B.drawImage(c, mx - 29, my - 29 + y0); G.globalAlpha = .08 + .84 * v ** 1.4 * (1 - this.age * .35); G.drawImage(c, mx - 29, my - 29 + y0); G.globalAlpha = 1;
    if (this.wide || W > 170) { const ex = tx + T1.cx, ey = ty + y0; for (let i = 0; i < 26; i++) { const k = (i / 26 + t * .05 * (.4 + v)) % 1; if (i / 26 > v + .02) continue; const x = mx - 24 + (ex - mx + 24) * k, y = my + 10 + y0 + (ey - my - 10 - y0) * k - Math.sin(k * 3.14) * 16; G.fillStyle = i % 3 ? '#ffd980' : '#fffbe0'; G.globalAlpha = .35 + .5 * Math.sin(k * 3.14); G.fillRect(x | 0, y | 0, 1, 1); } G.globalAlpha = 1; }
    // 遠くの塔：冒険の書2と3
    if (this.wide || W > 340) this.others.forEach((o, n) => { if (n && W * .895 < this.ax + 106) return; const T = FAR_T[n], x = [Math.max(this.ax + 62, W * .74), W * .895][n] | 0, y = water - 5 - T.H + y0 - n * 2; B.drawImage(ISLE_S[n], x - 28 + (n ? 6 : 0), water - 8 + y0); B.drawImage(T.cv, x, y); for (let f = 0; f < 16; f++) for (let i = 0; i < 8; i++) if (o.bit(f, i)) { G.globalAlpha = power * .9; G.fillStyle = n ? '#ffd08a' : '#ffc060'; G.fillRect(x + T.wx + (7 - i) * 3, y + T.wy + f * 3, 2, 2); } G.globalAlpha = 1; });
    const ix = tx - 76; B.drawImage(ISLE, ix, water - 10 + y0); if (this.wide) for (const [a, b] of [[-64, 0], [-50, 2], [118, 1], [132, 0]]) B.drawImage(tree, tx + a, water - 30 + b + y0);
    else B.drawImage(tree, tx - 62, water - 29 + y0);
    // 検査ビットの塔は、修理係をえらぶとせり上がる
    if (this.annex > .01) { const h = Math.round(AN.H * ease(this.annex)), ay = water - 7 - h + y0; B.drawImage(AN.cv, 0, 0, AN.W, h, this.ax, ay, AN.W, h); if (this.annex < 1) this.burst(this.ax + Math.random() * AN.W, water - 8 + y0, 1, ['#8a93b5'], 16); }
    B.drawImage(T1.cv, tx, ty + y0);
    // 旗
    for (let i = 0; i < 11; i++) { B.fillStyle = this.storm > .5 ? '#7d5ad0' : '#ff5a4d'; B.fillRect(tx + T1.cx + 1 + i, ty + y0 + 1 + Math.round(Math.sin(t * (4 + this.storm * 9) - i * .6) * i * .12), 1, 5 - (i > 8 ? 1 : 0)); }
    // 窓のあかり
    const eccOn = this.annex > .95;
    for (let f = 0; f < FLOORS; f++) for (let i = 0; i < (eccOn ? 13 : 8); i++) {
      const k = f * 13 + i, on = this.book.bit(f, i); this.lum[k] += (on - this.lum[k]) * Math.min(1, dt * 14); const [x, yy] = this.win(f, i), y = yy + y0, wob = v < .75 ? (Math.sin(t * 23 + k * 7.3) > .1 + v ? .45 : 1) : 1, a = this.lum[k] * power * wob * (.88 + .12 * Math.sin(t * 2 + k * 1.7));
      if (a > .03) { G.globalAlpha = a; G.fillStyle = i > 7 ? ECCC : f === 15 ? SUMC : AMBER; G.fillRect(x, y, 4, 4); G.fillStyle = i > 7 ? '#eafff0' : f === 15 ? '#f0feff' : '#ffe28c'; G.fillRect(x + 1, y + 1, 2, 2); }
      if (this.book.bit(f, i) !== this.book.good(f, i) && !this.book.empty && !this.erasing) { G.globalAlpha = .55 + .45 * Math.sin(t * 7 + k); G.fillStyle = BAD; frame(G, x - 1, y - 1, 6); }
    }
    G.globalAlpha = 1; if (this.hover) { const [x, y] = this.win(...this.hover); G.fillStyle = '#fff'; frame(G, x - 1, y - 1 + y0, 6); }
    for (const [f, m] of this.marks) { const [x, y] = this.win(f, m.i ?? 7), w = m.i === undefined ? 48 + (eccOn ? 0 : 0) : 6; G.fillStyle = m.c; G.fillRect(x - 1, y - 2 + y0, w, 1); G.fillRect(x - 1, y + 5 + y0, w, 1); G.fillRect(x - 2, y - 1 + y0, 1, 6); G.fillRect(x - 1 + w, y - 1 + y0, 1, 6); if (m.i !== undefined) { G.globalAlpha = .7; G.fillRect(x + 1, y - 7 + y0, 2, 4); G.fillRect(x + 1, y + 7 + y0, 2, 4); G.fillRect(x - 7, y + 1 + y0, 4, 2); G.fillRect(x + 7, y + 1 + y0, 4, 2); G.globalAlpha = 1; } }
    // 門・門番・勇者
    const gx = tx + T1.cx - 6, gy = water - 7 - 17 + y0, open = this.door; if (open < 1) { const w = Math.round(13 * (1 - open)); if (w) B.drawImage(door, 0, 0, w, 17, gx, gy, w, 17); } if (open > .02) { G.globalAlpha = open * .95; G.fillStyle = '#ffd980'; G.fillRect(gx + Math.round(13 * (1 - open)), gy + 3, Math.round(13 * open), 14); G.globalAlpha = 1; }
    const s = this.scan; if (s) { const y = this.win(s.f, 7)[1]; G.globalAlpha = .26; G.fillStyle = s.c; G.fillRect(tx + 5, y - 1 + y0, T1.W - 10, 6); if (eccOn) G.fillRect(this.ax + 5, y - 1 + y0, AN.W - 10, 6); G.globalAlpha = 1; }
    if (this.guard !== 'none') { const im = this.guard === 'sum' ? knight : owl, fly = this.guardY, bx = tx + T1.W - 4 - Math.round(fly ? 0 : 6), by = fly ? this.gy + (s ? s.f : 0) * 6 - 6 : water - 8 - im.height; this._gy = this._gy === undefined || !fly && !this._fly ? by : this._gy + (by - this._gy) * Math.min(1, dt * 14); this._fly = fly; const px = fly && this.guard === 'ecc' ? this.ax - 10 : bx, y = Math.round(this._gy + (fly ? Math.sin(t * 5) : 0)) + y0; if (fly) { B.fillStyle = '#6b4a2a'; B.fillRect(px, y + im.height, 15, 3); B.fillStyle = '#c9b48a'; B.fillRect(px + 7, ty + 26 + y0, 1, Math.max(0, y - ty - 26 - y0)); } B.drawImage(im, px, y); G.fillStyle = '#ffe27a'; G.fillRect(px - 2, y + 9, 3, 4); }
    const a = this.actor; if (a.on) { const step = a.walk ? (t * 8 | 0) & 1 : 0, x = Math.round(tx + T1.cx + a.x), y = water - 7 - 15 + y0 - (step ? 1 : 0), im = a.bad ? heroBad : hero[step]; if (a.bad) for (let i = 0; i < 15; i += 3) { const q = Math.sin(t * 11 + i * 2.7) > .3 ? Math.round(Math.sin(t * 31 + i) * 4) : 0; B.drawImage(im, 0, i, 14, 3, x + q, y + i, 14, 3); if (q) { G.fillStyle = i % 2 ? '#ff3df0' : '#3dffd0'; G.globalAlpha = .7; G.fillRect(x + q * 2, y + i, 5, 1); G.globalAlpha = 1; } } else B.drawImage(im, x, y); }
  }

  drawCell(B, G) {
    const { cellX: cx, cellY: cy, cellK: k, W, H, t } = this, V = this.cell.V, U = x => cy + 6 - cellEnergy(x, V) * 27, lo = 0, hi = W, bright = clamp(V / 3), xs = stablePoint(V), bx = cx + this.cell.x * k, w1 = clamp(.5 + this.cell.x / (2 * Math.max(xs, .6)));
    // うしろの大きな窓：左が0、右が1
    for (const [n, x, a, c] of [[0, cx - 2.55 * k, 1 - w1, '#5f8dff'], [1, cx + 2.55 * k, w1, '#ffb545']]) {
      const w = 34, h = 40, x0 = Math.round(x - w / 2), y0 = cy - 62; B.fillStyle = '#7d88ad'; B.fillRect(x0 - 4, y0 - 4, w + 8, h + 8); B.fillStyle = '#c6d2ea'; B.fillRect(x0 - 4, y0 - 4, w + 8, 2); B.fillStyle = '#080a1c'; B.fillRect(x0, y0, w, h);
      G.globalAlpha = a * bright * (n ? .95 : .35); G.fillStyle = c; G.fillRect(x0, y0, w, h); G.globalAlpha = Math.max(.3, a) * (.4 + .6 * bright); G.fillStyle = a > .5 ? '#ffffff' : '#7d88ad'; G.save(); G.translate(x0 + 11, y0 + 10); G.scale(4, 4); digits(G, n, 0, 0); G.restore(); G.globalAlpha = 1; B.fillStyle = '#7d88ad';
    }
    // 回路の式から求めた地形
    for (let x = lo; x < hi; x++) {
      const u = (x - cx) / k, y = Math.round(Math.min(U(u), H)), f = clamp(u / 2.4 * .5 + .5), warm = f > .5; for (let yy = y; yy < H; yy++) { const d = yy - y, b = ((x & 3) + (yy & 3) * 2) % 4; let c = d < 2 ? (warm ? '#ffe9b0' : '#c4dcff') : d < 9 + b * 2 ? (warm ? '#c98a4a' : '#5f7fd0') : d < 26 + b * 3 ? (warm ? '#8a5560' : '#4a58a4') : d < 52 + b * 4 ? '#4c3d78' : '#2c2a58'; if (d > 9 && (x * 3 + yy * 7) % 41 === 0) c = '#9aa7c9'; B.fillStyle = c; B.fillRect(x, yy, 1, 1); }
      G.globalAlpha = .3 + .55 * bright * (.6 + .4 * Math.sin(x * .1 - t * 3 * Math.sign(-u || 1))); G.fillStyle = warm ? '#ffb545' : '#5f8dff'; G.fillRect(x, y, 1, 1);
    }
    // 山の高さ
    if (xs > .2) { const y1 = Math.round(U(xs)), y0 = Math.round(U(0)); G.globalAlpha = .75; G.fillStyle = '#fff'; for (let x = cx - xs * k | 0; x < cx + xs * k; x += 4) G.fillRect(x, y1 - 1, 1, 1); for (let y = y0 - 2; y < y1; y += 3) G.fillRect(cx, y, 1, 1); G.globalAlpha = 1; }
    const y = Math.round(U(this.cell.x)) - 7, col = this.cell.bit ? ['#ffb545', '#fff0b8'] : ['#5f8dff', '#e4eeff']; for (const [r, c] of [[6, col[0]], [4, col[1]], [2, '#ffffff']]) { G.globalAlpha = .45 + .55 * bright; G.fillStyle = c; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); G.fillRect(Math.round(bx) - w, y + j, w * 2 + 1, 1); } } G.globalAlpha = 1; this.ball = [bx, y];
  }
  async strikeCell(q) {
    const [x, y] = this.ball, b = { x: x - 2, y: y - 4, k: 0, a: 1 }; this.beams.push(b); await this.tween(.2, k => { b.k = k; }); const flipped = this.cell.strike(q);
    for (let i = 0; i < 10 + q * 9; i++) { const m = i & 1, a = Math.random() * 6.28, v = 20 + Math.random() * 50; this.ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10, g: 0, life: .6 + Math.random() * .8, s: 2, c: m ? '#ff6b5e' : '#5fc8ff' }); } this.flash = calm ? .05 : .18; this.quake(1 + q);
    this.tween(.4, k => { b.a = 1 - k; }).then(() => this.beams.splice(this.beams.indexOf(b), 1)); await this.wait(.7); return flipped;
  }

  drawSpace(B, G, off) {
    const [cx, cy] = this.sat, o = this.orbit, p = this.sp, ww = this.wing.width, t = this.t, bob = off; const X = cx, Y = cy + bob;
    B.fillStyle = '#9facca'; B.fillRect(X - 24, Y - 2, 48, 4); B.drawImage(satBody, X - 19, Y - 34); B.drawImage(this.wing, X - 21 - ww, Y - 8 * p); B.drawImage(this.wing, X + 21, Y - 8 * p);
    G.fillStyle = (t % 1.6) < .2 ? '#ff5a4d' : '#5a1e2a'; G.fillRect(X - 1, Y - 36, 2, 2); const hp = o.health; G.fillStyle = hp > .9 ? '#7dff9e' : hp > .6 ? '#ffe27a' : '#ff5a4d'; G.fillRect(X - 8, Y - 12, Math.round(16 * hp), 3); G.globalAlpha = .8; digits(G, String(Math.round(hp * 100)), X - 6, Y - 7); G.globalAlpha = 1;
    for (let w = 0; w < 32; w++) {
      const e = o.err[w], bad = !o.readable(w); for (let i = 0; i < 13; i++) { const [x, y0] = this.word(w, i), y = y0 + bob, chk = i > 7; if (chk && !o.ecc) continue; const good = Math.abs(Math.sin(w * 12.9898 + i * 78.233) * 43758.5453) % 1 < .5 ? 1 : 0, wrong = e >> i & 1, on = good ^ wrong; if (on && !bad) { G.globalAlpha = .85; G.fillStyle = chk ? ECCC : AMBER; G.fillRect(x, y, p - 1, p - 1); if (p > 4) { G.fillStyle = chk ? '#eafff0' : '#fff0b8'; G.fillRect(x + 1, y + 1, 2, 2); } } if (wrong) { G.globalAlpha = .6 + .4 * Math.sin(t * 9 + w); G.fillStyle = BAD; G.fillRect(x, y, p - 1, p - 1); } }
      if (bad) { const [x, y] = this.word(w, 0); G.globalAlpha = .28 + .1 * Math.sin(t * 5 + w); G.fillStyle = '#ff2a3d'; G.fillRect(x, y + bob, (o.ecc ? 13 : 8) * p - 1, p - 1); }
    }
    G.globalAlpha = 1; if (o.ecc && o.scrub) { const w = Math.min(31, o.at | 0), [x, y] = this.word(w, 0); G.fillStyle = '#7dff9e'; G.globalAlpha = .9; G.fillRect(x - 1, y - 1 + bob, 13 * p + 1, 1); G.fillRect(x - 1, y + p - 1 + bob, 13 * p + 1, 1); B.drawImage(owl, w < 16 ? x - 16 : x + 13 * p + 2, y - 5 + bob); } G.globalAlpha = 1;
  }
}
const frame = (g, x, y, n) => { g.fillRect(x, y, n, 1); g.fillRect(x, y + n - 1, n, 1); g.fillRect(x, y + 1, 1, n - 2); g.fillRect(x + n - 1, y + 1, 1, n - 2); };
function rand16(s) { let x = s; return Uint8Array.from({ length: 16 }, () => (x = x * 73 + 41 & 0xffff) >> 5 & 255); }
