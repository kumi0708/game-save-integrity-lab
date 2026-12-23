// README 用の撮影と通し確認。独立した部分を別々の Chrome で同時に4つまで走らせる
// 1部分だけ: node scripts/screenshots.mjs tower ／ 公開版の確認だけ: LAB_URL=https://… CHECK=1 node scripts/screenshots.mjs
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { open, wait } from './browser.mjs';
const PARTS = ['tower', 'tower-en', 'warped', 'slipped', 'column', 'refused', 'misfix', 'safe', 'cell', 'orbit-scrub', 'orbit-ecc', 'orbit-none', 'mobile', 'layers', 'frames'], [, me, part, only = 'ja'] = process.argv, CHECK = !!process.env.CHECK;
if (!part) {
  const q = PARTS.filter(p => !(CHECK && p === 'frames')); let bad = 0; const work = async () => { while (q.length) { const p = q.shift(), t = Date.now(); await new Promise(ok => spawn(process.execPath, [me, ...(p === 'tower-en' ? ['tower', 'en'] : [p])], { stdio: 'inherit' }).on('exit', c => { if (c) bad++; console.log(c ? '失敗' : '成功', p, ((Date.now() - t) / 1000).toFixed(0) + '秒'); ok(); })); } };
  await Promise.all([1, 2, 3, 4].map(work)); process.exit(bad ? 1 : 0);
}
const OUT = new URL('../docs/images/', import.meta.url).pathname, save = (n, b) => { if (!CHECK) writeFileSync(OUT + n + '.png', b); }, mobile = part === 'mobile';
const p = await open({ lang: only, ...(mobile ? { width: 375, height: 812, mobile: true, scale: 2 } : {}) }), shown = () => p.until(`document.querySelector('#toast').classList.contains('show')`);
const view = async (n, clip = { x: 320, y: 48, width: 960, height: 580 }) => save(n, await p.shot(clip)), ended = async e => { await p.idle(); const has = await p.run(`return lab.got.has('${e}')`); if (!has) throw new Error('結末が違う: ' + e); };
const fits = async () => { const o = await p.run(`return [...document.querySelectorAll('#deck .win, #deck .btn, header button')].filter(e=>e.offsetParent&&(e.getBoundingClientRect().right>innerWidth+1||e.getBoundingClientRect().left<-1)).map(e=>e.id||e.textContent)`); if (o.length) throw new Error('はみ出し: ' + o); };
try {
  if (part === 'tower') {
    save('hero-' + only, await p.shot()); await p.click('#start'); await wait(400); await fits(); await p.run('lab.act(()=>lab.ray(4,7))'); await wait(270); await view('ray-' + only); await p.idle(); await p.click('#load'); await wait(1300); await view('sum-' + only);
    await p.until('lab.world.erasing'); await wait(650); await view('erasing'); await shown(); await wait(900); await view('erased-' + only); await ended('erased'); save('screen-' + only, await p.shot());
    await p.click('#rewind'); await p.click('[data-g=ecc]'); await wait(1000); if (await p.run('return lab.world.book.broken()') !== 1) throw new Error('傷が残っていない'); await p.click('#load'); await p.until('lab.world.marks.size'); await wait(350); await view('fix-' + only); await shown(); await wait(1500); await view('healed-' + only); await ended('healed');
  }
  const E = { warped: 0, slipped: 0, column: 0, refused: 0, misfix: 0, safe: 0 };
  if (part in E) { await p.run(`lab.replay('${part}')`); if (part === 'column') { await p.until('lab.world.scan&&lab.world.scan.c==="#ffe27a"&&lab.world.scan.f>13'); await view('kick'); } if (part === 'refused') { await p.until('lab.world.volt<1.25'); await view('battery'); } await shown(); await wait(1100); await view(part); await ended(part); }
  if (part === 'cell') {
    await p.click('#start'); await p.click('[data-mode=cell]'); await p.idle(); await wait(500); await fits(); await view('cell-hold');
    await p.click('#strike'); await wait(330); await view('cell-strike'); await wait(1500); if (await p.run('return lab.world.cell.bit') !== 1) throw new Error('弱い粒子で反転した');
    await p.run(`const q=document.querySelector('#cellQ');q.value=4;q.oninput()`); await p.click('#strike'); await wait(1600); if (await p.run('return lab.world.cell.bit') !== 0) throw new Error('強い粒子で反転しない'); await view('cell-flip');
    await p.run(`const v=document.querySelector('#cellVolt');v.value=1;v.oninput({target:v})`); await wait(1800); await view('cell-low');
  }
  if (part.startsWith('orbit')) { await p.click('#start'); await p.click('[data-mode=space]'); await p.idle(); await wait(400); await fits(); await p.click('[data-r="3"]'); await p.click(`[data-p=${part.slice(6)}]`); await wait(11000); await view(part); console.log(part, await p.run('return lab.world.orbit.health')); }
  if (mobile) { await fits(); if (!await p.run(`const r=document.querySelector('#start').getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.id==='start'`)) throw new Error('開始ボタンが隠れている'); await p.run(`lab.replay('healed')`); await p.until('lab.world.marks.size'); await wait(300); save('mobile', await p.shot()); await ended('healed'); const w = await p.run('return document.documentElement.scrollWidth'); if (w > 375) throw new Error('横にはみ出す ' + w); }
  if (part === 'layers') { // 合成のもとになる2枚と、完成画面
    await p.run(`document.querySelector('#start').click()`); await wait(700); for (const n of ['base', 'glow']) save('layer-' + n, Buffer.from((await p.run(`const s=lab.world.stage[${JSON.stringify(n)}].canvas,c=document.createElement('canvas');c.width=960;c.height=580;const g=c.getContext('2d');g.fillStyle='#0b0a1e';g.fillRect(0,0,960,580);g.imageSmoothingEnabled=false;const k=lab.world.s;g.drawImage(s,-320,0,s.width*k,s.height*k);return c.toDataURL()`)).split(',')[1], 'base64')); await view('layer-final');
  }
  if (part === 'frames') { // GIF の元になる連番。時刻つきで保存する
    mkdirSync(OUT + '_frames', { recursive: true }); await p.click('#start'); await wait(400); let on = true; const t0 = Date.now(), cap = (async () => { while (on) { const t = Date.now() - t0; writeFileSync(OUT + `_frames/${String(t).padStart(6, '0')}.png`, await p.shot()); await wait(40); } })();
    await wait(500); await p.run('lab.act(()=>lab.ray(4,7))'); await p.idle(); await wait(500); await p.click('#load'); await p.idle(); await wait(1200); await p.click('#rewind'); await wait(700); await p.click('[data-g=ecc]'); await wait(1100); await p.click('#load'); await p.idle(); await wait(900); on = false; await cap;
  }
} catch (e) { console.error(part, only, e.message); process.exitCode = 1; }
if (p.errors.length) { console.error(part, p.errors); process.exitCode = 1; } await p.close(); process.exit();
