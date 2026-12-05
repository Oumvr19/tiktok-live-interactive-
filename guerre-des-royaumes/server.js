import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import config from './config.js';
import { Battle } from './src/game.js';
import { connectTikTok } from './src/tiktok.js';
import { startDemo, fakeUser } from './src/demo.js';

// Usage : node server.js <pseudo_tiktok>   |   node server.js --demo
const args = process.argv.slice(2);
const username = (args.find(a => !a.startsWith('--')) || process.env.TIKTOK_USERNAME || '').replace(/^@/, '');
const demo = args.includes('--demo') || !username;
const port = Number(process.env.PORT) || config.port;

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/overlay.html';
  if (p === '/admin') p = '/admin.html';
  const file = path.join(ROOT, path.normalize(p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
});

const game = new Battle(config);
const wss = new WebSocketServer({ server });
const send = msg => { const s = JSON.stringify(msg); for (const c of wss.clients) if (c.readyState === 1) c.send(s); };
game.on('state', state => send({ t: 'state', state }));
game.on('fx', fx => send({ t: 'fx', fx }));

const teamWords = config.teams.map(t => t.keywords[0]);
let demoRun = demo ? startDemo(e => game.handle(e), teamWords) : null;

wss.on('connection', ws => {
  ws.send(JSON.stringify({ t: 'state', state: game.snapshot() }));
  ws.send(JSON.stringify({ t: 'demo', on: !!demoRun }));
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    switch (m.cmd) {
      case 'event': game.handle({ ...m.event, user: fakeUser(String(m.event.user || 'viewer_test').slice(0, 30)) }); break;
      case 'skip': game.skip(); break;
      case 'reset': game.reset(); break;
      case 'demo':
        if (demoRun) { demoRun.stop(); demoRun = null; } else demoRun = startDemo(e => game.handle(e), teamWords, m.speed || 1);
        send({ t: 'demo', on: !!demoRun });
        break;
    }
  });
});

server.listen(port, () => {
  console.log('\n⚔️   GUERRE DES ROYAUMES — jeu interactif TikTok LIVE');
  console.log(`   Overlay (TikTok LIVE Studio / OBS, 1080×1920) : http://localhost:${port}/`);
  console.log(`   Panneau de contrôle / tests                   : http://localhost:${port}/admin\n`);
  if (username) connectTikTok(username, e => game.handle(e));
  if (demo) console.log('🧪 Mode démo : faux viewers activés (désactivable depuis /admin).');
});
