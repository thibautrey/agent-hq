const db = require('./db');

async function readBoard() {
  return db.readBoard();
}

async function createCard(payload) {
  return db.createCard(payload);
}

async function updateCard(id, patch) {
  return db.updateCard(id, patch);
}

async function deleteCard(id) {
  return db.deleteCard(id);
}

async function updateAgent(id, payload) {
  return db.updateAgent(id, payload);
}

async function readHighPriorityPending() {
  return db.readHighPriorityPending();
}

async function markHighPriorityHandled(cardId) {
  return db.markHighPriorityHandled(cardId);
}

module.exports = {
  readBoard,
  createCard,
  updateCard,
  deleteCard,
  updateAgent,
  readHighPriorityPending,
  markHighPriorityHandled,
};
