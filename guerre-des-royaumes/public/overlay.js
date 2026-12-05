// ================= GUERRE DES ROYAUMES — overlay =================
const $ = s => document.querySelector(s);
const stage = $('#stage');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rand = (a, b) => a + Math.random() * (b - a);
const W = 1080, H = 1920;
const CENTER = { x: 540, y: 860 };
const ARENA = 150;

// ---------- Mise à l'échelle ----------
function fit() { stage.style.transform = `translate(-50%,-50%) scale(${Math.min(innerWidth / W, innerHeight / H)})`; }
addEventListener('resize', fit); fit();

// ---------- Avatars ----------
function avatar(user, cls = 'avatar') {
  const letter = esc([...(user?.name || '?').trim()][0]?.toUpperCase() || '?');
  const fb = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' fill='#7a4a1e'/><text x='32' y='43' font-size='30' text-anchor='middle' fill='white' font-family='Arial' font-weight='bold'>${letter}</text></svg>`)}`;
  return `<img class="${cls}" src="${esc(user?.avatar || fb)}" onerror="this.onerror=null;this.src='${fb}'" referrerpolicy="no-referrer">`;
}

// ---------- Positions des royaumes (2 à 4) ----------
const LAYOUTS = {
  2: [{ x: 190, y: 860 }, { x: 890, y: 860 }],
  3: [{ x: 190, y: 480 }, { x: 890, y: 480 }, { x: 540, y: 1250 }],
  4: [{ x: 190, y: 480 }, { x: 890, y: 480 }, { x: 190, y: 1250 }, { x: 890, y: 1250 }],
};
let TEAMS = [];            // [{id, color, dark, ..., pos, spawn, ctrl, end, len}]
const teamById = id => TEAMS.find(t => t.id === id);

function setupTeams(teams) {
  const layout = LAYOUTS[teams.length] || LAYOUTS[4];
  TEAMS = teams.map((t, i) => {
    const pos = layout[i];
    const body = { x: pos.x, y: pos.y - 20 };                  // centre visuel du château
    const dx = CENTER.x - body.x, dy = CENTER.y - body.y, d = Math.hypot(dx, dy);
    const ux = dx / d, uy = dy / d;
    const spawn = { x: body.x + ux * 120, y: body.y + uy * 120 };
    const end = { x: CENTER.x - ux * (ARENA - 10), y: CENTER.y - uy * (ARENA - 10) };
    const bend = (i % 2 ? 1 : -1) * 60;
    const ctrl = { x: (spawn.x + end.x) / 2 - uy * bend, y: (spawn.y + end.y) / 2 + ux * bend };
    const tt = { ...t, pos, body, spawn, end, ctrl };
    tt.len = pathLen(tt);
    return tt;
  });
  buildCastles();
  renderTerrain();
}
const bez = (t, p, s) => {
  const a = (1 - s) * (1 - s), b = 2 * (1 - s) * s, c = s * s;
  return { x: a * p.spawn.x + b * p.ctrl.x + c * p.end.x, y: a * p.spawn.y + b * p.ctrl.y + c * p.end.y };
};
function pathLen(t) { let L = 0, p = bez(0, t, 0); for (let i = 1; i <= 30; i++) { const q = bez(0, t, i / 30); L += Math.hypot(q.x - p.x, q.y - p.y); p = q; } return L; }

