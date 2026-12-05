import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import config from '../config.js';

const u = id => ({ id, name: id });
const cfg = { ...config, timing: { countdown: 0.1, flight: 0.1, arrival: 0.1 } };
const mk = () => { const g = new Game(cfg); const fx = []; g.on('fx', f => fx.push(f)); return { g, fx }; };
const tierOf = (g, id) => g.passengers.get(id)?.tier ?? null;

test('un cadeau place le viewer dans la bonne classe', () => {
  const { g } = mk();
  g.handle({ type: 'gift', user: u('a'), coins: 1 });
  g.handle({ type: 'gift', user: u('b'), coins: 25 });
  g.handle({ type: 'gift', user: u('c'), coins: 150 });
  assert.equal(tierOf(g, 'a'), 'economy');
  assert.equal(tierOf(g, 'b'), 'business');
  assert.equal(tierOf(g, 'c'), 'commander');
  g.reset();
});

test('le commandant est détrôné par un plus gros donateur (mutinerie)', () => {
  const { g, fx } = mk();
  g.handle({ type: 'gift', user: u('c'), coins: 150 });
  g.handle({ type: 'gift', user: u('d'), coins: 200 });
  assert.equal(tierOf(g, 'd'), 'commander');
  assert.equal(tierOf(g, 'c'), 'first');
  const m = fx.find(f => f.kind === 'commander' && f.user.id === 'd');
  assert.equal(m.dethroned.id, 'c');
  g.reset();
});

test('à égalité, le premier garde sa place', () => {
  const { g } = mk();
  g.handle({ type: 'gift', user: u('x'), coins: 100 });
  g.handle({ type: 'gift', user: u('y'), coins: 100 });
  assert.equal(tierOf(g, 'x'), 'commander');
  g.reset();
});

test('classe pleine : le moins généreux est déclassé', () => {
  const { g, fx } = mk();
  for (let i = 0; i < 8; i++) g.handle({ type: 'gift', user: u('b' + i), coins: 20 + i });
  g.handle({ type: 'gift', user: u('new'), coins: 50 });
  assert.equal(tierOf(g, 'new'), 'business');
  assert.equal(tierOf(g, 'b0'), 'economy');
  assert.ok(fx.some(f => f.kind === 'downgrade' && f.user.id === 'b0'));
  g.reset();
});

test('likes remplissent le carburant', () => {
  const { g } = mk();
  g.handle({ type: 'like', user: u('l'), count: cfg.fuel.likesPerUnit * 3 });
  assert.equal(g.fuel, 3);
  g.reset();
});

test('réservoir plein → compte à rebours → vol → arrivée → destination suivante', async () => {
  const { g } = mk();
  const goal = g.destination.fuel;
  g.handle({ type: 'gift', user: u('rich'), coins: goal + 10 });
  assert.equal(g.phase, 'countdown');
  await new Promise(r => setTimeout(r, 150));
  assert.equal(g.phase, 'flight');
  g.handle({ type: 'gift', user: u('late'), coins: 5 }); // réservé pour le vol suivant
  await new Promise(r => setTimeout(r, 100));
  assert.equal(g.phase, 'arrival');
  assert.equal(g.lastArrival.top[0].user.id, 'rich');
  await new Promise(r => setTimeout(r, 100));
  assert.equal(g.phase, 'boarding');
  assert.equal(g.destination.name, cfg.destinations[1].name);
  assert.equal(tierOf(g, 'late'), 'economy');
  assert.equal(g.fuel, 10 + 5); // surplus reporté + cadeau en attente
  g.reset();
});
