const express = require('express');
const cors = require('cors');
const path = require('path');
const { readBoard, createCard, updateCard, deleteCard, updateAgent, readHighPriorityPending, markHighPriorityHandled } = require('./store');
const { sendTelegramNotification } = require('./telegram');

const app = express();
const PORT = Number(process.env.AGENT_HQ_PORT || process.env.PORT || 4000);
const ROOT_DIR = path.resolve(__dirname, '..');
const FRONTEND_DIST = path.resolve(ROOT_DIR, 'frontend-react', 'dist');
const API_TOKEN = process.env.AGENT_HQ_API_TOKEN || '';

app.use(cors());
app.use(express.json());
app.use(express.static(FRONTEND_DIST));

function requireAuth(req, res, next) {
  if (!API_TOKEN) return next();
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
  if (!token || token !== API_TOKEN) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  return next();
}

function respondError(res, error) {
  console.error(error);
  res.status(500).json({ error: 'Erreur serveur' });
}

function isStringArray(value) {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function normalizeDue(input) {
  if (!input || typeof input !== 'string') return null;
  // Accept YYYY-MM-DD or any Date-parsable string.
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) {
    return new Date(`${input}T00:00:00.000Z`).toISOString();
  }
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function normalizeAssignee(input, board) {
  if (!input || typeof input !== 'string') return '';
  const agents = Array.isArray(board?.agents) ? board.agents : [];
  const byId = agents.find((a) => a && a.id === input);
  if (byId) return byId.id;
  const byDisplay = agents.find((a) => a && a.displayName === input);
  if (byDisplay) return byDisplay.id;
  // Keep raw string as a fallback (backwards compatibility).
  return input;
}

function pickAllowedCardFields(body, board, { forCreate }) {
  const input = body && typeof body === 'object' ? body : {};
  const out = {};

  if (typeof input.title === 'string') out.title = input.title.trim();
  if (typeof input.context === 'string') out.context = input.context.trim();
  if (typeof input.status === 'string') out.status = input.status.trim();

  if (typeof input.priority === 'string') {
    const p = input.priority.toLowerCase();
    if (['low', 'normal', 'high'].includes(p)) out.priority = p;
  }

  if (typeof input.column === 'string') {
    const col = input.column.trim();
    const allowedColumns = Array.isArray(board?.columns) ? board.columns : [];
    if (!allowedColumns.length || allowedColumns.includes(col)) out.column = col;
  }

  if (typeof input.assignee === 'string') {
    out.assignee = normalizeAssignee(input.assignee, board);
  }

  if (isStringArray(input.tags)) out.tags = input.tags;
  if (isStringArray(input.notes)) out.notes = input.notes;
  if (isStringArray(input.deliverables)) out.deliverables = input.deliverables;

  // Due date: support both legacy `due` at root and `timeline.due`.
  const dueCandidate = Object.prototype.hasOwnProperty.call(input, 'due')
    ? input.due
    : input?.timeline && Object.prototype.hasOwnProperty.call(input.timeline, 'due')
      ? input.timeline.due
      : undefined;
  if (dueCandidate === null || dueCandidate === '') {
    out.timeline = { due: null };
  } else {
    const due = normalizeDue(dueCandidate);
    if (due) out.timeline = { due };
  }

  return out;
}

function ensureBoardInvariants(board) {
  if (!board.mission || typeof board.mission !== 'object') board.mission = {};
  if (!Array.isArray(board.cards)) board.cards = [];
  if (!Array.isArray(board.columns)) board.columns = ['Inbox', 'Assigned', 'Active', 'Review', 'Done', 'Waiting'];
  if (!Array.isArray(board.agents)) board.agents = [];
  if (!board.analytics || typeof board.analytics !== 'object') board.analytics = { signals: [] };
}

function inferQuickFields(text, board) {
  const normalized = (text || '').trim();
  const lower = normalized.toLowerCase();
  const title = normalized.split(/[\.\n]/)[0].trim();
  const defaultColumn = board.columns?.[0] || 'Inbox';
  const column = (() => {
    if (/\breview\b|\brelecture\b|\bvalide\b/.test(lower)) return 'Review';
    if (/\bpublish\b|\brelease\b|\blive\b|\bdeploy\b/.test(lower)) return 'Done';
    if (/\bdesign\b|\bux\b|\bmaquette\b/.test(lower)) return 'Review';
    if (/\bdev\b|\bimplémente\b|\bbuild\b|\bcoder\b|\bsite\b/.test(lower)) return 'Active';
    if (/\bpodcast\b|\barticle\b|\bcontenu\b|\bcopy\b/.test(lower)) return 'Assigned';
    if (/\binvestiguer\b|\bissue\b|\bsuivi\b|\bfunnel\b/.test(lower)) return 'Waiting';
    return defaultColumn;
  })();
  const priority = /\burgent\b|\basap\b|\bbloquant\b|\bcrucial\b/.test(lower) ? 'high' : 'normal';
  const assignee = (() => {
    const lookup = {
      seo: ['seo', 'référencement'],
      content: ['contenu', 'blog', 'podcast', 'copy'],
      design: ['design', 'ux', 'maquette', 'visuel'],
      dev: ['dev', 'build', 'code', 'tech'],
      analytics: ['analytics', 'data', 'funnel', 'traff'],
      review: ['review', 'qa', 'validation'],
    };
    for (const agent of board.agents || []) {
      for (const alias of lookup[agent.id] || []) {
        if (lower.includes(alias)) return agent.id;
      }
    }
    for (const [agentId, aliases] of Object.entries(lookup)) {
      if (aliases.some((a) => lower.includes(a))) {
        return agentId;
      }
    }
    return board.agents?.[0]?.id || 'jarvis';
  })();
  const notes = ['Entry rapide générée par Jarvis'];
  const deliverableLabel = `Livrable : ${title || 'à définir'}`;
  return {
    title: title || normalized.slice(0, 70) || 'Nouvelle tâche',
    context: normalized,
    column,
    priority,
    assignee,
    notes,
    tags: ['quick-entry'],
    status: 'New',
    deliverables: [deliverableLabel],
  };
}

app.get('/api/board', async (req, res) => {
  try {
    const board = await readBoard();
    res.json(board);
  } catch (error) {
    respondError(res, error);
  }
});

app.get('/api/agents', async (req, res) => {
  try {
    const board = await readBoard();
    res.json(board.agents || []);
  } catch (error) {
    respondError(res, error);
  }
});

app.put('/api/agents/:id', requireAuth, async (req, res) => {
  try {
    const updates = {};
    if (typeof req.body.prompt === 'string') updates.prompt = req.body.prompt.trim();
    if (typeof req.body.instructions === 'string') updates.instructions = req.body.instructions.trim();
    if (!Object.keys(updates).length) {
      return res.status(400).json({ error: 'prompt-or-instructions-required' });
    }
    const agent = await updateAgent(req.params.id, updates);
    res.json(agent);
  } catch (error) {
    if (error.message && error.message.includes('introuvable')) {
      return res.status(404).json({ error: 'Agent introuvable' });
    }
    respondError(res, error);
  }
});

app.post('/api/cards', requireAuth, async (req, res) => {
  try {
    const board = await readBoard();
    ensureBoardInvariants(board);
    const fields = pickAllowedCardFields(req.body, board, { forCreate: true });
    if (!fields.title || !fields.context) {
      return res.status(400).json({ error: 'title-and-context-required' });
    }
    const payload = {
      column: fields.column || 'Inbox',
      priority: fields.priority || 'normal',
      status: fields.status || 'New',
      tags: fields.tags,
      notes: fields.notes,
      deliverables: fields.deliverables,
      timeline: {
        due: fields.timeline?.due ?? null,
      },
      ...fields,
    };
    const card = await createCard(payload);
    res.status(201).json(card);
  } catch (error) {
    respondError(res, error);
  }
});

app.post('/api/cards/quick', requireAuth, async (req, res) => {
  try {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) {
      return res.status(400).json({ error: 'Text is required' });
    }
    const board = await readBoard();
    ensureBoardInvariants(board);
    const payload = inferQuickFields(text, board);
    const card = await createCard(payload);
    res.status(201).json(card);
  } catch (error) {
    respondError(res, error);
  }
});