// ---------- Château (SVG) ----------
function castleSVG(t) {
  const id = t.id;
  const crenel = (x0, x1, y, w = 12, gap = 8) => { let s = ''; for (let x = x0; x + w <= x1 + 0.1; x += w + gap) s += `<rect x="${x}" y="${y}" width="${w}" height="12" fill="url(#st-${id})"/>`; return s; };
  const bricks = (x, y, w, h) => { let s = ''; for (let yy = y + 14; yy < y + h; yy += 14) { s += `<line x1="${x}" y1="${yy}" x2="${x + w}" y2="${yy}" stroke="#7d6a50" stroke-opacity=".35" stroke-width="1.5"/>`; const off = ((yy - y) / 14) % 2 ? 0 : 12; for (let xx = x + off; xx < x + w; xx += 24) s += `<line x1="${xx}" y1="${yy - 14}" x2="${xx}" y2="${yy}" stroke="#7d6a50" stroke-opacity=".25" stroke-width="1.5"/>`; } return s; };
  const banner = (x, y) => `<g><rect x="${x}" y="${y}" width="24" height="46" fill="${t.color}"/><polygon points="${x},${y + 46} ${x + 12},${y + 36} ${x + 24},${y + 46}" fill="url(#st-${id})"/><rect x="${x}" y="${y}" width="24" height="5" fill="${t.dark}"/><circle cx="${x + 12}" cy="${y + 22}" r="6" fill="#ffd36b"/></g>`;
  const flag = (x, y, cls) => `<line x1="${x}" y1="${y}" x2="${x}" y2="${y - 42}" stroke="#4a3220" stroke-width="4"/><path class="flag ${cls}" d="M${x} ${y - 42} q 18 -6 36 0 t 0 18 q -18 6 -36 0 z" fill="${t.color}" stroke="${t.dark}" stroke-width="2" style="transform-origin:${x}px ${y - 33}px"/>`;
  return `<svg viewBox="0 0 270 200">
    <defs>
      <linearGradient id="st-${id}" x1="0" x2="1"><stop offset="0" stop-color="#e6dac4"/><stop offset=".6" stop-color="#c9b89b"/><stop offset="1" stop-color="#a08c6d"/></linearGradient>
      <linearGradient id="rf-${id}" x1="0" x2="1"><stop offset="0" stop-color="${t.color}"/><stop offset="1" stop-color="${t.dark}"/></linearGradient>
    </defs>
    <ellipse cx="135" cy="196" rx="130" ry="10" fill="rgba(0,0,0,.35)"/>
    <!-- donjon -->
    <rect x="98" y="46" width="74" height="130" fill="url(#st-${id})"/>${bricks(98, 46, 74, 130)}
    <polygon points="88,48 135,-6 182,48" fill="url(#rf-${id})"/>
    ${flag(135, -4, 'f1')}
    <path d="M128 92 v-12 a7 7 0 0 1 14 0 v12z" fill="#2a1a0c"/>
    <!-- tours -->
    <rect x="18" y="70" width="58" height="120" fill="url(#st-${id})"/>${bricks(18, 70, 58, 120)}
    <rect x="194" y="70" width="58" height="120" fill="url(#st-${id})"/>${bricks(194, 70, 58, 120)}
    <polygon points="10,72 47,22 84,72" fill="url(#rf-${id})"/>
    <polygon points="186,72 223,22 260,72" fill="url(#rf-${id})"/>
    ${flag(47, 24, 'f2')}${flag(223, 24, 'f3')}
    <path d="M40 112 v-12 a7 7 0 0 1 14 0 v12z" fill="#2a1a0c"/><path d="M216 112 v-12 a7 7 0 0 1 14 0 v12z" fill="#2a1a0c"/>
    <!-- muraille -->
    <rect x="60" y="118" width="150" height="74" fill="url(#st-${id})"/>${bricks(60, 118, 150, 74)}
    ${crenel(60, 210, 106)}
    ${banner(70, 128)}${banner(176, 128)}
    <!-- porte -->
    <path d="M108 192 V158 a27 27 0 0 1 54 0 V192z" fill="#3a2412" stroke="#2a1808" stroke-width="4"/>
    <g stroke="#1a0f06" stroke-width="3" opacity=".8"><line x1="122" y1="140" x2="122" y2="192"/><line x1="135" y1="134" x2="135" y2="192"/><line x1="148" y1="140" x2="148" y2="192"/><line x1="110" y1="162" x2="160" y2="162"/><line x1="110" y1="178" x2="160" y2="178"/></g>
  </svg>`;
}

function buildCastles() {
  $('#castles').innerHTML = TEAMS.map(t => `
    <div class="castle" id="c-${t.id}" style="left:${t.pos.x - 170}px;top:${t.pos.y - 200}px;--c:${t.color};--d:${t.dark}">
      <div class="king empty" id="k-${t.id}">👑 Trône libre</div>
      <div style="position:relative">${castleSVG(t)}<div class="wincrown">👑</div><div class="stamp">DÉTRUIT</div></div>
      <div class="plate">
        <div class="nm"><span>${t.emoji} ${esc(t.name)}</span><span class="wins" id="w-${t.id}"></span></div>
        <div class="pw"><span class="pv" id="p-${t.id}">0</span><span class="mb" id="m-${t.id}">👥 0</span></div>
        <div class="gens" id="g-${t.id}"></div>
      </div>
    </div>`).join('');
  $('#joinChips').innerHTML = TEAMS.map(t => `<div class="chip" style="--c:${t.color};--d:${t.dark}">${t.emoji} ${esc(t.name)}<small>écris « ${esc(t.keyword)} »</small></div>`).join('');
}

