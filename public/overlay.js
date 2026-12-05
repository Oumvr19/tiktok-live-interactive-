// ============ Mission Orbite — overlay ============
const $ = s => document.querySelector(s);
const stage = $('#stage');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Mise à l'échelle 1080x1920 ----------
function fit() {
  const s = Math.min(innerWidth / 1080, innerHeight / 1920);
  stage.style.transform = `translate(-50%,-50%) scale(${s})`;
}
addEventListener('resize', fit); fit();

// ---------- Avatars (repli sur l'initiale si l'image ne charge pas) ----------
function avatar(user, cls = 'avatar') {
  const letter = esc((user.name || '?').trim()[0]?.toUpperCase() || '?');
  const fallback = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' fill='#5b4bd6'/><text x='32' y='43' font-size='30' text-anchor='middle' fill='white' font-family='Arial' font-weight='bold'>${letter}</text></svg>`)}`;
  return `<img class="${cls}" src="${esc(user.avatar || fallback)}" onerror="this.onerror=null;this.src='${fallback}'" referrerpolicy="no-referrer">`;
}

// ---------- Ciel étoilé ----------
const cv = $('#stars'), ctx = cv.getContext('2d');
cv.width = 1080; cv.height = 1920;
const stars = Array.from({ length: 220 }, () => ({ x: Math.random() * 1080, y: Math.random() * 1920, z: Math.random() * 1 + .2 }));
let warp = 0, warpTarget = 0;
(function sky() {
  warp += (warpTarget - warp) * .03;
  ctx.fillStyle = warp > .1 ? 'rgba(5,7,22,.35)' : 'rgba(5,7,22,1)';
  ctx.clearRect(0, 0, 1080, 1920);
  for (const s of stars) {
    s.y += (0.15 + warp * 40) * s.z;
    if (s.y > 1920) { s.y = -20; s.x = Math.random() * 1080; }
    ctx.strokeStyle = `rgba(255,255,255,${.35 + s.z * .5})`;
    ctx.lineWidth = s.z * 2.2;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x, s.y - 1 - warp * 60 * s.z); ctx.stroke();
  }
  requestAnimationFrame(sky);
})();

// ---------- Sons (synthétisés, aucun fichier) ----------
let actx;
function tone(freq, dur = .15, type = 'sine', vol = .15, delay = 0) {
  try {
    actx = actx || new AudioContext();
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur);
  } catch {}
}
const sfx = {
  board: () => { tone(660, .12); tone(880, .2, 'sine', .15, .12); },
  commander: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .25, 'triangle', .18, i * .12)),
  down: () => { tone(400, .18, 'sawtooth', .07); tone(260, .3, 'sawtooth', .07, .15); },
  tick: () => tone(1000, .08, 'square', .06),
  launch: () => { for (let i = 0; i < 30; i++) tone(60 + Math.random() * 40, .3, 'sawtooth', .05, i * .1); },
  arrive: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, .35, 'triangle', .15, i * .15)),
};

// ---------- Rendu de l'état ----------
let S = null;
const seatKeys = {};
const STATUS = { boarding: 'EMBARQUEMENT', countdown: 'DERNIER APPEL', flight: 'EN VOL 🚀', arrival: 'ARRIVÉ ✅' };

function render(state) {
  const prevPhase = S?.phase;
  S = state;
  $('#flight').textContent = state.flight;
  $('#destName').textContent = state.destination.name;
  $('#destEmoji').textContent = state.destination.emoji;
  const st = $('#status'); st.textContent = STATUS[state.phase]; st.classList.toggle('go', state.phase !== 'boarding');

  const pct = Math.min(100, state.fuel / state.fuelGoal * 100);
  $('#fuelFill').style.width = pct + '%';
  $('#fuelText').textContent = `${Math.floor(state.fuel)} / ${state.fuelGoal} L`;
  const missing = state.fuelGoal - Math.floor(state.fuel);
  $('#fuelHint').textContent = state.phase === 'boarding'
    ? (pct >= 75 ? `🔥 Plus que ${missing} L avant le décollage !` : 'Chaque cadeau = du carburant · les likes ❤️ aussi !')
    : state.phase === 'countdown' ? '⏳ DERNIER APPEL : envoie un cadeau pour embarquer !' : `Prochaine destination : ${state.nextDestination.emoji} ${state.nextDestination.name}`;

  // Sièges
  for (const tier of state.tiers) {
    if (tier.id === 'commander') { renderCommander(tier); continue; }
    const deck = document.querySelector(`.deck[data-tier="${tier.id}"]`);
    if (!deck) continue;
    const left = tier.seats - tier.occupants.length;
    deck.querySelector('.left').textContent = left > 0 ? `· ${left} place${left > 1 ? 's' : ''} libre${left > 1 ? 's' : ''}` : '· COMPLET 🔥';
    const box = deck.querySelector('.seats');
    let html = '';
    for (let i = 0; i < tier.seats; i++) {
      const o = tier.occupants[i];
      const key = `${tier.id}${i}`;
      const isNew = o && seatKeys[key] !== o.user.id;
      seatKeys[key] = o?.user.id;
      html += o
        ? `<div class="seat taken${isNew ? ' pop' : ''}">${avatar(o.user, '')}<div class="name">${esc(o.user.name)}</div></div>`
        : `<div class="seat"></div>`;
    }
    box.innerHTML = html;
  }

  // Quai
  const seen = new Set([...document.querySelectorAll('.walker')].map(w => w.dataset.id));
  $('#waiting').innerHTML = state.waiting.slice(0, 13).map(u =>
    `<div class="walker${seen.has(u.id) ? '' : ' new'}" data-id="${esc(u.id)}">${avatar(u)}<span>${esc(u.name)}</span></div>`).join('');

  // Tarifs (depuis la config)
  const t = Object.fromEntries(state.tiers.map(x => [x.id, x]));
  $('#prices').innerHTML = `
    <div class="chip eco">🌹 ${t.economy.minCoins}+ = ÉCO</div>
    <div class="chip biz">${t.business.minCoins}+ 🪙 = AFFAIRES</div>
    <div class="chip first">${t.first.minCoins}+ 🪙 = PREMIÈRE</div>
    <div class="chip cmd">TOP 1 = 👑 PILOTE</div>`;

  phaseChange(prevPhase, state);
}

