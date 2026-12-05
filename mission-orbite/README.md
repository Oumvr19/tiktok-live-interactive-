# 🚀 Mission Orbite — jeu interactif pour TikTok LIVE

Les viewers embarquent dans une fusée selon les cadeaux qu'ils envoient.
Le réservoir se remplit avec les cadeaux, likes, follows et partages. Quand il est plein, la fusée décolle vers la destination suivante (Lune → Mars → Jupiter → Saturne → Neptune → Trou noir…).

## Pourquoi ça pousse aux cadeaux

| Mécanique | Effet |
|---|---|
| **Classes visibles** (ÉCO / AFFAIRES / PREMIÈRE / 👑 PILOTE) | Le viewer voit sa photo dans la fusée : statut social immédiat. |
| **Places limitées** | Quand une classe est pleine, le moins généreux est **déclassé** à l'écran (« 😱 X est déclassé ! »). Pour reprendre sa place, il faut renvoyer un cadeau. |
| **Siège du pilote** | Une seule place, pour le plus gros donateur. Dépasser le pilote déclenche une **MUTINERIE** à l'écran. À égalité, l'occupant garde sa place : il faut faire strictement plus. |
| **Objectif collectif** (jauge de carburant) | Tout le monde participe, même avec des likes. Vers 75 %, l'overlay affiche « Plus que X L ! ». |
| **Dernier appel** (compte à rebours de 10 s) | Une urgence avant chaque décollage pour les retardataires. |
| **Remise à zéro à chaque vol** | Les places sont remises à zéro à chaque destination : il faut renvoyer un cadeau pour remonter à bord. |
| **Écran d'arrivée** | Les 5 meilleurs passagers sont mis en avant, ce qui donne envie de figurer sur le prochain classement. |

## Installation

Prérequis : [Node.js](https://nodejs.org) 20 ou plus récent. Toutes les commandes se lancent depuis ce dossier :

```bash
cd mission-orbite
npm install
```

### Tester sans être en live (faux viewers)

```bash
npm run demo
```

- Overlay : http://localhost:3000/
- Panneau de contrôle (boutons pour simuler des cadeaux, forcer le décollage, reset) : http://localhost:3000/admin

### En live

1. Lance ton live sur TikTok (ou TikTok LIVE Studio).
2. Lance le jeu avec ton pseudo :

```bash
node server.js ton_pseudo_tiktok
```

3. Dans **TikTok LIVE Studio** (ou OBS), ajoute une source **Navigateur / Lien** : `http://localhost:3000/`, taille **1080 × 1920** (format vertical).
4. Les cadeaux, likes, follows et partages arrivent automatiquement. Si la connexion à TikTok coupe, le jeu se reconnecte tout seul.

> La connexion utilise la librairie non officielle [`tiktok-live-connector`](https://github.com/zerodytrash/TikTok-Live-Connector). Si la connexion est refusée (limite de requêtes), crée une clé gratuite sur eulerstream.com et lance : `EULER_API_KEY=ta_cle node server.js ton_pseudo`.

## Personnaliser

Tout se règle dans [`config.js`](config.js) :
- seuils et nombre de places de chaque classe ;
- carburant gagné par pièce, like, follow ou partage ;
- destinations et carburant nécessaire (commence petit si ton audience est petite !) ;
- durées du compte à rebours, du vol et de l'écran d'arrivée.

## Structure

```
server.js          serveur local : overlay, WebSocket, connexion TikTok
config.js          réglages du jeu
src/game.js        moteur du jeu (classes, déclassements, phases du vol)
src/tiktok.js      réception des événements TikTok LIVE
src/demo.js        faux viewers pour les tests
public/overlay.*   l'écran affiché en live
public/admin.html  panneau de contrôle
test/              tests du moteur (npm test)
```

## Bon à savoir

- Respecte les [règles de TikTok LIVE](https://www.tiktok.com/community-guidelines) : il faut être présent et interagir avec les viewers. Un live 100 % automatique et sans personne peut être limité par TikTok comme « contenu non original ».
- Les montants des cadeaux sont en **pièces TikTok** (Rose = 1). Ce que tu touches réellement dépend des règles de reversement de TikTok.
