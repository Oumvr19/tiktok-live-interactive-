# ⚔️ Guerre des royaumes — jeu interactif pour TikTok LIVE

Quatre royaumes s'affrontent (🔥 FEU, ❄️ GLACE, 🌿 FORÊT, 🌙 OMBRE).
Les viewers choisissent leur camp dans le chat, et chaque cadeau envoie des troupes sur le champ de bataille.
À la fin de chaque manche, le royaume le plus puissant gagne une couronne 👑 et le plus faible est **détruit** sous les catapultes du vainqueur.

## Déroulement d'une manche

1. **Préparation (12 s)** : les viewers écrivent `feu`, `glace`, `foret` ou `ombre` (ou `1` à `4`) dans le chat pour rejoindre un royaume. On peut changer de camp à ce moment-là.
2. **Bataille (3 min)** : chaque cadeau ajoute de la puissance et envoie des unités animées vers l'arène centrale. Les likes, follows et partages envoient aussi des renforts.
3. **Assaut final (30 dernières secondes)** : toute la puissance compte **double**, l'écran devient rouge et un compte à rebours géant s'affiche.
4. **Résultat** : le vainqueur bombarde le dernier, qui s'écroule en flammes. Le **héros de la bataille** (plus gros donateur du camp gagnant) est mis en avant.

| Cadeau (pièces) | Unité envoyée |
|---|---|
| 1+ | 🗡️ Soldats |
| 10+ | 🏹 Archers |
| 30+ | 🐎 Chevaliers |
| 100+ | 🪨 Catapultes (explosions, l'écran tremble) |
| 500+ | 🐉 Dragon (traverse l'écran en crachant du feu, annonce géante) |

## Pourquoi ça pousse aux cadeaux

- **Esprit d'équipe** : on donne pour ne pas laisser tomber son camp. Le pourcentage de chaque royaume est toujours visible.
- **Peur de perdre** : le dernier est détruit à l'écran, sous les yeux de tout le monde.
- **Assaut final ×2** : la fin de manche crée une ruée de dernière seconde et des retournements de situation.
- **Le roi de chaque royaume** (plus gros donateur de la session) est affiché au-dessus du château. Le dépasser déclenche un **COUP D'ÉTAT** à l'écran.
- **Les généraux** (top 3 de la manche) apparaissent sur le panneau du royaume.
- **Un cadeau sans camp** rejoint automatiquement le royaume le plus faible, ce qui relance les équipes à la traîne.
- **On ne peut plus changer de camp après avoir donné** pendant une bataille : chacun reste engagé.

## Installation

Prérequis : [Node.js](https://nodejs.org) 20 ou plus récent. Toutes les commandes se lancent depuis ce dossier :

```bash
cd guerre-des-royaumes
npm install
```

### Tester sans être en live

```bash
npm run demo
```

- Overlay : http://localhost:3000/
- Panneau de contrôle : http://localhost:3000/admin (rejoindre un camp, envoyer des cadeaux, passer à la phase suivante, reset)

### En live

```bash
node server.js ton_pseudo_tiktok
```

Ensuite, dans **TikTok LIVE Studio** (ou OBS), ajoute une source **Navigateur / Lien** : `http://localhost:3000/`, en **1080 × 1920**.
Les sons sont intégrés à la page : active l'audio de la source pour que les viewers les entendent.

> Connexion via la librairie non officielle [`tiktok-live-connector`](https://github.com/zerodytrash/TikTok-Live-Connector). En cas de refus de connexion, crée une clé gratuite sur eulerstream.com et lance : `EULER_API_KEY=ta_cle node server.js ton_pseudo`.

## Personnaliser

Tout se règle dans [`config.js`](config.js) :
- les royaumes (2 à 4), leurs couleurs et les mots-clés du chat ;
- les seuils des unités ;
- la puissance gagnée par pièce, like, follow ou partage ;
- la durée des manches, de l'assaut final et son multiplicateur.

Avec une petite audience, raccourcis les manches (90 s par exemple) pour garder du rythme.

## Structure

```
server.js          serveur local : overlay, WebSocket, connexion TikTok
config.js          réglages du jeu
src/game.js        moteur (camps, puissance, rois, manches, résultat)
src/tiktok.js      réception des événements TikTok LIVE
src/demo.js        faux viewers pour les tests
public/overlay.*   l'écran du live (champ de bataille animé, sons)
public/admin.html  panneau de contrôle
test/              tests du moteur (npm test)
```