// ---------- Terrain (pré-rendu) ----------
const field = $('#field'), ctx = field.getContext('2d');
const terrain = document.createElement('canvas'); terrain.width = W; terrain.height = H;
function renderTerrain() {
  const g = terrain.getContext('2d');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grd = g.createRadialGradient(CENTER.x, CENTER.y, 100, CENTER.x, CENTER.y, 1100);
  grd.addColorStop(0, '#6aa845'); grd.addColorStop(.55, '#4b8a35'); grd.addColorStop(1, '#2a5420');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) {
    const x = rnd() * W, y = rnd() * H;
    g.strokeStyle = `hsla(${95 + rnd() * 30}, ${40 + rnd() * 30}%, ${22 + rnd() * 28}%, .55)`;
    g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 4 - 2, y - 4 - rnd() * 6); g.stroke();
  }
  for (let i = 0; i < 26; i++) { // taches de fleurs
    const x = rnd() * W, y = rnd() * H;
    for (let k = 0; k < 10; k++) { g.fillStyle = ['#fff6', '#ffe06688', '#ff9ad588'][k % 3]; g.beginPath(); g.arc(x + rnd() * 40, y + rnd() * 30, 2.2, 0, 7); g.fill(); }
  }
  // chemins
  for (const t of TEAMS) {
    for (const [w, c] of [[78, 'rgba(110,80,45,.55)'], [62, '#a98458'], [40, '#bf9a68']]) {
      g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round';
      g.beginPath(); g.moveTo(t.body.x, t.body.y); g.quadraticCurveTo(t.ctrl.x, t.ctrl.y, CENTER.x, CENTER.y); g.stroke();
    }
  }
  // arène
  g.fillStyle = 'rgba(90,62,32,.6)'; g.beginPath(); g.arc(CENTER.x, CENTER.y, ARENA + 34, 0, 7); g.fill();
  g.fillStyle = '#b48d5c'; g.beginPath(); g.arc(CENTER.x, CENTER.y, ARENA + 22, 0, 7); g.fill();
  for (let i = 0; i < 500; i++) { const a = rnd() * 7, r = rnd() * (ARENA + 20); g.fillStyle = `rgba(${rnd() < .5 ? '90,60,30' : '220,190,140'},.35)`; g.fillRect(CENTER.x + Math.cos(a) * r, CENTER.y + Math.sin(a) * r, 3, 3); }
  // arbres (loin des chemins, châteaux et panneaux)
  const nearPath = (x, y) => TEAMS.some(t => { for (let s = 0; s <= 1; s += .05) { const p = bez(0, { spawn: t.body, ctrl: t.ctrl, end: CENTER }, s); if (Math.hypot(p.x - x, p.y - y) < 80) return true; } return false; });
  const trees = [];
  for (let i = 0; i < 600 && trees.length < 30; i++) {
    const x = rnd() * W, y = 250 + rnd() * 1220;
    if (Math.hypot(x - CENTER.x, (y - CENTER.y) * .8) < 330) continue; // champ de bataille dégagé
    if (TEAMS.some(t => Math.abs(x - t.pos.x) < 200 && y > t.pos.y - 230 && y < t.pos.y + 230)) continue;
    if (nearPath(x, y) || trees.some(o => Math.hypot(o.x - x, o.y - y) < 60)) continue;
    trees.push({ x, y, r: 26 + rnd() * 18 });
  }
  trees.sort((a, b) => a.y - b.y);
  for (const t of trees) {
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(t.x + 8, t.y + t.r * .8, t.r, t.r * .45, 0, 0, 7); g.fill();
    g.fillStyle = '#5a3a1e'; g.fillRect(t.x - 5, t.y, 10, t.r * .7);
    for (const [dx, dy, rr, c] of [[0, 0, 1, '#245a1c'], [-.3, -.25, .7, '#2f7224'], [.25, -.3, .6, '#3a852b'], [-.1, -.5, .45, '#4f9e38']]) {
      g.fillStyle = c; g.beginPath(); g.arc(t.x + dx * t.r, t.y - t.r * .4 + dy * t.r, t.r * rr, 0, 7); g.fill();
    }
  }
  // vignette
  const v = g.createRadialGradient(W / 2, H / 2, 500, W / 2, H / 2, 1150);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);
}