function renderCommander(tier) {
  const el = $('#cmdSeat');
  const o = tier.occupants[0];
  const isNew = o && seatKeys.cmd !== o.user.id;
  seatKeys.cmd = o?.user.id;
  if (o) {
    el.className = 'seat commander taken' + (isNew ? ' pop' : '');
    el.innerHTML = `<div class="crown">👑</div>${avatar(o.user, '')}<div class="name">PILOTE · ${esc(o.user.name)} · ${o.coins}🪙</div>`;
  } else {
    el.className = 'seat commander empty-cmd';
    el.innerHTML = `👑<br>PILOTE<br>LIBRE<br><small>${tier.minCoins}+🪙</small>`;
  }
}

// ---------- Phases : compte à rebours, décollage, arrivée ----------
let cdTimer;
function phaseChange(prev, s) {
  const rocket = $('#rocket');
  if (s.phase === prev) return;
  clearInterval(cdTimer);
  $('#countdown').classList.remove('on');
  if (s.phase === 'countdown') {
    rocket.className = 'shake';
    $('#smoke').classList.add('on');
    const cd = $('#countdown'); cd.classList.add('on');
    const skew = Date.now() - s.now;
    const draw = () => {
      const n = Math.max(0, Math.ceil((s.phaseEndsAt - (Date.now() - skew)) / 1000));
      cd.innerHTML = `<div class="n" key="${n}">${n}</div><div class="t">DÉCOLLAGE IMMINENT — DERNIER APPEL !</div>`;
      sfx.tick();
    };
    draw(); cdTimer = setInterval(draw, 1000);
  } else if (s.phase === 'flight') {
    rocket.className = 'launch';
    warpTarget = 1; sfx.launch();
    setTimeout(() => $('#smoke').classList.remove('on'), 2500);
    // Après le décollage : scène de croisière vers la planète
    const left = s.phaseEndsAt - s.now;
    setTimeout(() => {
      if (S.phase !== 'flight') return;
      const d = s.destination, cmd = s.tiers.find(t => t.id === 'commander')?.occupants[0];
      const pl = $('#cruisePlanet');
      pl.style.background = `radial-gradient(circle at 35% 35%, #fff9, ${d.color} 45%, #000a)`;
      pl.style.setProperty('--dur', Math.max(1, (left - 3400) / 1000) + 's');
      pl.style.animation = 'none'; void pl.offsetWidth; pl.style.animation = '';
      $('#cruiseTitle').textContent = `EN ROUTE VERS ${d.name} ${d.emoji}`;
      $('#cruiseSub').textContent = `${s.passengerCount} passagers à bord${cmd ? ` · pilote : ${cmd.user.name}` : ''}`;
      $('#cruise').classList.add('on');
    }, 3400);
  } else if (s.phase === 'arrival') {
    warpTarget = 0;
    $('#cruise').classList.remove('on');
    showArrival(s);
    sfx.arrive();
  } else if (s.phase === 'boarding') {
    $('#arrival').classList.remove('on');
    $('#cruise').classList.remove('on');
    $('#smoke').classList.remove('on');
    warpTarget = 0;
    rocket.className = prev ? 'returning' : '';
  }
}