app.put('/api/cards/:id', requireAuth, async (req, res) => {
  try {
    const board = await readBoard();
    ensureBoardInvariants(board);
    const patch = pickAllowedCardFields(req.body, board, { forCreate: false });
    const updatedCard = await updateCard(req.params.id, patch);
    res.json(updatedCard);
  } catch (error) {
    if (error.message && error.message.includes('introuvable')) {
      return res.status(404).json({ error: 'Carte introuvable' });
    }
    respondError(res, error);
  }
});

app.delete('/api/cards/:id', requireAuth, async (req, res) => {
  try {
    await deleteCard(req.params.id);
    res.json({ ok: true });
  } catch (error) {
    if (error.message && error.message.includes('introuvable')) {
      return res.status(404).json({ error: 'Carte introuvable' });
    }
    respondError(res, error);
  }
});

app.get('/api/summary', async (req, res) => {
  try {
    const board = await readBoard();
    const alerts = (board.cards || [])
      .filter((card) => card.priority === 'high' && card.column !== 'Done')
      .map((card) => ({
        id: card.id,
        title: card.title,
        column: card.column,
        assignee: card.assignee,
        status: card.status
      }));
    res.json({ mission: board.mission, alerts, totalCards: (board.cards || []).length });
  } catch (error) {
    respondError(res, error);
  }
});