// ---------- Armées, projectiles, particules ----------
const units = [], parts = [], rocks = [], dragons = [];
const UNIT = {
  soldier: { r: 17, speed: 95 },
  archer: { r: 17, speed: 100 },
  knight: { r: 21, speed: 165 },
};
function spawnUnit(teamId, type, delay = 0) {
  const t = teamById(teamId); if (!t) return;
  if (units.length > 380) units.splice(0, units.length - 380);
  units.push({ t, type, s: 0, off: rand(-24, 24), delay, state: 'march', x: t.spawn.x, y: t.spawn.y, life: 0, ph: rand(0, 6), tx: 0, ty: 0 });
}
function spawnRock(from, to, onHit) {
  rocks.push({ x0: from.x, y0: from.y, x1: to.x, y1: to.y, t: 0, dur: rand(.9, 1.3), h: rand(180, 280), onHit });
}
function spawnDragon(teamId) {
  const t = teamById(teamId); if (!t) return;
  dragons.push({ t, time: 0, dur: 5.2 });
  sfx.roar();
}
function burst(x, y, n, kind) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), sp = kind === 'spark' ? rand(80, 260) : kind === 'confetti' ? rand(200, 520) : rand(30, 140);
    parts.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'confetti' ? 300 : kind === 'debris' ? 200 : 0),
      g: kind === 'confetti' ? 420 : kind === 'debris' ? 700 : kind === 'smoke' || kind === 'fire' ? -40 : 0,
      life: 0, max: kind === 'spark' ? rand(.2, .45) : kind === 'confetti' ? rand(1.5, 2.6) : rand(.6, 1.3),
      size: kind === 'smoke' ? rand(14, 26) : kind === 'dust' ? rand(10, 18) : kind === 'fire' ? rand(8, 16) : kind === 'confetti' ? rand(6, 11) : kind === 'debris' ? rand(4, 8) : rand(2, 4),
      kind, color: kind === 'confetti' ? `hsl(${rand(0, 360)} 90% 60%)` : null, rot: rand(0, 6),
    });
  }
  if (parts.length > 1400) parts.splice(0, parts.length - 1400);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  ctx.drawImage(terrain, 0, 0);

  // unités
  const many = units.length > 150;
  for (let i = units.length - 1; i >= 0; i--) {
    const u = units[i];
    if (u.delay > 0) { u.delay -= dt; continue; }
    const spec = UNIT[u.type];
    if (u.state === 'march') {
      u.s += spec.speed * dt / u.t.len;
      const p = bez(0, u.t, Math.min(1, u.s));
      const n = { x: -(u.t.end.y - u.t.spawn.y), y: u.t.end.x - u.t.spawn.x }, nl = Math.hypot(n.x, n.y);
      u.x = p.x + n.x / nl * u.off * Math.min(1, u.s * 4); u.y = p.y + n.y / nl * u.off * Math.min(1, u.s * 4);
      if (u.s >= 1) {
        u.state = 'fight'; u.life = many ? rand(1.5, 3.5) : rand(3.5, 7);
        pickTarget(u);
      }
    } else {
      const dx = u.tx - u.x, dy = u.ty - u.y, d = Math.hypot(dx, dy);
      if (d < 4) pickTarget(u); else { u.x += dx / d * 45 * dt; u.y += dy / d * 45 * dt; }
      u.life -= dt;
      if (Math.random() < dt * (u.type === 'knight' ? 3 : 2)) { burst(u.x + rand(-8, 8), u.y - 12, 4, 'spark'); sfx.clash(); }
      if (u.type === 'archer' && Math.random() < dt * 1.2) {
        const a = rand(0, 7), r = rand(0, ARENA * .7);
        parts.push({ kind: 'arrow', x: u.x, y: u.y - 10, x1: CENTER.x + Math.cos(a) * r, y1: CENTER.y + Math.sin(a) * r, life: 0, max: .5, vx: 0, vy: 0, g: 0, size: 1 });
      }
      if (u.life <= 0) { burst(u.x, u.y, 6, 'dust'); burst(u.x, u.y - 8, 5, 'spark'); units.splice(i, 1); }
    }
  }
  // tri par profondeur puis dessin
  units.sort((a, b) => a.y - b.y);
  for (const u of units) if (u.delay <= 0) drawUnit(u, now / 1000);

  // rochers (catapultes)
  for (let i = rocks.length - 1; i >= 0; i--) {
    const r = rocks[i]; r.t += dt / r.dur;
    const k = Math.min(1, r.t), x = r.x0 + (r.x1 - r.x0) * k, y = r.y0 + (r.y1 - r.y0) * k, z = Math.sin(Math.PI * k) * r.h;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(x, y, 14 * (1 - z / 400), 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#6d6258'; ctx.strokeStyle = '#3a332c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y - z, 15, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8f8478'; ctx.beginPath(); ctx.arc(x - 4, y - z - 5, 6, 0, 7); ctx.fill();
    if (r.t >= 1) {
      burst(x, y, 18, 'dust'); burst(x, y, 14, 'debris'); burst(x, y, 10, 'spark'); burst(x, y, 6, 'fire');
      shake(); sfx.boom(); r.onHit?.(); rocks.splice(i, 1);
    }
  }

  // particules
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life += dt;
    if (p.life >= p.max) { parts.splice(i, 1); continue; }
    const k = p.life / p.max;
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .97; p.rot += dt * 8;
    ctx.globalAlpha = 1 - k;
    switch (p.kind) {
      case 'spark': ctx.fillStyle = k < .4 ? '#fff6c0' : '#ffb02e'; ctx.fillRect(p.x, p.y, p.size, p.size); break;
      case 'dust': ctx.fillStyle = '#c9a777'; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 + k), 0, 7); ctx.fill(); break;
      case 'smoke': ctx.fillStyle = '#555'; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 + k * 1.5), 0, 7); ctx.fill(); break;
      case 'fire': ctx.fillStyle = k < .3 ? '#fff1a0' : k < .6 ? '#ff9a2e' : '#d6361f'; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - k * .5), 0, 7); ctx.fill(); break;
      case 'debris': ctx.fillStyle = '#7a6a55'; ctx.fillRect(p.x, p.y, p.size, p.size); break;
      case 'confetti': ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); ctx.restore(); break;
      case 'arrow': {
        const x = p.x + (p.x1 - p.x) * k, y = p.y + (p.y1 - p.y) * k - Math.sin(Math.PI * k) * 60;
        ctx.globalAlpha = 1; ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - (p.x1 - p.x) * .06, y - (p.y1 - p.y) * .06); ctx.stroke();
        break;
      }
    }
    ctx.globalAlpha = 1;
  }

  // dragons
  for (let i = dragons.length - 1; i >= 0; i--) {
    const d = dragons[i]; d.time += dt;
    const k = d.time / d.dur;
    let x, y;
    if (k < .3) { const s = k / .3; x = d.t.body.x + (CENTER.x - d.t.body.x) * s; y = d.t.body.y - 80 + (CENTER.y - 220 - d.t.body.y + 80) * s; }
    else if (k < .78) { const a = (k - .3) / .48 * Math.PI * 2 - Math.PI / 2; x = CENTER.x + Math.cos(a) * 190; y = CENTER.y - 40 + Math.sin(a) * 120 - 100; }
    else { const s = (k - .78) / .22; x = CENTER.x + (s * 700) * (d.t.body.x < CENTER.x ? 1 : -1); y = CENTER.y - 140 - s * 900; }
    const face = x < (d.px ?? x) ? 1 : -1; d.px = x;
    if (k > .25 && k < .8 && Math.random() < .9) {
      for (let j = 0; j < 3; j++) parts.push({ kind: 'fire', x: x - face * 50, y: y + 40, vx: (CENTER.x - x) * rand(.8, 1.4) + rand(-40, 40), vy: (CENTER.y - y) * rand(.8, 1.4) + rand(-40, 40), g: 0, life: 0, max: rand(.5, .9), size: rand(10, 20), rot: 0 });
    }
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x, y + 230, 70, 18, 0, 0, 7); ctx.fill();
    const aura = ctx.createRadialGradient(x, y, 20, x, y, 170);
    aura.addColorStop(0, d.t.color + 'aa'); aura.addColorStop(1, d.t.color + '00');
    ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(x, y, 170, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(x, y + Math.sin(d.time * 9) * 8); ctx.scale(face, 1);
    ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 10;
    ctx.font = '230px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🐉', 0, 0);
    ctx.restore();
    if (k >= 1) dragons.splice(i, 1);
  }

  // incendie du château détruit
  if (burning) for (const b of burning) {
    if (Math.random() < .7) burst(b.x + rand(-90, 90), b.y + rand(-40, 50), 1, 'fire');
    if (Math.random() < .35) burst(b.x + rand(-80, 80), b.y + rand(-60, 20), 1, 'smoke');
  }
  requestAnimationFrame(frame);
}
let burning = null;
function pickTarget(u) {
  const a = rand(0, Math.PI * 2), r = u.type === 'archer' ? rand(ARENA * .75, ARENA * .95) : rand(0, ARENA * .85);
  u.tx = CENTER.x + Math.cos(a) * r; u.ty = CENTER.y + Math.sin(a) * r * .8;
}

