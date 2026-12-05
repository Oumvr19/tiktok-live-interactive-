import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/game.js';
import config from '../config.js';

const u = id => ({ id, name: id });
const games = [];
test.afterEach(() => { while (games.length) games.pop().stop(); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const mk = (timing = {}) => {
  const g = new Battle({ ...config, timing: { battle: 0.3, finalAssault: 0.1, finalMultiplier: 2, result: 0.1, intermission: 0.1, ...timing } });
  games.push(g);
  const fx = []; g.on('fx', f => fx.push(f));
  return { g, fx };
};
const team = (g, id) => g.teams.get(id);

test('rejoindre un royaume via le chat', () => {
  const { g } = mk();
  g.handle({ type: 'chat', user: u('a'), text: 'GLACE' });
  g.handle({ type: 'chat', user: u('b'), text: 'je veux forêt' });
  g.handle({ type: 'chat', user: u('c'), text: '🔥🔥' });
  g.handle({ type: 'chat', user: u('d'), text: '4' });
  g.handle({ type: 'chat', user: u('e'), text: 'salut tout le monde je suis rouge de honte ce soir' }); // trop long : ignoré
  assert.equal(g.users.get('a').team, 'glace');
  assert.equal(g.users.get('b').team, 'foret');
  assert.equal(g.users.get('c').team, 'feu');
  assert.equal(g.users.get('d').team, 'ombre');
  assert.equal(g.users.get('e'), undefined);
  g.stop();
});

test('un cadeau sans camp rejoint le royaume le plus faible', () => {
  const { g, fx } = mk();
  g.handle({ type: 'chat', user: u('a'), text: 'feu' });
  g.handle({ type: 'gift', user: u('a'), coins: 10 });
  g.handle({ type: 'gift', user: u('x'), coins: 1 });
  assert.notEqual(g.users.get('x').team, 'feu');
  assert.ok(fx.some(f => f.kind === 'join' && f.via === 'auto'));
  g.stop();
});

test('puissance, unités et roi', () => {
  const { g, fx } = mk();
  g.handle({ type: 'chat', user: u('a'), text: 'feu' });
  g.handle({ type: 'chat', user: u('b'), text: 'feu' });
  g.handle({ type: 'gift', user: u('a'), coins: 30, count: 1 });
  assert.equal(team(g, 'feu').power, 300);
  assert.equal(fx.find(f => f.kind === 'gift').unit, 'knight');
  assert.equal(team(g, 'feu').king.id, 'a');
  g.handle({ type: 'gift', user: u('b'), coins: 50, count: 5 }); // 5 × 10 pièces = archers
  assert.equal(fx.filter(f => f.kind === 'gift')[1].unit, 'archer');
  const coup = fx.find(f => f.kind === 'king' && f.user.id === 'b');
  assert.equal(coup.dethroned.id, 'a');
  g.stop();
});

test('on ne peut pas changer de camp après avoir donné pendant la bataille', async () => {
  const { g } = mk();
  await wait(220); // fin de la préparation
  assert.equal(g.phase, 'battle');
  g.handle({ type: 'chat', user: u('a'), text: 'feu' });
  g.handle({ type: 'gift', user: u('a'), coins: 1 });
  g.handle({ type: 'chat', user: u('a'), text: 'glace' });
  assert.equal(g.users.get('a').team, 'feu');
  g.stop();
});

test('assaut final ×2, victoire, destruction et nouvelle manche', () => {
  const { g, fx } = mk({ battle: 60, finalAssault: 10, intermission: 60, result: 60 });
  g.handle({ type: 'chat', user: u('a'), text: 'feu' });
  g.handle({ type: 'chat', user: u('b'), text: 'glace' });
  g.skip(); // préparation → bataille
  assert.equal(g.phase, 'battle');
  g.handle({ type: 'gift', user: u('b'), coins: 5 });
  assert.equal(g.multiplier, 1);
  g.finalAt = Date.now() - 1; // on entre dans l'assaut final
  assert.equal(g.multiplier, 2);
  g.handle({ type: 'gift', user: u('a'), coins: 5 });
  assert.equal(team(g, 'feu').power, 100);
  g.skip(); // fin de bataille
  assert.equal(g.phase, 'result');
  const r = fx.find(f => f.kind === 'result');
  assert.equal(r.winner, 'feu');
  assert.equal(r.hero.user.id, 'a');
  assert.ok(r.loser === 'foret' || r.loser === 'ombre');
  assert.equal(team(g, 'feu').wins, 1);
  g.handle({ type: 'gift', user: u('b'), coins: 3 }); // pendant le résultat : reporté à la manche suivante
  assert.equal(team(g, 'glace').power, 50);
  g.skip(); // résultat → préparation
  assert.equal(g.phase, 'intermission');
  assert.equal(g.round, 2);
  assert.equal(team(g, 'glace').power, 30);
  assert.equal(team(g, 'feu').power, 0);
});

test('manche sans cadeau = égalité', () => {
  const { g } = mk();
  g.startBattle(); g.endBattle();
  assert.equal(g.lastResult.draw, true);
  g.stop();
});
