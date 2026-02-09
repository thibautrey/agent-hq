# Agent HQ — Mission Control

This directory contains a mini mission-control stack: an Express backend + Jarvis (you) orchestrating a squad of specialized agents through a React/Tailwind UI and open APIs.

## Architecture

1. **Express backend (`backend/server.js`)**
   - Serves the `/api/board`, `/api/agents`, `/api/cards` (POST/PUT/DELETE) and `/api/summary` endpoints.
   - Persists data in a local SQLite file (`data/mission.db`) managed with `sql.js`. On first launch it seeds the board with the missions/agents/cards defined in `data/board.json`.
   - Serves the bundled React assets from `frontend-react/dist` and proxies all other routes to `index.html` to keep the UI as a single-page app.

2. **React + Tailwind frontend (`frontend-react/`)**
   - Built with Vite, React, and Tailwind (`tailwind.config.js`).
   - `components/ui` follows a `shadcn`-style look so the dashboard feels like Mission Control.
   - Interactive features:
     - Jarvis summary pane (mission objective, alerts, active agents, analytics signals).
     - “Create a task” form (title, context, assignee, column, priority, date).
     - Task board: each card displays context, notes, deliverables and lets you move it across columns or mark it as done.
     - Toast notifications for updates/errors.
   - Backend & frontend share the same JSON data source, so edits are reflected right after a refresh.

3. **Jarvis Connector (`scripts/jarvis-connector.js`)**
   - Hits `/api/summary`, lists high-priority alerts (high cards outside Done), and prints a clear text summary for Jarvis/Clawdbot.
   - Can run manually or be scheduled via cron whenever a critical card needs attention.

## Persistent data
- `data/mission.db` stores the mission, agents, cards, and analytics signals. It is handled through `sql.js` (no native binding) and rewrites the file whenever a card is created/updated/deleted.
- `data/board.json` seeds the board. Delete `data/mission.db` to reset it and the backend will restore the seed data on the next start.

## Installation & build

```bash
cd frontend-react
npm install                # React/Tailwind dependencies
npm run build              # builds frontend-react/dist
```

## Running the server

```bash
node backend/server.js
```

- The server **serves the React UI** (from `frontend-react/dist`) and exposes the REST API.
- `start-server.sh` does the same, but also rebuilds the UI (`npm --prefix frontend-react run build`) before starting—this is what the macOS LaunchAgent invokes.
- Configure the listening port via `AGENT_HQ_PORT` (or `PORT`).
- Optional: set `AGENT_HQ_API_TOKEN` to secure mutating routes (`POST/PUT/DELETE /api/cards`, `POST /api/notify-telegram`) behind `Authorization: Bearer <token>`.

## Rapid development

For hot reload on the React UI:

```bash
cd frontend-react
npm run dev -- --host 0.0.0.0 --port 5173
```

The `/api` routes are proxied to `http://localhost:4000` (see `vite.config.js`). Keep running the backend in another shell:

```bash
AGENT_HQ_PORT=4000 node backend/server.js
```

## Auto-start at boot

`start-server.sh` is referenced by `~/Library/LaunchAgents/com.clawdbot.agent-hq.plist`. When you start your macOS session it will install frontend dependencies, rebuild the UI, and start the backend automatically. Logs are stored in `logs/agent-hq.log` and `.err.log`.

## Interacting through Jarvis

- Use the UI to inspect the mission, create/update cards, track analytics signals, and trigger deliverables. The “Free brief” panel understands a short sentence, infers priority/assignee/column, and creates the card automatically. Each card exposes a column selector and a **Mark as delivered** button to push it to `Done`.
- When ready, hit the **Notify Jarvis** button (inside the “Jarvis Summary” section) to POST to `/api/notify-telegram`, which forwards the mission, priority alerts, and analytics signals to Telegram.
- To trigger a summary from the CLI or send a one-off alert, run `node scripts/jarvis-connector.js` (it hits `/api/summary` and lists unfinished high-priority cards). You can copy or forward the summary elsewhere.
- Agents can also interact directly with `/api/cards` or `/api/cards/:id` via scripts, cron jobs, Clawdbot calls, etc. Jarvis (you) keeps oversight through the dashboard and the summary.

## Telegram notifications

1. Configure `config/telegram.json` with your `botToken` (from BotFather) and the target `chatId` (ask `@userinfobot`). Alternatively, set `AGENT_HQ_TELEGRAM_TOKEN` and `AGENT_HQ_TELEGRAM_CHAT_ID` in the environment to override the file. Do not commit your tokens.
2. The backend exposes `/api/notify-telegram`; POSTing there sends the current mission + alerts + analytics to Telegram. The UI button already uses that route, but you can also `curl` it with a custom message.
3. `scripts/notify-jarvis-telegram.js` (invoked via `run-telegram-notifier.sh`) reads the board, builds the alert, and posts only if a non-Done high card exists (use `--force` to bypass). You can run it manually or via the “Telegram notifier” LaunchAgent described below.

### Built-in Telegram routines
- macOS LaunchAgent `~/Library/LaunchAgents/com.clawdbot.agent-hq-telegram.plist` runs `run-telegram-notifier.sh` every 15 minutes (`StartInterval=900`) and at login. It will therefore ping Telegram any time a priority card pops up.
- Logs live in `logs/telegram-notifier.log` and `.err.log`. Force a notification with `node scripts/notify-jarvis-telegram.js --force --message "Custom message"`.

## Local network access

Even from another machine, open Mission Control via **http://192.168.1.129:4000** (host = 192.168.1.129, port 4000). The server listens on all interfaces, so any device on the same network can reach the React/Tailwind UI—just make sure the firewall allows that port.

Want me to hook this UI into another channel (Slack, Discord, email) or add webhook integrations?
