// node render.mjs <NN> prep | check | sheet | shots "1,2" | frames | still <t> | eval <js> | evalimg <js> | video      (NN = short number, e.g. 06)
// prep  : shot list (scripts/"NN title.md") + out/sNN/words.json -> out/sNN/timeline.json / timeline.js
// shots : frames at 10/50/90% of the listed shots, e.g. shots "2,4,17" -> out/sNN/shots.jpg
// check : camera-collision check across every shot
// sheet : contact sheet, one frame per shot -> out/sNN/contact.jpg
// still : the frame at t seconds -> out/sNN/still.jpg
// frames: one frame per second of the finished MP4 -> out/sNN/frames.jpg
// video : every frame at 60 fps (30 with POST=0), piped to ffmpeg with out/sNN/mix.wav -> out/sNN/NN.mp4
// SCALE=2 draws everything at 2160 x 3840 (4K) instead of 1080 x 1920.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import os from 'node:os';
import { spawn } from 'node:child_process';

import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const [ID, mode, arg] = [process.argv[2].padStart(2, '0'), process.argv[3], process.argv[4]];
const OUT = path.join(ROOT, 'out', 's' + ID); fs.mkdirSync(OUT, { recursive: true });
const SCRIPTS = process.env.SCRIPTS_DIR ?? path.join(ROOT, 'scripts'); // one note per short: "NN title.md"
const NOTE = (() => { const f = fs.readdirSync(SCRIPTS).find(f => f.startsWith(ID + ' ') && f.endsWith('.md')); if (f) return path.join(SCRIPTS, f); throw new Error(`no script note "${ID} ....md" in ${SCRIPTS}`); })();
const CHROME = process.env.CHROME ?? ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(f => fs.existsSync(f));
if (!CHROME) throw new Error('Chrome not found: set the CHROME environment variable to its path');
const POST = process.env.POST !== '0'; // post-processing (bloom + depth of field) at 60 fps is the default; POST=0 = the old 30 fps look, files named *.flat.*
const FPS = POST ? 60 : 30, SFX = POST ? '' : '.flat', SCALE = +(process.env.SCALE ?? 1);

// no voice yet: guess the timings from the script, so the shots can be staged and looked at first
function guess(groups, tok) {
  const step = 60 / 221, words = groups.flatMap(tok).map((w, i) => ({ w, s: +(i * step).toFixed(3), e: +((i + 0.9) * step).toFixed(3) })); // 221 words a minute, as in check_scripts.py
  console.log('no words.json yet, so the timings are a guess: run voice.py for the real ones'); return { words, duration: words.at(-1).e };
}

function prep() {
  const md = fs.readFileSync(NOTE, 'utf8');
  const tok = s => s.match(/[A-Za-z0-9']+/g) ?? [];
  const groups = md.split('\n').filter(r => /^\|\s*\d+\s*\|/.test(r)).map(r => r.split('|')[2].trim());
  const wf = path.join(OUT, 'words.json'), { words, duration } = fs.existsSync(wf) ? JSON.parse(fs.readFileSync(wf, 'utf8')) : guess(groups, tok);
  let wi = 0; const starts = [];
  for (const g of groups) { starts.push(wi === 0 ? 0 : Math.max(0, words[wi].s - 0.06)); wi += tok(g).length; }
  if (wi !== words.length) throw new Error(`shot list has ${wi} words, voice has ${words.length}`);
  const ends = groups.flatMap(g => [...g.matchAll(/[A-Za-z0-9']+([^A-Za-z0-9']*)/g)].map(m => /[,.?!;:]/.test(m[1])));
  words.forEach((w, i) => { if (ends[i]) w.br = 1; }); // a caption phrase stops where the script has punctuation
  const hold = +(md.match(/^hold:\s*([\d.]+)/m)?.[1] ?? 0.9); // note front matter `hold: 1.6` = seconds to hold the closing shot (default 0.9)
  const end = Math.max(duration, words.at(-1).e) + hold;
  const shots = groups.map((vo, k) => ({ vo, start: +starts[k].toFixed(3), end: +(starts[k + 1] ?? end).toFixed(3) }));
  const tl = { duration: +end.toFixed(3), shots, words };
  fs.writeFileSync(path.join(OUT, 'timeline.json'), JSON.stringify(tl, null, 1));
  fs.writeFileSync(path.join(OUT, 'timeline.js'), 'window.TIMELINE=' + JSON.stringify(tl) + ';');
  const lens = shots.map(s => s.end - s.start);
  console.log(`timeline: ${shots.length} shots, ${tl.duration}s, shot length ${Math.min(...lens).toFixed(2)}-${Math.max(...lens).toFixed(2)}s (avg ${(tl.duration / shots.length).toFixed(2)})`);
  return tl;
}

function serve() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
  const srv = http.createServer((req, res) => {
    const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

async function browser(port) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shorts-chrome-'));
  const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--hide-scrollbars', '--mute-audio', '--window-size=1080,1920', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' });
  const gone = new Promise(r => proc.once('exit', r));
  // no Chrome and no browser profile (about 40 MB) stay behind, also after a mistake in the scene or Ctrl+C
  const close = async () => { proc.kill(); await gone; try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch {} };
  process.on('SIGINT', () => close().then(() => process.exit(130)));
  try { return { ...await open(port, dir), close }; } catch (e) { await close(); throw e; }
}

