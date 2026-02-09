const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sqlite3 = require('sqlite3').verbose();

const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const AGENT_HQ_ROOT = path.resolve(__dirname, '..');
const DB_PATH = path.join(AGENT_HQ_ROOT, 'data', 'mission.db');
const BOARD_JSON_PATH = path.join(AGENT_HQ_ROOT, 'data', 'board.json');

let dbInstance;
let initPromise;

function openDatabase() {
  if (dbInstance) return dbInstance;
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  dbInstance = new sqlite3.Database(DB_PATH, sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE);
  return dbInstance;
}

function run(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve(this);
    });
  });
}

function all(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

function get(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

async function ensureInitialized() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const db = openDatabase();
    await run(db, `
      CREATE TABLE IF NOT EXISTS mission (
        id TEXT PRIMARY KEY,
        name TEXT,
        globalObjective TEXT,
        priorityGuideline TEXT,
        lastUpdated TEXT,
        columns TEXT
      );
    `);
    await run(db, `
      CREATE TABLE IF NOT EXISTS agents (
        id TEXT PRIMARY KEY,
        type TEXT,
        displayName TEXT,
        status TEXT,
        workload TEXT,
        skills TEXT,
        attention TEXT,
        prompt TEXT,
        instructions TEXT
      );
    `);
    await run(db, `
      CREATE TABLE IF NOT EXISTS cards (
        id TEXT PRIMARY KEY,
        title TEXT,
        context TEXT,
        column TEXT,
        priority TEXT,
        status TEXT,
        assignee TEXT,
        tags TEXT,
        notes TEXT,
        deliverables TEXT,
        timeline TEXT
      );
    `);
      await run(db, `
      CREATE TABLE IF NOT EXISTS analytics_signals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        signal TEXT
      );
    `);
    await run(db, `
      CREATE TABLE IF NOT EXISTS high_priority_jobs (
        cardId TEXT PRIMARY KEY,
        handledAt TEXT
      );
    `);
    try {
      await run(db, `ALTER TABLE agents ADD COLUMN prompt TEXT`);
    } catch (error) { }
    try {
      await run(db, `ALTER TABLE agents ADD COLUMN instructions TEXT`);
    } catch (error) { }
    await seedIfNeeded();
  })();
  return initPromise;
}

async function seedIfNeeded() {
  const db = openDatabase();
  const row = await get(db, 'SELECT COUNT(*) as count FROM mission');
  if (row && row.count > 0) return;
  if (!fs.existsSync(BOARD_JSON_PATH)) return;
  const boardContent = fs.readFileSync(BOARD_JSON_PATH, 'utf-8');
  const board = JSON.parse(boardContent);
  const mission = board.mission || {};
  await run(db, `
    INSERT INTO mission (id, name, globalObjective, priorityGuideline, lastUpdated, columns)
    VALUES (?, ?, ?, ?, ?, ?)
  `, [
    'mission',
    mission.name || 'Growth squad',
    mission.globalObjective || '',
    mission.priorityGuideline || '',
    mission.lastUpdated || new Date().toISOString(),
    JSON.stringify(mission.columns || ['Inbox', 'Assigned', 'Active', 'Review', 'Done', 'Waiting']),
  ]);
  const insertAgent = db.prepare(`
    INSERT OR REPLACE INTO agents (id, type, displayName, status, workload, skills, attention)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  (board.agents || []).forEach((agent) => {
    insertAgent.run([
      agent.id,
      agent.type || 'specialist',
      agent.displayName,
      agent.status || '',
      agent.workload || '',
      JSON.stringify(agent.skills || []),
      JSON.stringify(agent.attention || []),
      agent.prompt || '',
      agent.instructions || '',
    ]);
  });
  insertAgent.finalize();
  const insertCard = db.prepare(`
    INSERT OR REPLACE INTO cards (id, title, context, column, priority, status, assignee, tags, notes, deliverables, timeline)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  (board.cards || []).forEach((card) => {
    insertCard.run([
      card.id,
      card.title,
      card.context || '',
      card.column || 'Inbox',
      card.priority || 'normal',
      card.status || '',
      card.assignee || '',
      JSON.stringify(card.tags || []),
      JSON.stringify(card.notes || []),
      JSON.stringify(card.deliverables || []),
      JSON.stringify(card.timeline || {}),
    ]);
  });
  insertCard.finalize();
  const insertSignal = db.prepare('INSERT INTO analytics_signals (signal) VALUES (?)');
  (board.analytics?.signals || []).forEach((signal) => {
    insertSignal.run([signal]);
  });
  insertSignal.finalize();
}

async function readBoard() {
  await ensureInitialized();
  const db = openDatabase();
  const missionRow = await get(db, 'SELECT * FROM mission LIMIT 1');
  const mission = missionRow
    ? {
        id: missionRow.id,
        name: missionRow.name,
        globalObjective: missionRow.globalObjective,
        priorityGuideline: missionRow.priorityGuideline,
        lastUpdated: missionRow.lastUpdated,
        columns: JSON.parse(missionRow.columns || '[]'),
      }
    : null;
  const cards = await all(db, 'SELECT * FROM cards ORDER BY rowid DESC');
const agents = await all(db, 'SELECT * FROM agents ORDER BY displayName');
  const signals = await all(db, 'SELECT signal FROM analytics_signals ORDER BY id');

  return {
    mission,
    columns: mission?.columns || ['Inbox', 'Assigned', 'Active', 'Review', 'Done', 'Waiting'],
    agents: agents.map((row) => ({
      id: row.id,
      type: row.type,
      displayName: row.displayName,
      status: row.status,
      workload: row.workload,
      skills: JSON.parse(row.skills || '[]'),
      attention: JSON.parse(row.attention || '[]'),
      prompt: row.prompt || '',
      instructions: row.instructions || '',
    })),
    cards: cards.map((row) => ({
      id: row.id,
      title: row.title,
      context: row.context,
      column: row.column,
      priority: row.priority,
      status: row.status,
      assignee: row.assignee,
      tags: JSON.parse(row.tags || '[]'),
      notes: JSON.parse(row.notes || '[]'),
      deliverables: JSON.parse(row.deliverables || '[]'),
      timeline: JSON.parse(row.timeline || '{}'),
    })),
    analytics: {
      signals: signals.map((row) => row.signal),
    },
  };
}

async function readHighPriorityPending() {
  await ensureInitialized();
  const db = openDatabase();
  return all(db, `
    SELECT c.*
    FROM cards c
    LEFT JOIN high_priority_jobs hp ON hp.cardId = c.id
    WHERE c.priority = 'high' AND c.column != 'Done' AND hp.cardId IS NULL
    ORDER BY c.rowid ASC
  `);
}

async function updateAgent(id, { prompt, instructions }) {
  await ensureInitialized();
  const db = openDatabase();
  const existing = await get(db, 'SELECT * FROM agents WHERE id = ?', [id]);
  if (!existing) {
    throw new Error('Agent introuvable');
  }
  await run(db, `UPDATE agents SET prompt = ?, instructions = ? WHERE id = ?`, [
    prompt ?? existing.prompt,
    instructions ?? existing.instructions,
    id,
  ]);
  return {
    id,
    prompt: prompt ?? existing.prompt,
    instructions: instructions ?? existing.instructions,
  };
}

async function markHighPriorityHandled(cardId) {
  const db = openDatabase();
  await run(db, `INSERT OR IGNORE INTO high_priority_jobs (cardId, handledAt) VALUES (?, ?)`, [
    cardId,
    new Date().toISOString(),
  ]);
}

async function createCard(payload) {
  await ensureInitialized();
  const db = openDatabase();
  const timeline = JSON.stringify(payload.timeline || {});
  const cardId = payload.id || crypto.randomUUID?.() || `card-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  await run(
    db,
    `INSERT INTO cards (id, title, context, column, priority, status, assignee, tags, notes, deliverables, timeline)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      cardId,
      payload.title,
      payload.context,
      payload.column,
      payload.priority,
      payload.status,
      payload.assignee,
      JSON.stringify(payload.tags || []),
      JSON.stringify(payload.notes || []),
      JSON.stringify(payload.deliverables || []),
      timeline,
    ]
  );
  await run(db, 'UPDATE mission SET lastUpdated = ? WHERE id = ?', [new Date().toISOString(), 'mission']);
  const row = await get(db, 'SELECT * FROM cards WHERE id = ?', [cardId]);
  return {
    id: row.id,
    title: row.title,
    context: row.context,
    column: row.column,
    priority: row.priority,
    status: row.status,
    assignee: row.assignee,
    tags: JSON.parse(row.tags || '[]'),
    notes: JSON.parse(row.notes || '[]'),
    deliverables: JSON.parse(row.deliverables || '[]'),
    timeline: JSON.parse(row.timeline || '{}'),
  };
}