function drawUnit(u, time) {
  const { t, type } = u, r = UNIT[type].r, fighting = u.state === 'fight';
  const bob = Math.abs(Math.sin(time * (fighting ? 14 : 10) + u.ph)) * 3;
  const x = u.x, y = u.y - bob;
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(u.x, u.y + r * .9, r * 1.1, r * .45, 0, 0, 7); ctx.fill();
  if (type === 'knight') { // cheval
    ctx.fillStyle = '#6b4423'; ctx.strokeStyle = '#3b230f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y + 4, r * 1.5, r * .8, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x + r * 1.4, y - 4, r * .55, r * .4, -.6, 0, 7); ctx.fill(); ctx.stroke();
  }
  // corps
  ctx.fillStyle = t.color; ctx.strokeStyle = t.dark; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y - (type === 'knight' ? r * .5 : 0), r, 0, 7); ctx.fill(); ctx.stroke();
  // tête + casque
  const hy = y - r - (type === 'knight' ? r * .5 : 0) - 2;
  ctx.fillStyle = '#f1c995'; ctx.beginPath(); ctx.arc(x, hy, r * .62, 0, 7); ctx.fill();
  ctx.fillStyle = type === 'archer' ? '#3e6b2a' : '#9aa3ad'; ctx.beginPath(); ctx.arc(x, hy - 1, r * .66, Math.PI, 0); ctx.fill();
  if (type === 'knight') { ctx.fillStyle = t.color; ctx.fillRect(x - 1.5, hy - r * 1.2, 3, r * .6); }
  // arme
  ctx.save(); ctx.translate(x + r * .8, y - r * .3);
  if (type === 'archer') { ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, r * .9, -1.2, 1.2); ctx.stroke(); }
  else {
    ctx.rotate(fighting ? Math.sin(time * 16 + u.ph) * 1.1 - .4 : -.5);
    ctx.strokeStyle = '#e4e8ee'; ctx.lineWidth = type === 'knight' ? 3.5 : 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r * (type === 'knight' ? 2.4 : 1.7)); ctx.stroke();
    ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-4, -2); ctx.lineTo(4, -2); ctx.stroke();
  }
  ctx.restore();
}
requestAnimationFrame(frame);

function shake(big = false) {
  stage.classList.remove('shake', 'bigshake'); void stage.offsetWidth; stage.classList.add(big ? 'bigshake' : 'shake');
}

// ---------- Sons (synthétisés) ----------
let actx, noiseBuf, lastClash = 0;
function audio() {
  if (!actx) {
    actx = new AudioContext();
    noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return actx;
}
function tone(f, dur, type = 'sine', vol = .12, delay = 0, f2) {
  try {
    const a = audio(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .05);
  } catch {}
}
function noise(dur, freq, vol = .2, delay = 0, q = 1) {
  try {
    const a = audio(), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + delay;
    s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + dur);
  } catch {}
}
const sfx = {
  clash() { const n = performance.now(); if (n - lastClash < 110) return; lastClash = n; noise(.08, 3500, .05, 0, 4); tone(rand(1800, 2600), .09, 'triangle', .025); },
  gift() { tone(520, .12, 'triangle', .1); tone(780, .16, 'triangle', .1, .08); },
  horn() { tone(196, .9, 'sawtooth', .07); tone(294, .9, 'sawtooth', .05, .05); tone(392, 1.1, 'sawtooth', .05, .7); },
  boom() { noise(.5, 120, .35, 0, .7); tone(70, .4, 'sine', .25, 0, 35); },
  roar() { tone(160, 1.2, 'sawtooth', .09, 0, 60); noise(1.1, 400, .15, 0, .5); },
  drum() { tone(90, .25, 'sine', .3, 0, 45); noise(.08, 800, .08); },
  fanfare() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, i === 4 ? .8 : .22, 'triangle', .13, i * .14)); },
  crumble() { noise(2, 200, .35, 0, .4); noise(1.5, 90, .3, .3, .5); },
  tick() { tone(1200, .07, 'square', .05); },
  king() { [523, 659, 784].forEach((f, i) => tone(f, .3, 'triangle', .14, i * .11)); tone(1046, .6, 'triangle', .12, .35); },
};

// ---------- État ----------
let S = null, skew = 0;
const shownPower = {};
const serverNow = () => Date.now() - skew;

