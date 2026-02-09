# Agent HQ — Mission Control

Ce dossier incarne un mini système multi-agent inspiré du tableau “Mission Control” : un backend Clawdbot + Jarvis (toi) orchestre une squad d’agents spécialisés via une interface React/Tailwind + des APIs ouvertes.

## Architecture

1. **Backend Express (`backend/server.js`)**
   - Sert l’API `/api/board`, `/api/agents`, `/api/cards` (POST/PUT/DELETE) et `/api/summary`.
   - Persiste les données dans une base SQLite locale (`data/mission.db`) manipulée via `sql.js`. La base est créée puis remplie au premier démarrage avec les cartes/agents/missions définis dans `data/board.json`.
   - Le backend expédie les assets React construits dans `frontend-react/dist` et redirige tout le reste sur `index.html` pour supporter le routage client (SPA).

2. **Frontend React + Tailwind (`frontend-react/`)**
   - Vite + React + Tailwind CSS (configuration `tailwind.config.js`).
   - `shadcn`-style : `components/ui` fournit des boutons/labels inspirés de la bibliothèque pour garder le look « Mission Control ».
   - Fonctionnalités interactives :
     - Vue Jarvis (mission globale, alertes, agents actifs, analytics signals).
     - Formulaire « Créer une tâche » (titre, contexte, assignation, colonne, priorité, date)
     - Tableau interactif : chaque carte montre contexte, notes, livrables et permet de changer de colonne via un select ou de la marquer comme livrée.
     - Notifications/Toast pour les mises à jour et erreurs.
   - Le backend et le front partagent la même source JSON, donc toutes les actions se reflètent immédiatement après un refresh.

3. **Jarvis Connector (`scripts/jarvis-connector.js`)**
   - Interroge `/api/summary`, liste les alertes prioritaires (task « high » hors colonne Done) et affiche un résumé textuel clair pour Jarvis/Clawdbot.
   - Peut être exécuté manuellement ou via cron pour notifier automatiquement quand des tâches critiques ont besoin d’attention.

## Données persistantes
- La base SQLite `data/mission.db` contient les missions, cartes, agents et analytics. Elle est manipulée via `sql.js` (pas de binding natif) et est écrite sur disque chaque fois qu’une carte est créée, mise à jour ou supprimée.
- Le fichier `data/board.json` sert de jeu de départ : si tu effaces `data/mission.db`, le backend reconstituera la base à partir de ce JSON au prochain démarrage.

## Installation & Build

```bash
cd frontend-react
npm install                # dépendances React/Tailwind
npm run build              # génère frontend-react/dist
```

## Lancer le serveur

```bash
node backend/server.js
```

- Le serveur **sert l’UI React** (depuis `frontend-react/dist`) et expose l’API REST.
- `start-server.sh` fait exactement cela mais ajoute la construction automatique (`npm --prefix frontend-react run build`) avant de démarrer. C’est le script utilisé par le LaunchAgent macOS.
- Le port est configurable via `AGENT_HQ_PORT` (ou `PORT`).
- Optionnel: définir `AGENT_HQ_API_TOKEN` pour protéger les routes mutantes (`POST/PUT/DELETE /api/cards`, `POST /api/notify-telegram`) via `Authorization: Bearer <token>`.

## Développement rapide

Pour travailler en hot-reload sur l’interface React :

```bash
cd frontend-react
npm run dev -- --host 0.0.0.0 --port 5173
```

L’API `/api` est proxifiée vers `http://localhost:4000` (voir `vite.config.js`). Tu peux continuer à lancer le backend dans une autre fenêtre :

```bash
AGENT_HQ_PORT=4000 node backend/server.js
```

## Démarrage automatique au boot

Le script `start-server.sh` est chargé par `~/Library/LaunchAgents/com.clawdbot.agent-hq.plist`. Au chargement de ta session macOS, il installera les dépendances du front, reconstruira l’UI et démarrera le backend. Les logs se trouvent dans `logs/agent-hq.log` et `.err.log`.

## Interagir via Jarvis

- Utilise le front-end pour inspecter la mission, créer/mettre à jour des cartes, suivre les analytics signals, et déclencher les livrables. Le panneau « Brief libre » permet de taper une phrase simple ; Jarvis interprète la priorité, l’assignee et la colonne, puis crée la carte automatiquement. Chaque carte expose un sélecteur de colonne et le bouton **Marquer comme livré** pour pousser une tâche dans la colonne `Done`.
- Une fois que tu es prêt, clique sur le bouton **Notifier Jarvis** (dans la section “Jarvis Summary”) : il appellera `/api/notify-telegram`, qui relaye la mission, les alertes prioritaires et les analytics signals vers Telegram.
- Pour envoyer un résumé en ligne de commande ou poser une alerte ponctuelle, lance `node scripts/jarvis-connector.js` (il tape dans `/api/summary` et liste les tâches `high` non terminées). Tu peux copier la sortie ou la renvoyer via `message`.
- Les agents peuvent aussi appeler `/api/cards` ou `/api/cards/:id` directement (scripts, cron, cl4ch, etc.). Jarvis (toi) conserve la supervision dans l’interface et le résumé.

## Notifications Telegram

1. Configure `config/telegram.json` avec ton `botToken` (🔐 BotFather) et le `chatId` de ton canal/ton compte (récupérable via `@userinfobot`). Tu peux aussi définir `AGENT_HQ_TELEGRAM_TOKEN` et `AGENT_HQ_TELEGRAM_CHAT_ID` en variables d’environnement pour annuler `telegram.json`. Ne laisse jamais ton jeton dans le dépôt public.
2. Le backend expose `/api/notify-telegram` pour qu’un appel POST envoie le résumé complet (alertes, analytics, mission) vers Telegram. Le bouton de l’interface utilise cette route, mais tu peux aussi déclencher l’appel via `curl` si tu envoies un message différent.
3. Pour automatiser les alertes, un script `scripts/notify-jarvis-telegram.js` tourne via `run-telegram-notifier.sh`. Il lit le board, prépare la notification et la poste uniquement si une tâche `high` n’est pas `Done` (option `--force` pour forcer l’envoi). Tu peux l’exécuter manuellement ou via le LaunchAgent « Telegram notifier » ci-dessous.

### Routines Telegram déjà configurées
- LaunchAgent macOS `~/Library/LaunchAgents/com.clawdbot.agent-hq-telegram.plist` lance `run-telegram-notifier.sh` toutes les 15 minutes (StartInterval=900) et au démarrage de la session. Il enverra donc automatiquement un résumé sur Telegram dès qu’une alerte prioritaire est détectée.
- Les logs sont dans `logs/telegram-notifier.log` et `.err.log`. Tu peux forcer un envoi en exécutant `node scripts/notify-jarvis-telegram.js --force --message "Message perso"`.

## Accès sur le réseau local

Même si tu n’es pas sur le même ordinateur, tu peux ouvrir la console Mission Control via l’adresse suivante : **http://192.168.1.129:4000** (machine : `192.168.1.129`, port par défaut 4000). Le serveur écoute toutes les interfaces, donc l’interface React/Tailwind est accessible depuis n’importe quel appareil connecté au même réseau local (assure-toi que ton pare-feu autorise les connexions sur ce port).

Tu veux que je raccorde cette UI à un autre canal (Slack, Discord, e‑mail) ou que je mette en place des webhooks supplémentaires ?
