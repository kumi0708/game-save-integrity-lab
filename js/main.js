// =============================================================
// main.js — 操作と演出の進行。core.js の判定を、順番に見せていく
// =============================================================
import { ENDINGS, FLOORS, barrier, decode, inspect, nameText, stablePoint, sumSteps } from './core.js';
import { World } from './world.js';
import { T } from './i18n.js';
import { isSoundOn, setSound, sfx } from './sound.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], body = document.body;
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* 保存できなくても遊べる */ } } };
let lang = new URLSearchParams(location.search).get('lang') ?? store.get('night-lang') ?? 'ja'; if (!T[lang]) lang = 'ja';
const t = () => T[lang], world = new World($('#stage')), got = new Set(JSON.parse(store.get('night-endings') ?? '[]').filter(e => ENDINGS.includes(e)));
let busy = false, snap = null, last = null, said = () => t().say.start, orbitSay = 'space';

// ---------- 表示 ----------
const say = f => { said = f; $('#say').textContent = f(); };
const floorName = f => t().floors[f] + (f < 4 ? ' ' + (f + 1) : '');
function toast(kind, cls) { const e = $('#toast'); e.textContent = t().toast[kind]; e.className = 'show ' + cls; clearTimeout(toast.id); toast.id = setTimeout(() => { e.className = cls; }, 2600); }
const floors = Array.from({ length: FLOORS }, () => { const li = document.createElement('li'); li.append(document.createElement('span'), document.createElement('b')); $('#floors').append(li); return li; });
function refresh() {
  const b = world.book, L = t(), d = decode(b.b), s = decode(b.src), blank = b.empty;
  floors.forEach((li, f) => { const c = nameText([b.b[f]], lang); li.firstChild.textContent = f < 4 ? `${L.floors[f]} ${blank ? '' : c}` : L.floors[f]; li.lastChild.textContent = b.b[f]; li.className = (f === 15 ? 'sum ' : '') + (!blank && b.b[f] !== b.src[f] ? 'bad ' : '') + (world.scan?.f === f ? 'on' : ''); });
  const row = (k, v, bad) => `<span>${L.st[k]}</span><b class="${bad && !blank ? 'bad' : ''}">${blank ? '—' : v}</b>`, nm = nameText(d.name, lang).replace(/[&<]/g, c => c === '&' ? '&amp;' : '&lt;');
  $('#status').innerHTML = `<div class="who"><b class="${!blank && nm !== nameText(s.name, lang) ? 'bad' : ''}">${blank ? L.empty : nm}</b></div>` + row('lv', d.lv, d.lv !== s.lv) + row('hp', d.hp, d.hp !== s.hp) + row('mp', d.mp, d.mp !== s.mp) + row('gold', d.gold.toLocaleString() + ' G', d.gold !== s.gold) + row('place', L.places[d.place % 8], d.place !== s.place) + row('hours', d.hours + ' ' + L.h, d.hours !== s.hours) + row('friends', `<i class="pals" style="font-style:normal">${[...Array(8)].map((_, i) => d.friends >> 7 - i & 1 ? '●' : '○').join('')}</i>`, d.friends !== s.friends);
  $('#voltOut').textContent = world.volt.toFixed(2) + 'V'; if (document.activeElement !== $('#volt') || busy) $('#volt').value = world.volt;
  $$('#guards .btn').forEach(e => e.setAttribute('aria-pressed', e.dataset.g === world.guard)); $('#found').textContent = `${got.size}/8`;
  $$('#deck .only-castle button, #deck .only-castle input, #tabs button').forEach(e => { e.disabled = busy; }); $('#rewind').disabled = busy || !snap;
  // 次の一手を光らせる：宇宙線 → ひらく → 巻き戻す → 修理係 → ひらく
  const hurt = b.broken() > 0 && !blank, hint = body.classList.contains('title') || got.has('healed') ? '' : last && snap ? '#rewind' : !hurt ? (blank ? '#save' : '#ray') : got.has('erased') && world.guard !== 'ecc' ? '#guards [data-g=ecc]' : '#load';
  $$('.next').forEach(e => e.classList.remove('next')); if (hint) $(hint).classList.add('next');
}
function place() { // 塔の各階に札をそろえる
  const o = $('#floors'), s = world.s, right = world.tx + 4, mob = !world.wide; o.style.left = '0'; o.style.width = right * s - 6 + 'px'; o.style.top = world.gy * s + 'px'; o.style.fontSize = Math.min(18, 6 * s * (mob ? .92 : .84)) + 'px'; o.style.lineHeight = 6 * s + 'px';
}
function resize() { const v = $('#view'), wide = innerWidth > 960; if (!wide) v.style.setProperty('--vh', Math.max(384, Math.min(430, innerHeight * .48)) + 'px'); world.layout(v.clientWidth, v.clientHeight, wide); if (wide && body.classList.contains('title')) { /* タイトルでは塔を右へ寄せる */ const d = Math.round(world.W * .56) - world.tx; world.tx += d; world.ax += d; world.moon[0] = Math.round(world.W * .88); } else if (!wide && body.classList.contains('title')) { world.tx = Math.round(world.W / 2 - 34); world.ax = world.tx + 69; } place(); }
function texts() {
  document.documentElement.lang = lang; const L = t(); document.title = L.title; $$('[data-t]').forEach(e => { const v = L[e.dataset.t]; e.dataset.t === 'logo' ? e.innerHTML = v : e.textContent = v; });
  $('#sound').textContent = L.sound(isSoundOn()); $('#lang').textContent = L.lang; $('#stage').setAttribute('aria-label', L.aria); $$('#guards .btn').forEach(e => { e.textContent = L.g[e.dataset.g]; }); $$('#rads .btn').forEach((e, i) => { e.textContent = L.rads[i]; }); $$('#protect .btn').forEach(e => { e.textContent = L.prot[e.dataset.p]; });
  cards(); say(said); refresh(); gauge();
}
function cards() {
  $('#cards').replaceChildren(...ENDINGS.map(k => { const e = document.createElement('button'), [a, b] = t().cards[k]; e.className = 'card' + (got.has(k) ? ' got' : ''); e.dataset.id = k; const h = document.createElement('b'), p = document.createElement('span'); h.textContent = got.has(k) ? a : '？？？'; p.textContent = b; e.append(h, p); e.onclick = () => { $('#album').close(); replay(k); }; return e; }));
}