function render(state) {
  if (!TEAMS.length || TEAMS.length !== state.teams.length) setupTeams(state.teams);
  const prev = S; S = state;
  skew = Date.now() - state.now;
  $('#round').textContent = state.round;
  $('#finalMult').textContent = '×' + state.timing.finalMultiplier;
  $('#finalSec').textContent = state.timing.finalAssault;

  const total = state.teams.reduce((a, t) => a + t.power, 0);
  const lead = [...state.teams].sort((a, b) => b.power - a.power);
  const leader = lead[0].power > 0 && lead[0].power > (lead[1]?.power ?? -1) ? lead[0] : null;

  for (const t of state.teams) {
    const el = $(`#c-${t.id}`); if (!el) continue;
    el.classList.toggle('leader', !!leader && leader.id === t.id && state.phase === 'battle');
    const pv = $(`#p-${t.id}`);
    if ((shownPower[t.id] ?? 0) < t.power) { pv.classList.remove('bump'); void pv.offsetWidth; pv.classList.add('bump'); }
    shownPower[t.id] = t.power;
    pv.textContent = t.power.toLocaleString('fr-FR');
    $(`#m-${t.id}`).textContent = `👥 ${t.members}`;
    $(`#w-${t.id}`).textContent = t.wins ? '👑'.repeat(Math.min(t.wins, 5)) + (t.wins > 5 ? `×${t.wins}` : '') : '';
    $(`#g-${t.id}`).innerHTML = t.generals.length
      ? t.generals.map(g => `<div class="g" title="${esc(g.user.name)}">${avatar(g.user)}</div>`).join('') + `<span class="none" style="margin-left:4px">${esc(t.generals[0].user.name)} ⭐</span>`
      : `<span class="none">Envoie un cadeau pour ton royaume !</span>`;
    const k = $(`#k-${t.id}`);
    const kingId = t.king?.user.id || '';
    if (k.dataset.king !== kingId) {
      k.dataset.king = kingId;
      if (t.king) {
        k.className = 'king pop';
        k.innerHTML = `<span class="crown">👑</span>${avatar(t.king.user)}<div class="kt"><div class="kl">ROI · ${t.king.coins} 🪙</div><div class="kn">${esc(t.king.user.name)}</div></div>`;
      } else { k.className = 'king empty'; k.innerHTML = '👑 Trône libre'; }
    } else if (t.king) k.querySelector('.kl').textContent = `ROI · ${t.king.coins} 🪙`;
  }

  // barre des forces
  $('#tug').innerHTML = state.teams.map(t => {
    const pct = total ? t.power / total * 100 : 100 / state.teams.length;
    return `<div class="seg" style="--c:${t.color};--d:${t.dark};flex-grow:${Math.max(pct, 9)}">${t.emoji} ${Math.round(pct)}%</div>`;
  }).join('');

  // emblème central
  const em = $('#emblem');
  const icon = state.phase !== 'battle' ? '⚔️' : leader ? leader.emoji : '⚔️';
  if ($('#emblemIcon').textContent !== icon) { em.classList.remove('swap'); void em.offsetWidth; em.classList.add('swap'); }
  $('#emblemIcon').textContent = icon;
  em.style.setProperty('--lc', state.phase === 'battle' && leader ? leader.color : '#ffd36b');
  $('#emblemLbl').textContent = state.phase === 'intermission' ? 'PRÉPARATION' : state.phase === 'result' ? 'FIN DE MANCHE' : leader ? `${leader.name} EN TÊTE` : 'AU COMBAT !';

  // légende des unités
  if (!prev) $('#units').innerHTML = [...state.units].reverse().map(u => `<div class="unit"><div class="e">${u.emoji}</div><div class="l">${esc(u.label)}</div><div class="c">${u.min}+ 🪙</div></div>`).join('');

  // reprise en cours de résultat (ex. rechargement de la page)
  if (state.phase === 'result' && state.lastResult && !$('#result').classList.contains('on') && !resultRunning) showResultCard(state.lastResult);
  if (state.phase !== 'result' && $('#result').classList.contains('on') && !resultRunning) $('#result').classList.remove('on');
}

// ---------- Chrono (local, 10 fois par seconde) ----------
let lastSec = null;
setInterval(() => {
  if (!S) return;
  const left = Math.max(0, S.endsAt - serverNow());
  const sec = Math.ceil(left / 1000);
  $('#timer').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  const final = S.phase === 'battle' && S.finalAt && serverNow() >= S.finalAt;
  $('#top').classList.toggle('final', final);
  stage.classList.toggle('final', final);
  const m = $('#mult'); m.textContent = final ? '×' + S.timing.finalMultiplier : '×1'; m.classList.toggle('on', final);
  $('#timerLabel').textContent = S.phase === 'battle' ? (final ? '🔥 ASSAUT FINAL' : 'BATAILLE') : S.phase === 'result' ? 'RÉSULTAT' : 'PRÉPARATION';
  if (sec !== lastSec) {
    lastSec = sec;
    const show = (S.phase === 'battle' && sec <= 10 && sec > 0) || (S.phase === 'intermission' && sec <= 3 && sec > 0);
    if (show) { const b = $('#bigcount'); b.textContent = sec; b.classList.remove('tick'); void b.offsetWidth; b.classList.add('tick'); sfx.tick(); if (S.phase === 'battle') sfx.drum(); }
    if (final && sec % 2 === 0 && sec > 10) sfx.drum();
  }
}, 100);