async function open(port, dir) {
  let page; // Chrome picks a free port and writes it to this file, so several renders can run side by side
  for (let i = 0; i < 100 && !page; i++) { await new Promise(r => setTimeout(r, 200)); try { const dbg = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; page = (await (await fetch(`http://127.0.0.1:${dbg}/json/list`)).json()).find(t => t.type === 'page'); } catch {} }
  if (!page) throw new Error(`Chrome did not start (${CHROME})`);
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0, broken = false; const pending = new Map(); const logs = [];
  ws.onmessage = e => { const m = JSON.parse(e.data);
    if (m.method === 'Runtime.exceptionThrown') broken = !!logs.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') logs.push(m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') logs.push(m.params.entry.text + ' ' + (m.params.entry.url ?? ''));
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } };
  const dead = () => new Error('Chrome closed before the work was done: run the command again');
  ws.onclose = () => { for (const p of pending.values()) p.rej(dead()); };
  const send = (method, params = {}) => new Promise((res, rej) => { if (ws.readyState !== 1) return rej(dead()); const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: SCALE, mobile: false });
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html?s=${ID}&px=${SCALE}${POST ? '' : '&post=0'}` });
  const evalJs = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  for (let i = 0; i < 100; i++) { await new Promise(r => setTimeout(r, 150)); if (await evalJs('!!window.READY').catch(() => false)) break; if (broken || i === 99) throw new Error('the scene did not load:\n' + logs.join('\n')); }
  if (logs.length) console.log('page errors:\n' + logs.join('\n'));
  const shot = async (t, label = '', quality = 90) => { await evalJs(`renderAt(${t}, ${JSON.stringify(label)})`); return Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality, optimizeForSpeed: true })).data, 'base64'); };
  return { evalJs, shot };
}

const ffmpeg = (args) => new Promise((res, rej) => { const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: ['pipe', 'inherit', 'inherit'] }); p.on('close', c => c ? rej(new Error('ffmpeg ' + c)) : res()); p.stdin.end(); });

const tl = prep();
if (mode === 'prep') process.exit(0);
if (mode === 'frames') {
  const f = path.join(OUT, `frames${SFX}.jpg`);
  await ffmpeg(['-i', path.join(OUT, ID + SFX + '.mp4'), '-vf', `fps=1,scale=270:-1,tile=9x${Math.ceil(Math.ceil(tl.duration) / 9)}:padding=4`, '-frames:v', '1', f]);
  console.log(f); process.exit(0);
}
if (mode === 'video' && !fs.existsSync(path.join(OUT, 'mix.wav'))) throw new Error('no mix.wav yet: run voice.py, then prep, then music.py');
const srv = await serve(); const b = await browser(srv.address().port);
try {
  if (mode === 'check') {
    const issues = await b.evalJs('checkCameras()');
    const errs = issues.filter(i => !i.startsWith('warn:'));
    if (issues.length) console.log(issues.join('\n'));
    console.log(`camera check: ${errs.length} problems, ${issues.length - errs.length} warnings`); process.exitCode = errs.length ? 1 : 0;
  } else if (mode === 'evalimg') { // arg must return a canvas dataURL
    fs.writeFileSync(path.join(OUT, 'eval.png'), Buffer.from((await b.evalJs(arg)).split(',')[1], 'base64')); console.log(path.join(OUT, 'eval.png'));
  } else if (mode === 'eval') {
    console.log(JSON.stringify(await b.evalJs(arg), null, 1));
  } else if (mode === 'still') {
    fs.writeFileSync(path.join(OUT, `still${SFX}.jpg`), await b.shot(+arg, '', 95)); console.log(path.join(OUT, `still${SFX}.jpg`));
  } else if (mode === 'sheet') {
    const dir = path.join(OUT, 'sheet'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
    for (const [k, s] of tl.shots.entries()) fs.writeFileSync(path.join(dir, String(k + 1).padStart(2, '0') + '.jpg'), await b.shot((s.start + s.end) / 2, String(k + 1), 80));
    await ffmpeg(['-framerate', '1', '-i', path.join(dir, '%02d.jpg'), '-vf', `scale=270:480,tile=${Math.ceil(tl.shots.length / 3)}x3:padding=6:color=white`, '-frames:v', '1', path.join(OUT, `contact${SFX}.jpg`)]);
    console.log(path.join(OUT, `contact${SFX}.jpg`));
  } else if (mode === 'shots') { // shots "2,4,17": frames at 10/50/90% of each shot -> out/sNN/shots.jpg
    const dir = path.join(OUT, 'shots'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir); let i = 0;
    for (const k of arg.split(',').map(Number)) { const s = tl.shots[k - 1];
      for (const u of [0.1, 0.5, 0.9]) fs.writeFileSync(path.join(dir, String(i++).padStart(3, '0') + '.jpg'), await b.shot(s.start + u * (s.end - s.start), `${k} ${Math.round(u * 100)}%`, 80)); }
    await ffmpeg(['-framerate', '1', '-i', path.join(dir, '%03d.jpg'), '-vf', `scale=270:480,tile=${Math.min(i, 9)}x${Math.ceil(i / 9)}:padding=6:color=white`, '-frames:v', '1', path.join(OUT, `shots${SFX}.jpg`)]);
    console.log(path.join(OUT, `shots${SFX}.jpg`));
  } else if (mode === 'video') {
    const n = Math.ceil(tl.duration * FPS), file = path.join(OUT, ID + SFX + '.mp4');
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-i', path.join(OUT, 'mix.wav'),
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let f = 0; f < n; f++) {
      const jpg = await b.shot(f / FPS, '', 94);
      if (!ff.stdin.write(jpg)) await new Promise(r => ff.stdin.once('drain', r));
      if (f % 150 === 0) console.log(`frame ${f}/${n}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(`${file}  (${n} frames at ${FPS} fps, ${((Date.now() - t0) / 60000).toFixed(1)} min)`);
  }
} finally { await b.close(); srv.close(); }