// ---------- 塔の操作 ----------
async function act(f) { if (busy) return; busy = true; refresh(); try { await f(); } finally { busy = false; refresh(); } }
const wait = d => world.wait(d);
function calmDown() { world.stormTo = 0; world.marks.clear(); world.actor = { x: -26, bad: 0, on: true }; world.door = 0; last = null; }
async function ray(f, i) {
  if (world.book.empty) relight(); if (last) { calmDown(); snap = null; } if (f === undefined) { f = Math.random() * 15 | 0; i = Math.random() * 8 | 0; }
  sfx.ray(); const a = world.book.b[f]; await world.ray(f, i); const b = world.book.b[f]; say(() => i > 7 ? t().say.rayE : t().say.ray(floorName(f), a, b)); refresh(); await wait(.35);
}
async function kick(from = 2 + Math.random() * 5 | 0, line) {
  if (world.book.empty) relight(); if (last) { calmDown(); snap = null; } const off = i => { let n = 0; for (let f = from; f < 16; f++) n += !(world.book.b[f] >> i & 1); return n; }; line ??= [...Array(8).keys()].sort((a, b) => off(b) - off(a))[Math.random() * 3 | 0];
  const n = off(line); sfx.kick(); await world.kick(from, line, f => { sfx.line(f); refresh(); }); say(() => t().say.kick(n)); refresh();
}
function relight() { world.book.save(); world.others.forEach(o => o.save()); world.volt = 3; world.age = 0; snap = null; calmDown(); }
function volt(v) { if (last) { calmDown(); snap = null; } const up = v > world.volt; world.setVolt(v); const n = world.book.broken(); say(() => up && n ? t().say.voltBack(n) : t().say.volt(n)); refresh(); }
const scanRow = (f, c) => { world.scan = f === null ? null : { f, c }; refresh(); };

