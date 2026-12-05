import { EventEmitter } from 'node:events';

/**
 * Moteur du jeu : reçoit des événements normalisés
 *   { type: 'gift'|'like'|'follow'|'share'|'join'|'chat', user: {id,name,avatar}, coins?, count?, giftName? }
 * et émet 'state' (état complet) + 'fx' (animations ponctuelles pour l'overlay).
 */
export class Game extends EventEmitter {
  constructor(config) {
    super();
    this.cfg = config;
    this.flightNumber = 100 + Math.floor(Math.random() * 800);
    this.destIndex = 0;
    this.loop = 0;
    this.hallOfFame = new Map(); // id -> {user, coins} sur toute la session
    this.totalVoyages = 0;
    this.seq = 0;
    this.newVoyage();
  }

  get destination() {
    const list = this.cfg.destinations;
    const d = list[this.destIndex % list.length];
    const mult = Math.pow(this.cfg.loopMultiplier, this.loop);
    return { ...d, fuel: Math.round(d.fuel * mult) };
  }

  newVoyage() {
    this.phase = 'boarding';
    this.phaseEndsAt = null;
    this.fuel = this.carryFuel || 0;
    this.carryFuel = 0;
    this.likeRemainder = 0;
    this.passengers = new Map(); // id -> {user, coins, tier, seat}
    this.waiting = [];           // [{user, t}]
    this.seating = {};
    for (const t of this.cfg.tiers) this.seating[t.id] = [];
    this.flightNumber++;
    this.emitState();
  }

  // ---------------- Entrées ----------------
  handle(ev) {
    if (!ev || !ev.user || !ev.user.id) return;
    const user = { id: String(ev.user.id), name: ev.user.name || ev.user.id, avatar: ev.user.avatar || '' };
    switch (ev.type) {
      case 'gift': return this.onGift(user, ev.coins || 0, ev.giftName || 'Cadeau', ev.count || 1);
      case 'like': return this.onLike(user, ev.count || 1);
      case 'follow':
        this.addFuel(this.cfg.fuel.perFollow);
        this.fx({ kind: 'follow', user });
        this.addWaiting(user);
        return this.emitState();
      case 'share':
        this.addFuel(this.cfg.fuel.perShare);
        this.fx({ kind: 'share', user });
        this.addWaiting(user);
        return this.emitState();
      case 'join':
      case 'chat':
        this.addWaiting(user);
        if (ev.type === 'join') this.fx({ kind: 'join', user });
        return this.emitState();
    }
  }

  onLike(user, count) {
    this.likeRemainder += count;
    const units = Math.floor(this.likeRemainder / this.cfg.fuel.likesPerUnit);
    this.likeRemainder -= units * this.cfg.fuel.likesPerUnit;
    if (units) this.addFuel(units);
    this.addWaiting(user);
    this.emitState();
  }

  onGift(user, coins, giftName, count) {
    if (coins <= 0) return;
    // Pendant le vol / l'arrivée : les cadeaux comptent pour le PROCHAIN vol
    if (this.phase === 'flight' || this.phase === 'arrival') {
      this.pendingGifts = this.pendingGifts || [];
      this.pendingGifts.push({ user, coins, giftName, count });
      this.fx({ kind: 'gift', user, coins, giftName, count, note: 'Réservé pour le prochain vol !' });
      return;
    }
    this.addFuel(coins * this.cfg.fuel.perCoin);
    const hof = this.hallOfFame.get(user.id) || { user, coins: 0 };
    hof.user = user; hof.coins += coins;
    this.hallOfFame.set(user.id, hof);

    const p = this.passengers.get(user.id) || { user, coins: 0, tier: null, since: ++this.seq };
    p.user = user;
    const before = p.tier;
    p.coins += coins;
    this.passengers.set(user.id, p);
    this.waiting = this.waiting.filter(w => w.user.id !== user.id);

    this.fx({ kind: 'gift', user, coins, giftName, count });
    this.reseat(user.id, before);
    this.emitState();
  }

  addWaiting(user) {
    if (this.passengers.get(user.id)?.tier) return;
    this.waiting = this.waiting.filter(w => w.user.id !== user.id);
    this.waiting.unshift({ user, t: Date.now() });
    this.waiting.length = Math.min(this.waiting.length, this.cfg.maxWaiting);
  }

  addFuel(n) {
    this.fuel += n;
    const goal = this.destination.fuel;
    if (this.phase === 'boarding' && this.fuel >= goal) this.startCountdown();
  }

