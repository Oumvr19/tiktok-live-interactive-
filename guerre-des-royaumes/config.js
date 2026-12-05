// ============================================================
//  CONFIGURATION — GUERRE DES ROYAUMES
// ============================================================
export default {
  port: 3000,

  // 2 à 4 royaumes. "keywords" = mots à écrire dans le chat pour rejoindre (sans accents, minuscules).
  teams: [
    { id: 'feu',    name: 'FEU',    emoji: '🔥', color: '#ff4d3d', dark: '#9e1f14', keywords: ['feu', 'rouge', 'fire', '🔥'] },
    { id: 'glace',  name: 'GLACE',  emoji: '❄️', color: '#3db8ff', dark: '#135f9e', keywords: ['glace', 'bleu', 'ice', '❄️', '❄'] },
    { id: 'foret',  name: 'FORÊT',  emoji: '🌿', color: '#4fdc5a', dark: '#1d7a26', keywords: ['foret', 'vert', 'forest', '🌿'] },
    { id: 'ombre',  name: 'OMBRE',  emoji: '🌙', color: '#b46bff', dark: '#5a2a9e', keywords: ['ombre', 'violet', 'shadow', '🌙'] },
  ],

  // Unités envoyées sur le champ de bataille selon la valeur du cadeau (en pièces)
  units: [
    { id: 'dragon',   label: 'DRAGON',    min: 500, emoji: '🐉' },
    { id: 'catapult', label: 'CATAPULTE', min: 100, emoji: '🪨' },
    { id: 'knight',   label: 'CHEVALIER', min: 30,  emoji: '🐎' },
    { id: 'archer',   label: 'ARCHER',    min: 10,  emoji: '🏹' },
    { id: 'soldier',  label: 'SOLDAT',    min: 1,   emoji: '🗡️' },
  ],

  power: {
    perCoin: 10,        // 1 pièce = 10 de puissance
    likesPerPoint: 5,   // 5 likes = 1 de puissance
    perFollow: 20,
    perShare: 30,
  },

  timing: {
    battle: 180,        // durée d'une manche (s)
    finalAssault: 30,   // les X dernières secondes : puissance multipliée
    finalMultiplier: 2,
    result: 13,         // écran de résultat
    intermission: 12,   // pause avant la manche suivante (on peut changer de camp)
  },

  kingMinCoins: 10,     // pièces cumulées minimum pour devenir roi d'un royaume
};