/** 冒険の書をひらく：判定は inspect() が一瞬で終え、ここで順番に演じる */
async function load() {
  const { book } = world, L = () => t(); calmDown(); if (world.volt < 2.95) { const v = world.volt; await world.tween(.7, k => { world.volt = v + (3 - v) * k; }); if (book.broken()) { say(() => L().say.power); refresh(); await wait(1.1); } }
  snap = book.snapshot(); const g = world.guard, r = inspect(book, g), e = r.ending; world.actor.on = true;
  if (g !== 'none' && e !== 'empty') { // 門番が上から1階ずつ調べる
    world.guardY = 1; const steps = sumSteps(book.b);
    for (let f = 0; f < FLOORS; f++) {
      scanRow(f, g === 'sum' ? '#5fe6ff' : '#7dff9e'); sfx.scan(f);
      if (g === 'sum') { if (f < 15) say(() => L().say.sum(steps[f])); await wait(.1); } else {
        const q = r.rows[f]; if (f === 0) say(() => L().say.scan);
        if (q.state === 'fixed') { world.marks.set(f, { i: q.bit, c: '#fff' }); say(() => L().say.fix(floorName(f))); sfx.find(); await wait(e === 'healed' || e === 'misfix' ? .7 : .22); book.b[f] = q.v; book.c[f] = q.c; const [x, y] = world.win(f, q.bit); world.burst(x + 2, y + 2, 18, ['#fff', '#7dff9e'], 45); sfx.fix(); refresh(); await wait(.25); world.marks.delete(f); }
        else if (q.state === 'double') { world.marks.set(f, { c: '#ff5a4d' }); say(() => L().say.dbl(floorName(f))); sfx.find(); await wait(.14); } else await wait(.07);
      }
    }
    if (g === 'sum') { say(() => r.erase ? L().say.mismatch(r.calc, r.kept) : L().say.sum(r.calc)); await wait(r.erase ? 1.1 : .5); }
    scanRow(null); world.guardY = 0;
  }
  if (r.erase) { // 0で上書き：上の階から、あかりを消していく
    world.stormTo = 1; world.bolt(1); world.quake(6); sfx.thunder(); await wait(.7); world.erasing = true;
    for (let f = 0; f < FLOORS; f++) { await world.snuff(f); sfx.snuff(f); refresh(); await wait(.085); } world.erasing = false; world.bolt(.7); sfx.curse(); toast('erased', 'ng'); await wait(2.5); say(() => L().say.erased(r.broken));
  } else if (r.open) {
    const bad = e !== 'safe' && e !== 'healed' && e !== 'column'; await world.tween(.35, k => { world.door = k; }); world.actor.walk = true; await world.tween(.8, k => { world.actor.x = -26 + 19 * k; }); world.actor.on = false; await wait(.3);
    world.actor = { x: -7, bad: bad ? 1 : 0, on: true, walk: true }; await world.tween(.7, k => { world.actor.x = -7 - 24 * k; }); world.actor.walk = false;
    if (bad) { world.stormTo = .45; sfx.glitch(); toast(e, 'odd'); } else { sfx.fanfare(); world.fireworks(); toast(e, 'ok'); }
    const lv = book.b[4]; say(() => e === 'warped' ? (lv !== 42 ? L().say.warped(lv) : L().say.warped0) : e === 'column' ? L().say.column(r.fixed) : L().say[e]); await wait(.8);
  } else { sfx.deny(); world.quake(2); toast(e, 'ng'); say(() => e === 'refused' ? L().say.refused(r.bad) : L().say.empty); await wait(.8); if (e === 'empty') snap = null; }
  if (e === 'safe') snap = null; last = e; if (ENDINGS.includes(e)) { got.add(e); store.set('night-endings', JSON.stringify([...got])); cards(); }
}
function setGuard(g) { if (last) { if (snap && last !== 'safe') world.book.restore(snap); calmDown(); snap = null; } world.guard = g; sfx.ok(); say(() => t().say.g[g]); refresh(); }