// ---------- Annonces ----------
const queue = []; let showing = false;
function announce(html, ms, opts = {}) {
  if (opts.low && (showing || queue.length)) return;
  queue.push({ html, ms, sound: opts.sound }); if (queue.length > 5) queue.splice(0, 1);
  next();
}
function next() {
  if (showing || !queue.length) return;
  showing = true;
  const { html, ms, sound } = queue.shift();
  const box = $('#announce'); box.innerHTML = html; sound?.();
  setTimeout(() => { box.firstElementChild?.classList.add('out'); setTimeout(() => { box.innerHTML = ''; showing = false; next(); }, 400); }, queue.length > 1 ? ms * .65 : ms);
}
const tv = t => `--c:${t.color};--d:${t.dark}`;

let lastJoinToast = 0;
function toast(user, html, team) {
  const feed = $('#feed'), el = document.createElement('div');
  el.className = 'toast'; if (team) el.style.cssText = tv(team);
  el.innerHTML = `${avatar(user)}<div>${html}</div>`;
  feed.prepend(el);
  while (feed.children.length > 5) feed.lastElementChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, 5200);
}

// ---------- Effets ----------
let resultRunning = false, likeGate = {};
function onFx(fx) {
  const t = teamById(fx.team);
  switch (fx.kind) {
    case 'gift': {
      if (!t) return;
      const unitEmoji = S?.units.find(u => u.id === fx.unit)?.emoji || '🗡️';
      toast(fx.user, `<b>${esc(fx.user.name)}</b> ${t.emoji} ${fx.count > 1 ? fx.count + '× ' : ''}${esc(fx.giftName)} → ${unitEmoji} <span class="gain">+${fx.gained.toLocaleString('fr-FR')}${fx.mult > 1 ? ' (×' + fx.mult + ')' : ''}</span>`, t);
      sfx.gift();
      const c = $(`#c-${t.id}`); c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit');
      sendArmy(t, fx);
      break;
    }
    case 'like': {
      if (!t) return;
      const n = performance.now(); if (n - (likeGate[t.id] || 0) < 350) return; likeGate[t.id] = n;
      spawnUnit(t.id, 'soldier');
      break;
    }
    case 'join': {
      if (!t) return;
      if (fx.via === 'auto') { toast(fx.user, `<b>${esc(fx.user.name)}</b> est envoyé renforcer ${t.emoji} <b>${esc(t.name)}</b> !`, t); break; }
      const n = performance.now(); if (n - lastJoinToast < 700) return; lastJoinToast = n;
      toast(fx.user, fx.switched ? `<b>${esc(fx.user.name)}</b> change de camp → ${t.emoji} <b>${esc(t.name)}</b> 🔄` : `<b>${esc(fx.user.name)}</b> rejoint ${t.emoji} <b>${esc(t.name)}</b>`, t);
      spawnUnit(t.id, 'soldier');
      break;
    }
    case 'follow': toast(fx.user, `<b>${esc(fx.user.name)}</b> suit le live ✅${t ? ` · renfort pour ${t.emoji}` : ''}`, t); break;
    case 'share': toast(fx.user, `<b>${esc(fx.user.name)}</b> a partagé le live 📢${t ? ` · renfort pour ${t.emoji}` : ''}`, t); break;
    case 'king': {
      if (!t) return;
      const coup = !!fx.dethroned;
      announce(`<div class="card" style="${tv(t)}"><div class="hd">${coup ? '⚔️ COUP D\'ÉTAT !' : '👑 NOUVEAU ROI'} · ${t.emoji} ${esc(t.name)}</div>
        <div class="bd">${avatar(fx.user)}<div><div class="who">${esc(fx.user.name)}</div>
        <div class="sub">${coup ? `détrône <b>${esc(fx.dethroned.name)}</b> avec ${fx.coins} 🪙 !` : `règne sur le royaume avec ${fx.coins} 🪙`}</div></div></div></div>`, coup ? 3000 : 2400, { sound: sfx.king });
      break;
    }
    case 'start':
      endResult();
      announce(`<div class="banner">⚔️ MANCHE ${fx.round} : À L'ATTAQUE !<small>Chaque cadeau envoie des troupes pour ton royaume</small></div>`, 2600, { sound: sfx.horn });
      break;
    case 'final':
      announce(`<div class="banner" style="--c:#c4200f;--d:#5a0a03">🔥 ASSAUT FINAL 🔥<small>Puissance ×${fx.mult} jusqu'à la fin ! Le dernier sera DÉTRUIT !</small></div>`, 3000, { sound: () => { sfx.horn(); sfx.drum(); } });
      shake();
      break;
    case 'result': runResult(fx); break;
    case 'intermission':
      endResult();
      if (fx.round > 1) announce(`<div class="banner" style="--c:#6b4423;--d:#2a1808">🛡️ MANCHE ${fx.round} : PRÉPARATION<small>Choisis ton royaume dans le chat… ou change de camp !</small></div>`, 3000);
      break;
  }
}