app.post('/api/notify-telegram', requireAuth, async (req, res) => {
  try {
    const board = await readBoard();
    const force = Boolean(req.body?.force);
    const result = await sendTelegramNotification({
      board,
      force,
      extraMessage: (req.body?.message && String(req.body.message)) || '',
      source: 'Jarvis UI',
    });
    if (!result.sent) {
      return res.status(400).json({ ok: false, reason: result.reason });
    }
    res.json({ ok: true, alertCount: result.alertCount });
  } catch (error) {
    respondError(res, error);
  }
});

app.use((req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(FRONTEND_DIST, 'index.html'));
});

app.use((req, res) => {
  res.status(404).send('Non trouvé');
});

const HIGH_PRIORITY_INTERVAL_MS = Number(process.env.AGENT_HQ_HIGH_PRIORITY_INTERVAL_MS || 5000);

async function handleHighPriorityCard(card) {
  console.log(`[Agent HQ] High-priority card detected: ${card.id} - ${card.title}`);
  if (card.column !== 'Active') {
    await updateCard(card.id, { column: 'Active', status: 'En cours' });
  }
  const board = await readBoard();
  await sendTelegramNotification({
    board,
    force: true,
    extraMessage: `Nouvelle carte prioritaire détectée : ${card.title}`,
    source: 'HighPriorityWatcher',
  });
  await markHighPriorityHandled(card.id);
}

async function processHighPriorityQueue() {
  try {
    const pending = await readHighPriorityPending();
    for (const card of pending) {
      try {
        await handleHighPriorityCard(card);
      } catch (error) {
        console.error('[Agent HQ] failed to handle high-priority card', card.id, error);
      }
    }
  } catch (error) {
    console.error('[Agent HQ] high-priority watcher failed', error);
  }
}

processHighPriorityQueue();
setInterval(processHighPriorityQueue, HIGH_PRIORITY_INTERVAL_MS);

app.listen(PORT, () => {
  console.log(`Agent HQ en écoute sur http://localhost:${PORT}`);
});
