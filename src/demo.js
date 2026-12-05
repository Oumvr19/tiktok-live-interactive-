// Faux viewers pour tester le jeu sans être en live.
const NAMES = ['luna_star', 'k4rim', 'sofia.mp4', 'max_le_boss', 'ines_off', 'yanis93', 'chloé✨', 'nono_gamer',
  'aya.dz', 'tom_tom', 'lea_lvl99', 'samir_x', 'jade.rose', 'enzo_fr', 'mila_mila', 'rayan_tv', 'zoé', 'adam.bzh',
  'lina_officiel', 'hugo42', 'nina_nails', 'theo.music', 'sarah_k', 'bilal_007', 'emma.lpb', 'kenza', 'lucas_drift',
  'maya.art', 'ilyes', 'manon_cht', 'noah_west', 'camille.zen'];

export const GIFTS = [
  { name: 'Rose', coins: 1 }, { name: 'TikTok', coins: 1 }, { name: 'Glace', coins: 1 },
  { name: 'Doigt de cœur', coins: 5 }, { name: 'Donut', coins: 30 }, { name: 'Parfum', coins: 20 },
  { name: 'Mains cœur', coins: 100 }, { name: 'Confettis', coins: 100 }, { name: 'Couronne', coins: 199 },
  { name: 'Galaxie', coins: 1000 },
];

const color = n => `hsl(${[...n].reduce((a, c) => a + c.charCodeAt(0), 0) * 37 % 360} 70% 55%)`;
export const fakeUser = name => ({
  id: name,
  name,
  avatar: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${color(name)}"/><text x="32" y="43" font-size="30" text-anchor="middle" fill="white" font-family="Arial" font-weight="bold">${name[0].toUpperCase()}</text></svg>`)}`,
});

export function startDemo(onEvent, speed = 1) {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const tick = () => {
    const u = fakeUser(pick(NAMES));
    const r = Math.random();
    if (r < 0.30) onEvent({ type: 'like', user: u, count: 1 + Math.floor(Math.random() * 15) });
    else if (r < 0.45) onEvent({ type: 'join', user: u });
    else if (r < 0.52) onEvent({ type: 'follow', user: u });
    else if (r < 0.56) onEvent({ type: 'share', user: u });
    else {
      const weights = [30, 20, 15, 12, 6, 8, 4, 3, 1.5, 0.5];
      let x = Math.random() * weights.reduce((a, b) => a + b), i = 0;
      while ((x -= weights[i]) > 0) i++;
      const g = GIFTS[i];
      const count = g.coins <= 5 && Math.random() < 0.4 ? 1 + Math.floor(Math.random() * 10) : 1;
      onEvent({ type: 'gift', user: u, coins: g.coins * count, count, giftName: g.name });
    }
    timer = setTimeout(tick, (300 + Math.random() * 1500) / speed);
  };
  let timer = setTimeout(tick, 500);
  return { stop: () => clearTimeout(timer) };
}
