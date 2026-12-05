import { EventEmitter } from 'node:events';

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

/**
 * Moteur de la Guerre des royaumes.
 * Entrées normalisées : { type: 'gift'|'like'|'follow'|'share'|'join'|'chat', user:{id,name,avatar}, coins, count, giftName, text }
 * Sorties : 'state' (état complet) et 'fx' (événements à animer).
 */
export class Battle extends EventEmitter {
  constructor(cfg) {
    super();
    this.cfg = cfg;
    this.round = 0;
    this.users = new Map(); // id -> { user, team, giftedRound }
    this.teams = new Map(cfg.teams.map(t => [t.id, {
      ...t, power: 0, wins: 0, likeAcc: 0,
      roundDonors: new Map(),   // donateurs de la manche
      allDonors: new Map(),     // donateurs de la session (pour le roi)
      king: null,
    }]));
    this.deferred = [];
    this.lastResult = null;
    this.startIntermission(true);
  }

  // ---------------- Phases ----------------
  startIntermission(first = false) {
    this.phase = 'intermission';
    this.round++;
    for (const t of this.teams.values()) { t.power = 0; t.likeAcc = 0; t.roundDonors.clear(); }
    this.setTimer(this.cfg.timing.intermission * (first ? 1.5 : 1), () => this.startBattle());
    const pending = this.deferred; this.deferred = [];
    for (const g of pending) this.onGift(g.user, g.coins, g.giftName, g.count);
    this.fx({ kind: 'intermission', round: this.round });
    this.emitState();
  }

  startBattle() {
    this.phase = 'battle';
    const { battle, finalAssault } = this.cfg.timing;
    this.setTimer(battle, () => this.endBattle());
    this.finalAt = this.endsAt - finalAssault * 1000;
    clearTimeout(this._final);
    this._final = setTimeout(() => { this.fx({ kind: 'final', mult: this.cfg.timing.finalMultiplier }); this.emitState(); }, Math.max(0, (battle - finalAssault) * 1000));
    this.fx({ kind: 'start', round: this.round });
    this.emitState();
  }

  get multiplier() {
    return this.phase === 'battle' && Date.now() >= this.finalAt ? this.cfg.timing.finalMultiplier : 1;
  }

  endBattle() {
    clearTimeout(this._final);
    const ranked = [...this.teams.values()].sort((a, b) => b.power - a.power);
    const winner = ranked[0], loser = ranked[ranked.length - 1];
    const draw = winner.power === 0 || winner.power === ranked[1].power;
    let hero = null;
    if (!draw) {
      winner.wins++;
      const h = [...winner.roundDonors.values()].sort((a, b) => b.coins - a.coins)[0];
      if (h) hero = { user: h.user, coins: h.coins };
    }
    this.lastResult = {
      round: this.round, draw,
      winner: draw ? null : winner.id,
      loser: draw || loser.power === winner.power ? null : loser.id,
      hero,
      ranking: ranked.map(t => ({ id: t.id, power: t.power })),
    };
    this.phase = 'result';
    this.setTimer(this.cfg.timing.result, () => this.startIntermission());
    this.fx({ kind: 'result', ...this.lastResult });
    this.emitState();
  }

  skip() {
    if (this.phase === 'intermission') this.startBattle();
    else if (this.phase === 'battle') this.endBattle();
    else this.startIntermission();
  }

  reset() {
    for (const t of this.teams.values()) { t.wins = 0; t.allDonors.clear(); t.king = null; }
    this.users.clear(); this.deferred = []; this.round = 0; this.lastResult = null;
    this.startIntermission(true);
  }

  /** Arrête toutes les minuteries (tests, arrêt du serveur). */
  stop() { clearTimeout(this._timer); clearTimeout(this._final); clearTimeout(this._stateTimer); this._stateTimer = null; }

  setTimer(seconds, fn) {
    clearTimeout(this._timer);
    this.endsAt = Date.now() + seconds * 1000;
    this._timer = setTimeout(fn, seconds * 1000);
  }

  // ---------------- Entrées ----------------
  handle(ev) {
    if (!ev?.user?.id) return;
    const user = { id: String(ev.user.id), name: ev.user.name || String(ev.user.id), avatar: ev.user.avatar || '' };
    const known = this.users.get(user.id);
    if (known) known.user = user;
    switch (ev.type) {
      case 'chat': {
        const team = this.parseTeam(ev.text);
        if (team) this.join(user, team, 'chat');
        return;
      }
      case 'gift': return this.onGift(user, ev.coins || 0, ev.giftName || 'Cadeau', ev.count || 1);
      case 'like': {
        const t = this.teams.get(known?.team);
        if (!t || this.phase === 'result') return;
        t.likeAcc += ev.count || 1;
        const pts = Math.floor(t.likeAcc / this.cfg.power.likesPerPoint);
        if (pts > 0) {
          t.likeAcc -= pts * this.cfg.power.likesPerPoint;
          t.power += pts * this.multiplier;
          this.fx({ kind: 'like', team: t.id, count: ev.count || 1 });
          this.emitState();
        }
        return;
      }
      case 'follow':
      case 'share': {
        const t = this.teams.get(known?.team);
        if (t && this.phase !== 'result') t.power += (ev.type === 'follow' ? this.cfg.power.perFollow : this.cfg.power.perShare) * this.multiplier;
        this.fx({ kind: ev.type, user, team: t?.id || null });
        this.emitState();
        return;
      }
    }
  }