  // ---------------- Placement dans la fusée ----------------
  /** Recalcule la classe de chaque passager. Le top donateur (si >= seuil) devient commandant. */
  reseat(changedId, beforeTier) {
    const tiers = this.cfg.tiers;
    const prev = new Map([...this.passengers.values()].map(p => [p.user.id, p.tier]));
    // Tri : plus de pièces d'abord ; à égalité, l'occupant le plus ancien garde sa place
    const sorted = [...this.passengers.values()].sort((a, b) => b.coins - a.coins || a.since - b.since);
    for (const t of tiers) this.seating[t.id] = [];
    for (const p of sorted) {
      let placed = null;
      for (const t of tiers) {
        if (p.coins >= t.minCoins && this.seating[t.id].length < t.seats) { placed = t; break; }
      }
      // Pas de place dans sa classe : on descend jusqu'à trouver un siège libre
      if (!placed) {
        const idx = tiers.findIndex(t => p.coins >= t.minCoins);
        if (idx >= 0) placed = tiers.slice(idx).find(t => this.seating[t.id].length < t.seats) || null;
      }
      p.tier = placed ? placed.id : null;
      if (placed) this.seating[placed.id].push(p.user.id);
    }
    // Annonces : montée en grade, déclassements, nouveau commandant
    const rank = id => (id ? tiers.findIndex(t => t.id === id) : 99);
    for (const p of this.passengers.values()) {
      const was = prev.get(p.user.id) ?? (p.user.id === changedId ? beforeTier : null);
      if (was === p.tier) continue;
      const label = p.tier ? tiers.find(t => t.id === p.tier).label : 'QUAI';
      const seat = this.seatCode(p.user.id);
      if (rank(p.tier) < rank(was)) {
        this.fx({ kind: p.tier === 'commander' ? 'commander' : 'boarding', user: p.user, tier: p.tier, label, seat,
          dethroned: p.tier === 'commander' ? this.passengers.get(this.lastCommander)?.user : undefined,
          destination: this.destination.name, flight: this.flightCode() });
        if (p.tier === 'commander') this.lastCommander = p.user.id;
      } else {
        this.fx({ kind: 'downgrade', user: p.user, tier: p.tier, label });
        if (!p.tier) this.addWaiting(p.user);
      }
    }
  }

  seatCode(id) {
    const p = this.passengers.get(id);
    if (!p || !p.tier) return '';
    const tIdx = this.cfg.tiers.findIndex(t => t.id === p.tier);
    const i = this.seating[p.tier].indexOf(id);
    if (p.tier === 'commander') return 'C1';
    const row = tIdx * 3 + Math.floor(i / 4) + 1;
    return `${row}${'ABCD'[i % 4]}`;
  }

  flightCode() { return `MO ${this.flightNumber}`; }

  // ---------------- Phases ----------------
  startCountdown() {
    this.phase = 'countdown';
    this.phaseEndsAt = Date.now() + this.cfg.timing.countdown * 1000;
    this.fx({ kind: 'countdown', seconds: this.cfg.timing.countdown });
    this.timer(() => this.launch(), this.cfg.timing.countdown);
  }

  forceLaunch() {
    if (this.phase === 'boarding') { this.fuel = Math.max(this.fuel, this.destination.fuel); this.startCountdown(); this.emitState(); }
  }

  launch() {
    this.phase = 'flight';
    this.phaseEndsAt = Date.now() + this.cfg.timing.flight * 1000;
    this.carryFuel = Math.max(0, this.fuel - this.destination.fuel);
    this.emitState();
    this.timer(() => this.arrive(), this.cfg.timing.flight);
  }

  arrive() {
    this.phase = 'arrival';
    this.phaseEndsAt = Date.now() + this.cfg.timing.arrival * 1000;
    this.totalVoyages++;
    this.lastArrival = {
      destination: this.destination,
      flight: this.flightCode(),
      passengers: this.passengers.size,
      top: [...this.passengers.values()].sort((a, b) => b.coins - a.coins).slice(0, 5)
        .map(p => ({ user: p.user, coins: p.coins, seat: this.seatCode(p.user.id), tier: p.tier })),
    };
    this.emitState();
    this.timer(() => this.nextDestination(), this.cfg.timing.arrival);
  }

  nextDestination() {
    this.destIndex++;
    if (this.destIndex % this.cfg.destinations.length === 0) this.loop++;
    this.lastCommander = null;
    this.newVoyage();
    const pending = this.pendingGifts || [];
    this.pendingGifts = [];
    for (const g of pending) this.onGift(g.user, g.coins, g.giftName, g.count);
  }

  reset() {
    clearTimeout(this._timer);
    this.destIndex = 0; this.loop = 0; this.carryFuel = 0; this.pendingGifts = [];
    this.lastCommander = null;
    this.newVoyage();
  }

  timer(fn, s) { clearTimeout(this._timer); this._timer = setTimeout(fn, s * 1000); }

  // ---------------- Sorties ----------------
  fx(e) { this.emit('fx', { ...e, at: Date.now() }); }

  snapshot() {
    const dest = this.destination;
    const tiers = this.cfg.tiers.map(t => ({
      ...t,
      occupants: this.seating[t.id].map(id => {
        const p = this.passengers.get(id);
        return { user: p.user, coins: p.coins, seat: this.seatCode(id) };
      }),
    }));
    return {
      phase: this.phase,
      phaseEndsAt: this.phaseEndsAt,
      now: Date.now(),
      flight: this.flightCode(),
      destination: dest,
      nextDestination: this.cfg.destinations[(this.destIndex + 1) % this.cfg.destinations.length],
      fuel: Math.min(this.fuel, dest.fuel),
      fuelGoal: dest.fuel,
      tiers,
      waiting: this.waiting.map(w => w.user),
      passengerCount: [...this.passengers.values()].filter(p => p.tier).length,
      lastArrival: this.phase === 'arrival' ? this.lastArrival : null,
      hallOfFame: [...this.hallOfFame.values()].sort((a, b) => b.coins - a.coins).slice(0, 3),
      totalVoyages: this.totalVoyages,
    };
  }

  emitState() {
    clearTimeout(this._stateDebounce);
    this._stateDebounce = setTimeout(() => this.emit('state', this.snapshot()), 40);
  }
}
