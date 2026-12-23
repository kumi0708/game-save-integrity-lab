import test from 'node:test';
import assert from 'node:assert/strict';
import { Book, Cell, HERO, Orbit, SUM, barrier, cellForce, checksum, decode, eccBits, eccDecode, inspect, nameText, popcount, rng, stablePoint, CELL } from '../js/core.js';

test('冒険の書は読みもどせて、名前は日英どちらでも読める', () => {
  const d = decode(HERO); assert.equal(d.lv, 42); assert.equal(d.hp, 318); assert.equal(d.gold, 21870);
  assert.equal(nameText(d.name, 'ja'), 'トモシビ'); assert.equal(nameText(d.name, 'en'), 'LUMI'); assert.equal(checksum(HERO), HERO[SUM]);
});
test('ECC：全256値で、1ビットは必ず直り、2ビットは必ず見つかる', () => {
  for (let v = 0; v < 256; v++) { const c = eccBits(v), hit = (a) => { let x = v, y = c; for (const i of a) i < 8 ? x ^= 1 << i : y ^= 1 << i - 8; return eccDecode(x, y); };
    assert.equal(hit([]).state, 'ok');
    for (let i = 0; i < 13; i++) { const r = hit([i]); assert.deepEqual([r.state, r.v, r.c, r.bit], ['fixed', v, c, i]); for (let j = i + 1; j < 13; j++) assert.equal(hit([i, j]).state, 'double'); } }
});
test('同じ1ビットの傷でも、門番しだいで結末が変わる', () => {
  const b = new Book(); b.flip(4, 7);
  assert.deepEqual(['none', 'sum', 'ecc'].map(g => inspect(b, g).ending), ['warped', 'erased', 'healed']); assert.equal(decode(b.b).lv, 170);
});
test('どの1ビットが反転しても、チェックサムは気づく', () => { for (let f = 0; f < 16; f++) for (let i = 0; i < 8; i++) { const b = new Book(); b.flip(f, i); assert.equal(inspect(b, 'sum').ending, 'erased'); } });
test('打ち消し合う2か所はチェックサムをすりぬけ、ECCなら直る', () => { const b = new Book(); for (const p of b.cancelPair(rng(1))) b.flip(...p); assert.equal(inspect(b, 'sum').ending, 'slipped'); assert.equal(inspect(b, 'ecc').ending, 'column'); });
test('接触不良は1列に並び、ECCなら各階1か所なので直る', () => { const b = new Book(), h = b.shock(3, 6); assert.ok(h.length > 3); assert.ok(h.every(p => p[1] === 6)); assert.equal(inspect(b, 'ecc').ending, 'column'); });
test('ECCも3か所の傷では直しまちがえる', () => { const b = new Book(); for (const p of b.trickTriple()) b.flip(...p); assert.equal(inspect(b, 'ecc').ending, 'misfix'); });
test('電池：2.0V以上なら守られ、下がるほど壊れ、電圧を戻しても直らない', () => {
  const b = new Book(); assert.equal(b.sag(2).length, 0); b.sag(1.5); const n = b.broken(); assert.ok(n > 0); b.sag(0); assert.ok(b.broken() > n); const m = b.broken(); b.sag(3); assert.equal(b.broken(), m); assert.equal(inspect(b, 'ecc').ending, 'refused');
});
test('窓の中：電圧が足りる間だけ、谷が2つある', () => {
  assert.equal(stablePoint(1.1), 0); const x = stablePoint(3); assert.ok(x > 2.5); assert.ok(Math.abs(cellForce(x, 3)) < 1e-9); assert.ok(barrier(3) > barrier(2) && barrier(2) > barrier(1.4)); assert.ok(CELL.vmin < 2);
  const c = new Cell(); assert.equal(c.strike(x * .9), false); c.write(1); assert.equal(c.strike(x * 1.1), true);
});
test('宇宙：見回りつきECCは、ECCなしよりデータを守る', () => {
  const run = (ecc, scrub) => { const o = new Orbit(rng(5)); Object.assign(o, { ecc, scrub, rate: 1.2 }); for (let i = 0; i < 60 * 60; i++) o.step(1 / 60); return o.health; };
  const a = run(true, true), b = run(true, false), c = run(false, false); assert.ok(a > b && b > c, [a, b, c].join()); assert.equal(popcount(255), 8);
});