function sendArmy(t, fx) {
  const unit = fx.unit, coins = fx.coins;
  if (unit === 'dragon') {
    spawnDragon(t.id); shake(true);
    for (let i = 0; i < 12; i++) spawnUnit(t.id, 'knight', i * .12);
    announce(`<div class="banner" style="${tv(t)}">🐉 DRAGON DE ${esc(fx.user.name)} !<small>${t.emoji} ${esc(t.name)} · +${fx.gained.toLocaleString('fr-FR')} de puissance</small></div>`, 3000);
  } else if (unit === 'catapult') {
    const n = Math.min(6, Math.max(2, Math.round(coins / 100)));
    for (let i = 0; i < n; i++) setTimeout(() => { const a = rand(0, 7), r = rand(0, ARENA * .8); spawnRock(t.spawn, { x: CENTER.x + Math.cos(a) * r, y: CENTER.y + Math.sin(a) * r * .8 }); }, i * 220);
    for (let i = 0; i < 5; i++) spawnUnit(t.id, 'knight', i * .15);
    announce(`<div class="banner" style="${tv(t)}">🪨 CATAPULTES DE ${esc(fx.user.name)} !<small>${t.emoji} ${esc(t.name)} bombarde le champ de bataille</small></div>`, 2000, { low: true });
  } else {
    const n = unit === 'knight' ? Math.min(10, Math.max(2, Math.round(coins / 15))) : unit === 'archer' ? Math.min(10, Math.max(2, Math.round(coins / 5))) : Math.min(20, Math.max(1, fx.count || 1));
    for (let i = 0; i < n; i++) spawnUnit(t.id, unit, i * .14);
  }
}

// ---------- Fin de manche : destruction + carte de résultat ----------
let resultTimers = [];
function runResult(r) {
  endResult();
  resultRunning = true;
  const W_ = teamById(r.winner), L = teamById(r.loser);
  if (r.draw || !W_) {
    announce(`<div class="banner" style="--c:#6b4423;--d:#2a1808">🤝 ÉGALITÉ !<small>Aucun royaume ne l'emporte cette manche</small></div>`, 3000);
    resultTimers.push(setTimeout(() => showResultCard(r), 2500));
    return;
  }
  const wc = $(`#c-${W_.id}`); wc.classList.add('winner');
  sfx.fanfare();
  for (let i = 0; i < 4; i++) resultTimers.push(setTimeout(() => burst(W_.body.x, W_.body.y - 60, 40, 'confetti'), i * 350));
  if (L) {
    for (let i = 0; i < 9; i++) resultTimers.push(setTimeout(() => spawnRock(W_.spawn, { x: L.body.x + rand(-80, 80), y: L.body.y + rand(-30, 40) }, () => { const c = $(`#c-${L.id}`); c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit'); }), 300 + i * 200));
    resultTimers.push(setTimeout(() => {
      $(`#c-${L.id}`).classList.add('destroyed'); sfx.crumble(); shake(true);
      burst(L.body.x, L.body.y, 40, 'debris'); burst(L.body.x, L.body.y, 30, 'dust');
      burning = [{ x: L.body.x, y: L.body.y }];
      announce(`<div class="banner" style="${tv(L)}">💥 ${L.emoji} ${esc(L.name)} EST DÉTRUIT !<small>Vengez-vous à la prochaine manche…</small></div>`, 2200);
    }, 2400));
  }
  resultTimers.push(setTimeout(() => showResultCard(r), L ? 4800 : 2500));
}
function showResultCard(r) {
  if (!S) return;
  const W_ = teamById(r.winner);
  const head = W_ ? `<div class="hd" style="${tv(W_)}"><div class="r">MANCHE ${r.round}</div><div class="w">🏆 VICTOIRE ${W_.emoji} ${esc(W_.name)}</div></div>`
    : `<div class="hd" style="--c:#6b4423;--d:#2a1808"><div class="r">MANCHE ${r.round}</div><div class="w">🤝 ÉGALITÉ</div></div>`;
  const hero = r.hero ? `<div class="hero">${avatar(r.hero.user)}<div><div class="t">⭐ HÉROS DE LA BATAILLE</div><div class="n">${esc(r.hero.user.name)}</div><div class="c">${r.hero.coins} 🪙 offerts à ${W_.emoji} ${esc(W_.name)}</div></div></div>` : '';
  const rank = r.ranking.map((x, i) => {
    const t = teamById(x.id); if (!t) return '';
    return `<div class="rk${x.id === r.loser ? ' dead' : ''}" style="${tv(t)};animation-delay:${.2 + i * .15}s">${['🥇', '🥈', '🥉'][i] || `${i + 1}.`} ${t.emoji} ${esc(t.name)}${x.id === r.loser ? ' · 💥 DÉTRUIT' : ''}<span class="p">${x.power.toLocaleString('fr-FR')}</span></div>`;
  }).join('');
  $('#result').innerHTML = `<div class="res">${head}${hero}<div class="rank">${rank}</div><div class="foot">Nouvelle manche dans quelques secondes · choisis bien ton camp !</div></div>`;
  $('#result').classList.add('on');
}
function endResult() {
  resultTimers.forEach(clearTimeout); resultTimers = [];
  resultRunning = false; burning = null;
  $('#result').classList.remove('on');
  for (const el of document.querySelectorAll('.castle')) {
    const wasDestroyed = el.classList.contains('destroyed');
    el.classList.remove('winner', 'destroyed', 'rebuild');
    if (wasDestroyed) { void el.offsetWidth; el.classList.add('rebuild'); }
  }
}

// ---------- WebSocket ----------
function connect() {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  ws.onopen = () => $('#conn').classList.add('ok');
  ws.onclose = () => { $('#conn').classList.remove('ok'); setTimeout(connect, 2000); };
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.t === 'state') render(m.state);
    else if (m.t === 'fx' && S) onFx(m.fx);
  };
}
connect();
