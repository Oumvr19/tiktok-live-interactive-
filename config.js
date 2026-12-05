// ============================================================
//  CONFIGURATION DU JEU "MISSION ORBITE"
//  Modifie ces valeurs pour adapter le jeu à ton audience.
// ============================================================
export default {
  // Port du serveur local (overlay : http://localhost:PORT/)
  port: 3000,

  // Classes de la fusée, de la plus haute à la plus basse.
  // minCoins = pièces cumulées par un viewer PENDANT le vol en cours.
  // seats    = nombre de places. Quand c'est plein, le moins généreux est déclassé.
  tiers: [
    { id: 'commander', label: 'COMMANDANT', minCoins: 100, seats: 1, color: '#ffd23f' },
    { id: 'first',     label: 'PREMIÈRE',   minCoins: 100, seats: 4, color: '#ff6b9d' },
    { id: 'business',  label: 'AFFAIRES',   minCoins: 20,  seats: 8, color: '#5ee7ff' },
    { id: 'economy',   label: 'ÉCO',        minCoins: 1,   seats: 24, color: '#9d8cff' },
  ],

  // Carburant : combien chaque action remplit le réservoir
  fuel: {
    perCoin: 1,        // 1 pièce = 1 litre
    likesPerUnit: 15,  // 15 likes = 1 litre
    perFollow: 3,
    perShare: 5,
  },

  // Les destinations s'enchaînent. "fuel" = litres nécessaires pour décoller.
  // Après la dernière, on recommence avec un objectif multiplié par loopMultiplier.
  destinations: [
    { name: 'LUNE',     code: 'MOO', fuel: 150,  emoji: '🌕', color: '#d9d9e3' },
    { name: 'MARS',     code: 'MRS', fuel: 400,  emoji: '🔴', color: '#ff6a3d' },
    { name: 'JUPITER',  code: 'JUP', fuel: 800,  emoji: '🟠', color: '#e0a96d' },
    { name: 'SATURNE',  code: 'SAT', fuel: 1500, emoji: '🪐', color: '#f2d38a' },
    { name: 'NEPTUNE',  code: 'NEP', fuel: 2500, emoji: '🔵', color: '#4f7cff' },
    { name: 'TROU NOIR',code: 'BHX', fuel: 5000, emoji: '⚫', color: '#a35cff' },
  ],
  loopMultiplier: 1.5,

  // Durées (secondes)
  timing: {
    countdown: 10,   // compte à rebours avant décollage (dernière chance d'embarquer !)
    flight: 9,       // animation de vol
    arrival: 14,     // écran d'arrivée + classement
  },

  // Nombre max d'avatars affichés sur le quai (viewers sans cadeau)
  maxWaiting: 14,
};