/** 図鑑のカード：条件をそろえて最後まで再現する */
async function replay(k) {
  if (busy) return; leaveTitle(); await go('castle');
  await act(async () => {
    relight(); const guard = { safe: 'sum', warped: 'none', erased: 'sum', slipped: 'sum' }[k] ?? 'ecc'; world.guard = guard; say(() => t().say.save); refresh(); await wait(guard === 'ecc' ? 1 : .5);
    if (['warped', 'erased', 'healed'].includes(k)) await ray(4, 7); if (k === 'column') await kick(3, 6);
    if (k === 'slipped') for (const p of world.book.cancelPair()) await ray(...p); if (k === 'misfix') for (const p of world.book.trickTriple()) await ray(...p);
    if (k === 'refused') { await world.tween(2, q => { world.setVolt(3 - 2.4 * q); refresh(); }); const n = world.book.broken(); say(() => t().say.volt(n)); } await wait(.9); await load();
  });
}

// ---------- 場面の切りかえ ----------
async function go(mode) {
  if (world.mode === mode || busy) return; busy = true; $$('#tabs button').forEach(e => { e.disabled = true; }); sfx.rise(); const swap = () => { body.classList.remove('castle', 'cell', 'space'); body.classList.add(mode); $$('#tabs button').forEach(e => e.setAttribute('aria-current', e.dataset.mode === mode)); say(mode === 'castle' ? () => t().say.start : mode === 'cell' ? () => t().say.cell : () => t().say[orbitSay]); gauge(); };
  if (world.mode === 'castle') { calmDown(); snap = null; } const p = world.go(mode); setTimeout(swap, 420); await p; busy = false; refresh();
}
function gauge() {
  const L = t().gauge; if (world.mode === 'cell') { const V = world.cell.V, q = stablePoint(V); $('#gauge').innerHTML = `<span>${L.now}</span><b class="big">${world.cell.holds ? world.cell.bit : L.lost}</b><span>${L.depth}</span><b>${(q ? barrier(V) / barrier(3) * 100 : 0).toFixed(0)}%</b><span>${L.need}</span><b>${q.toFixed(1)}</b>`; $('#cellVoltOut').textContent = V.toFixed(2) + 'V'; $('#cellQOut').textContent = (+$('#cellQ').value).toFixed(1); }
  if (world.mode === 'space') { const o = world.orbit, h = o.health; $('#gauge').innerHTML = `<span>${L.read}</span><b class="big ${h < .6 ? 'bad' : ''}">${Math.round(h * 100)}%</b><span>${L.hits}</span><b>${o.hits}</b><span>${L.fixed}</span><b>${o.fixed}</b>`; $$('#rads .btn').forEach(e => e.setAttribute('aria-pressed', +e.dataset.r === o.rate)); const p = o.ecc ? o.scrub ? 'scrub' : 'ecc' : 'none'; $$('#protect .btn').forEach(e => e.setAttribute('aria-pressed', e.dataset.p === p)); }
}
world.onOrbit = ev => { for (const e of ev) if (e.type === 'fix') sfx.cursor(); if (ev.length) gauge(); };
setInterval(() => { if (world.mode === 'cell') gauge(); }, 200);
function leaveTitle() { if (!body.classList.contains('title')) return; body.classList.remove('title'); resize(); say(() => t().say.start); refresh(); }

