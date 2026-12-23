// 撮影と通し確認の土台。依存パッケージなし（Node 22 以上と Google Chrome）
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const ROOT = new URL('..', import.meta.url).pathname, TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript' };
export const wait = ms => new Promise(r => setTimeout(r, ms));
export async function open({ width = 1280, height = 760, mobile = false, scale = 1, lang = 'ja', reduce = false } = {}) {
  const server = createServer((q, r) => { const p = q.url.split('?')[0], f = p === '/' ? 'index.html' : p.slice(1); try { const b = readFileSync(join(ROOT, f)); r.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] ?? 'application/octet-stream' }).end(b); } catch { r.writeHead(404).end(); } });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const url = (process.env.LAB_URL ?? `http://127.0.0.1:${server.address().port}/`) + '?lang=' + lang;
  const dir = mkdtempSync(join(tmpdir(), 'lab-')), chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', '--hide-scrollbars', '--mute-audio', `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  let port; for (let i = 0; i < 80 && !port; i++) { await wait(200); try { port = readFileSync(join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { /* 起動待ち */ } }
  const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'), ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let id = 0; const wait4 = new Map(), errors = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) wait4.get(m.id)?.(m); if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text + ' ' + m.params.entry.url); };
  const send = (method, params = {}) => new Promise(r => { wait4.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const run = async s => { const { result } = await send('Runtime.evaluate', { expression: `(async()=>{${s}})()`, awaitPromise: true, returnByValue: true }); if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description); return result.result.value; };
  const until = async (s, ms = 40000) => { const t = Date.now(); while (!(await run(`return !!(${s})`))) { if (Date.now() - t > ms) throw new Error('時間切れ: ' + s); await wait(30); } };
  const shot = async clip => Buffer.from((await send('Page.captureScreenshot', { format: 'png', ...(clip && { clip: { scale: 1, ...clip } }) })).result.data, 'base64');
  for (const m of ['Page', 'Runtime', 'Log']) await send(m + '.enable'); await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile }); if (reduce) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await send('Page.navigate', { url }); await wait(500); await until('window.lab'); await run('await document.fonts.ready'); await wait(900);
  return { send, run, until, shot, errors, click: s => run(`document.querySelector('${s}').click()`), idle: () => until('!lab.isBusy()'), close: async () => { ws.close(); chrome.kill(); server.close(); await wait(400); rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } };
}