async function updateCard(id, patch) {
  await ensureInitialized();
  const db = openDatabase();
  const existing = await get(db, 'SELECT * FROM cards WHERE id = ?', [id]);
  if (!existing) {
    throw new Error('Carte introuvable');
  }
  const next = {
    ...existing,
    ...patch,
    tags: JSON.stringify(patch.tags ?? JSON.parse(existing.tags || '[]')),
    notes: JSON.stringify(patch.notes ?? JSON.parse(existing.notes || '[]')),
    deliverables: JSON.stringify(patch.deliverables ?? JSON.parse(existing.deliverables || '[]')),
    timeline: JSON.stringify({
      ...JSON.parse(existing.timeline || '{}'),
      ...patch.timeline,
      updated: new Date().toISOString(),
    }),
  };
  await run(
    db,
    `UPDATE cards SET
      title = ?,
      context = ?,
      column = ?,
      priority = ?,
      status = ?,
      assignee = ?,
      tags = ?,
      notes = ?,
      deliverables = ?,
      timeline = ?
    WHERE id = ?`,
    [
      next.title,
      next.context,
      next.column,
      next.priority,
      next.status,
      next.assignee,
      next.tags,
      next.notes,
      next.deliverables,
      next.timeline,
      id,
    ]
  );
  await run(db, 'UPDATE mission SET lastUpdated = ? WHERE id = ?', [new Date().toISOString(), 'mission']);
  return {
    id: next.id,
    title: next.title,
    context: next.context,
    column: next.column,
    priority: next.priority,
    status: next.status,
    assignee: next.assignee,
    tags: JSON.parse(next.tags || '[]'),
    notes: JSON.parse(next.notes || '[]'),
    deliverables: JSON.parse(next.deliverables || '[]'),
    timeline: JSON.parse(next.timeline || '{}'),
  };
}

async function deleteCard(id) {
  await ensureInitialized();
  const db = openDatabase();
  const info = await run(db, 'DELETE FROM cards WHERE id = ?', [id]);
  if (info.changes === 0) {
    throw new Error('Carte introuvable');
  }
  await run(db, 'UPDATE mission SET lastUpdated = ? WHERE id = ?', [new Date().toISOString(), 'mission']);
  return true;
}

module.exports = {
  readBoard,
  createCard,
  updateCard,
  deleteCard,
  readHighPriorityPending,
  markHighPriorityHandled,
};