$('#start').onclick = () => { sfx.ok(); leaveTitle(); };
$('#ray').onclick = () => act(() => ray()); $('#kick').onclick = () => act(() => kick()); $('#load').onclick = () => act(load); $('#volt').oninput = e => { if (!busy) volt(+e.target.value); };
$('#rewind').onclick = () => { if (!snap) return; world.book.restore(snap); calmDown(); snap = null; sfx.back(); say(() => t().say.rewind); refresh(); };
$('#save').onclick = () => act(async () => { relight(); sfx.fix(); say(() => t().say.save); await wait(.3); });
$$('#guards .btn').forEach(e => { e.onclick = () => setGuard(e.dataset.g); });
$$('#tabs button').forEach(e => { e.onclick = () => { if (busy) return; leaveTitle(); go(e.dataset.mode); }; }); $('#tabs button').setAttribute('aria-current', true);
$('#cellVolt').oninput = e => { const c = world.cell; c.V = +e.target.value; world.volt = c.V; say(() => !c.holds ? t().say.cellLow : c.V < 1.8 ? t().say.cellThin : t().say.cell); gauge(); };
$('#cellQ').oninput = gauge; $('#write').onclick = () => { world.cell.write(1 - world.cell.bit); sfx.flip(world.cell.bit); gauge(); };
let striking = false; $('#strike').onclick = async () => { if (striking) return; striking = true; sfx.ray(); const f = await world.strikeCell(+$('#cellQ').value), v = world.cell.bit; if (world.cell.holds) { say(() => f ? t().say.cellFlip(v) : t().say.cellHold); f ? sfx.flip(v) : sfx.back(); } gauge(); striking = false; };
const orbit = (f, s) => { f(world.orbit); orbitSay = s; world.orbit.at = 0; say(() => t().say[s]); sfx.ok(); gauge(); };
$$('#rads .btn').forEach(e => { e.onclick = () => orbit(o => { o.rate = +e.dataset.r; o.wait = 0; }, e.dataset.r > 2 ? 'flare' : 'space'); });
$$('#protect .btn').forEach(e => { e.onclick = () => orbit(o => { o.ecc = e.dataset.p !== 'none'; o.scrub = e.dataset.p === 'scrub'; o.reset(); }, { none: 'noEcc', ecc: 'noScrub', scrub: 'scrub' }[e.dataset.p]); }); $('#orbitReset').onclick = () => orbit(o => o.reset(), orbitSay);
$('#book').onclick = () => { if (!busy) $('#album').showModal(); }; $('#closeAlbum').onclick = () => $('#album').close(); $('#album').onclick = e => { if (e.target === $('#album')) $('#album').close(); };
$('#sound').onclick = () => { setSound(!isSoundOn()); $('#sound').setAttribute('aria-pressed', isSoundOn()); $('#sound').textContent = t().sound(isSoundOn()); sfx.ok(); };
$('#lang').onclick = () => { lang = lang === 'ja' ? 'en' : 'ja'; store.set('night-lang', lang); texts(); };
// 窓を直接さわると、そのビットが反転する
const at = e => { const r = $('#stage').getBoundingClientRect(); return world.pick(e.clientX - r.x, e.clientY - r.y); };
$('#stage').onpointermove = e => { world.hover = world.mode === 'castle' && !busy && !body.classList.contains('title') ? at(e) : null; }; $('#stage').onpointerleave = () => { world.hover = null; };
$('#stage').onclick = e => { const p = at(e); if (!p || busy || body.classList.contains('title')) return; if (world.mode === 'space') { world.orbitFx(world.orbit.hit(...p)); return gauge(); } const b = world.book; if (b.empty) return; if (last) { calmDown(); snap = null; } const a = b.b[p[0]]; b.flip(...p); sfx.flip(b.bit(...p)); const c = b.b[p[0]]; say(() => p[1] > 7 ? t().say.rayE : t().say.flip(floorName(p[0]), a, c)); refresh(); };
addEventListener('resize', resize); resize(); texts();
window.lab = { world, got, replay, go, act, ray, kick, load, isBusy: () => busy };