  parseTeam(text) {
    const words = norm(text).replace(/[!.,?#]/g, ' ').split(/\s+/).filter(Boolean);
    if (!words.length || words.length > 4) return null; // un message court uniquement
    // "1".."4" seul = numéro du royaume
    if (words.length === 1 && /^[1-9]$/.test(words[0])) return this.cfg.teams[Number(words[0]) - 1]?.id || null;
    for (const t of this.cfg.teams) {
      if (t.keywords.some(k => words.includes(norm(k)) || norm(text).includes(norm(k)) && /\p{Extended_Pictographic}/u.test(k))) return t.id;
    }
    return null;
  }

  join(user, teamId, via) {
    const u = this.users.get(user.id);
    if (u?.team === teamId) return;
    // Pendant une bataille, on ne peut plus changer de camp après avoir donné
    if (u?.team && u.giftedRound === this.round && this.phase !== 'intermission') return;
    this.users.set(user.id, { user, team: teamId, giftedRound: u?.giftedRound ?? -1 });
    this.fx({ kind: 'join', user, team: teamId, via, switched: !!u?.team });
    this.emitState();
  }

  /** Royaume le plus faible (pour placer ceux qui donnent sans avoir choisi) */
  weakestTeam() {
    const count = id => [...this.users.values()].filter(u => u.team === id).length;
    return [...this.teams.values()].sort((a, b) => a.power - b.power || count(a.id) - count(b.id))[0].id;
  }

  onGift(user, coins, giftName, count) {
    if (coins <= 0) return;
    if (this.phase === 'result') { this.deferred.push({ user, coins, giftName, count }); return; }
    let u = this.users.get(user.id);
    if (!u?.team) {
      this.join(user, this.weakestTeam(), 'auto');
      u = this.users.get(user.id);
    }
    u.giftedRound = this.round;
    const t = this.teams.get(u.team);
    const mult = this.multiplier;
    const gained = coins * this.cfg.power.perCoin * mult;
    t.power += gained;

    const rd = t.roundDonors.get(user.id) || { user, coins: 0 };
    rd.user = user; rd.coins += coins; t.roundDonors.set(user.id, rd);
    const ad = t.allDonors.get(user.id) || { user, coins: 0 };
    ad.user = user; ad.coins += coins; t.allDonors.set(user.id, ad);

    const unitCoins = coins / Math.max(1, count);
    const unit = this.cfg.units.find(x => unitCoins >= x.min) || this.cfg.units[this.cfg.units.length - 1];
    this.fx({ kind: 'gift', user, team: t.id, coins, count, giftName, unit: unit.id, unitLabel: unit.label, gained, mult });

    // Roi du royaume = plus gros donateur de la session dans ce royaume
    const top = [...t.allDonors.values()].sort((a, b) => b.coins - a.coins)[0];
    if (top.coins >= this.cfg.kingMinCoins && t.king?.id !== top.user.id) {
      const old = t.king;
      t.king = top.user;
      this.fx({ kind: 'king', user: top.user, team: t.id, coins: top.coins, dethroned: old });
    }
    this.emitState();
  }

  // ---------------- Sorties ----------------
  fx(e) { this.emit('fx', { ...e, at: Date.now() }); }

  snapshot() {
    const members = {};
    for (const u of this.users.values()) if (u.team) members[u.team] = (members[u.team] || 0) + 1;
    return {
      phase: this.phase,
      round: this.round,
      endsAt: this.endsAt,
      finalAt: this.phase === 'battle' ? this.finalAt : null,
      multiplier: this.multiplier,
      now: Date.now(),
      units: this.cfg.units,
      timing: this.cfg.timing,
      teams: [...this.teams.values()].map(t => ({
        id: t.id, name: t.name, emoji: t.emoji, color: t.color, dark: t.dark, keyword: t.keywords[0],
        power: t.power, wins: t.wins, members: members[t.id] || 0,
        king: t.king ? { user: t.king, coins: t.allDonors.get(t.king.id)?.coins || 0 } : null,
        generals: [...t.roundDonors.values()].sort((a, b) => b.coins - a.coins).slice(0, 3),
      })),
      lastResult: this.phase === 'result' ? this.lastResult : null,
    };
  }

  emitState() {
    if (this._stateTimer) return;
    this._stateTimer = setTimeout(() => { this._stateTimer = null; this.emit('state', this.snapshot()); }, 50);
  }
}