function showArrival(s) {
  const a = s.lastArrival; if (!a) return;
  const d = a.destination;
  const medals = ['1', '2', '3', '4', '5'];
  $('#arrival').innerHTML = `
    <div class="arr-card">
      <div class="arr-top" style="background:linear-gradient(160deg,#1b1f5a,#5a2a8a 60%,${d.color})">
        <div class="planet" style="background:radial-gradient(circle at 35% 35%, #fff8, ${d.color} 40%, #0008)"></div>
        <div class="badge">ARRIVÉ ✅</div>
        <h1>${esc(d.name)}</h1>
      </div>
      <div class="arr-info">VOL ${esc(a.flight)} · ${a.passengers} PASSAGERS · ${esc(d.code)}</div>
      <div class="arr-info">★ MEILLEURS PASSAGERS ★</div>
      <div class="arr-list">${a.top.length ? a.top.map((p, i) => `
        <div class="arr-row" style="animation-delay:${.3 + i * .25}s"><div class="r">${medals[i]}</div>${avatar(p.user)}
          <div class="nm">${i === 0 ? '👑 ' : ''}${esc(p.user.name)}</div><div class="c">${p.coins} 🪙 · ${esc(p.seat)}</div></div>`).join('')
        : '<div class="arr-row">Personne à bord… envoie un cadeau au prochain vol !</div>'}
      </div>
      <div class="arr-next">Prochain vol → ${esc(s.nextDestination.emoji)} ${esc(s.nextDestination.name)} · embarquement dans quelques secondes</div>
    </div>`;
  $('#arrival').classList.add('on');
}

// ---------- Annonces (file d'attente) ----------
const queue = [];
let showing = false;
function announce(html, ms, sound, low = false) {
  if (low && (showing || queue.length)) return; // pas de spam : les places ÉCO ne s'affichent que si l'écran est libre
  queue.push({ html, ms, sound }); if (queue.length > 6) queue.splice(1, 1); next();
}
function next() {
  if (showing || !queue.length) return;
  showing = true;
  const { html, ms, sound } = queue.shift();
  const box = $('#announce');
  box.innerHTML = html; sound?.();
  const el = box.firstElementChild;
  setTimeout(() => { el.classList.add('out'); setTimeout(() => { box.innerHTML = ''; showing = false; next(); }, 450); }, queue.length > 2 ? ms * .6 : ms);
}

function toast(user, html) {
  const feed = $('#feed');
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = `${avatar(user)}<div>${html}</div>`;
  feed.prepend(t);
  while (feed.children.length > 5) feed.lastElementChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 600); }, 5000);
}

const TIER_COLOR = { commander: '#e0a100', first: '#e0245e', business: '#1f7fb5', economy: '#6b5cff' };

function onFx(fx) {
  const u = fx.user;
  switch (fx.kind) {
    case 'gift':
      toast(u, `<b>${esc(u.name)}</b> : ${fx.count > 1 ? fx.count + '× ' : ''}${esc(fx.giftName)} +${fx.coins}🪙${fx.note ? `<br><small>${esc(fx.note)}</small>` : ''}`);
      $('.fuel').classList.remove('pulse'); void $('.fuel').offsetWidth; $('.fuel').classList.add('pulse');
      break;
    case 'boarding':
      announce(pass(fx), 2600, sfx.board, fx.tier === 'economy');
      break;
    case 'commander':
      announce(pass(fx), 3800, sfx.commander);
      if (fx.dethroned) announce(`<div class="banner">⚔️ MUTINERIE !<small>${esc(u.name)} prend les commandes à ${esc(fx.dethroned.name)} !</small></div>`, 2600);
      break;
    case 'downgrade':
      announce(`<div class="banner down">😱 ${esc(u.name)} est déclassé${fx.tier ? ` en ${esc(fx.label)}` : ' sur le quai'} !<small>Un cadeau pour reprendre ta place ?</small></div>`, 2200, sfx.down);
      break;
    case 'follow': toast(u, `<b>${esc(u.name)}</b> suit le live ✅ +⛽`); break;
    case 'share': toast(u, `<b>${esc(u.name)}</b> a partagé 📢 +⛽`); break;
    case 'join': if (Math.random() < .35) toast(u, `<b>${esc(u.name)}</b> arrive au terminal 👋`); break;
  }
}

function pass(fx) {
  const u = fx.user;
  return `<div class="pass ${fx.kind === 'commander' ? 'commander' : ''}">
    <div class="main">
      <div class="head"><span>${fx.kind === 'commander' ? '👑 NOUVEAU COMMANDANT' : '🎫 CARTE D\'EMBARQUEMENT'}</span><span>🚀</span></div>
      <div class="who">${avatar(u)}
        <div><div class="lbl">PASSAGER</div><div class="nm">${esc(u.name)}</div>
          <div class="lbl" style="margin-top:8px">DESTINATION</div><div class="dst">${esc(fx.destination)}</div></div>
      </div>
    </div>
    <div class="stub">
      <div class="lbl">SIÈGE</div><div class="seatno">${esc(fx.seat)}</div>
      <div class="cls" style="background:${TIER_COLOR[fx.tier]}">${esc(fx.label)}</div>
      <div class="lbl">${esc(fx.flight)}</div>
      <div><span class="stamp">À BORD</span></div>
    </div>
  </div>`;
}

// ---------- WebSocket ----------
function connect() {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  ws.onopen = () => $('#conn').classList.add('ok');
  ws.onclose = () => { $('#conn').classList.remove('ok'); setTimeout(connect, 2000); };
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.t === 'state') render(m.state);
    else if (m.t === 'fx') onFx(m.fx);
  };
}
connect();
