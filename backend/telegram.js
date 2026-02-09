const fs = require('fs');
const path = require('path');

// Resolve relative to this repo, not process.cwd().
const CONFIG_PATH = path.resolve(__dirname, '..', 'config', 'telegram.json');

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) return null;
  try {
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
  } catch (error) {
    console.warn('Impossible de lire agent-hq/config/telegram.json', error.message);
    return null;
  }
}

function getTelegramCredentials() {
  const config = loadConfig() || {};
  const botToken = process.env.AGENT_HQ_TELEGRAM_TOKEN || config.botToken;
  const chatId = process.env.AGENT_HQ_TELEGRAM_CHAT_ID || config.chatId;
  const invalidToken = botToken && botToken.includes('<');
  const invalidChat = chatId && chatId.includes('<');
  return {
    botToken: invalidToken ? null : botToken,
    chatId: invalidChat ? null : chatId,
  };
}

function formatAlertText(alerts) {
  if (!alerts.length) return 'Aucune alerte prioritaire';
  return alerts
    .map((alert, index) => `${index + 1}. ${alert.title} (${alert.assignee} — ${alert.column})`)
    .join('\n');
}

function formatSignals(signals) {
  if (!signals || !signals.length) return 'Aucun signal';
  return signals.map((signal) => `• ${signal}`).join('\n');
}

function buildPayload({ missionName, objective, priorityGuideline, alerts, signals, extraMessage, source }) {
  const lines = [];
  lines.push('🚀 Jarvis Mission Control');
  lines.push(`Mission : ${missionName || 'Non renseignée'}`);
  lines.push(`Objectif : ${objective || '—'}`);
  lines.push(`Priorité : ${priorityGuideline || '—'}`);
  lines.push('');
  lines.push('📌 Alertes prioritaires :');
  lines.push(formatAlertText(alerts));
  lines.push('');
  lines.push('📊 Signals analytics :');
  lines.push(formatSignals(signals));
  if (extraMessage) {
    lines.push('');
    lines.push(`Message : ${extraMessage}`);
  }
  lines.push('');
  lines.push(`Source : ${source}`);
  lines.push('');
  lines.push('✅ Livrables visibles sur la mission queue');
  return lines.join('\n');
}

async function postToTelegram(botToken, chatId, text) {
  const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
    }),
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Telegram API : ${response.status} ${body}`);
  }
  const data = await response.json();
  return data;
}

async function sendTelegramNotification({ board, force = false, extraMessage = '', source = 'Jarvis UI' }) {
  const { botToken, chatId } = getTelegramCredentials();
  if (!botToken || !chatId) {
    return { sent: false, reason: 'missing-credentials' };
  }

  const alerts = (board.cards || []).filter((card) => card.priority === 'high' && card.column !== 'Done');
  if (!alerts.length && !force && !extraMessage) {
    return { sent: false, reason: 'no-alerts' };
  }

  const payloadText = buildPayload({
    missionName: board.mission?.name,
    objective: board.mission?.globalObjective,
    priorityGuideline: board.mission?.priorityGuideline,
    alerts,
    signals: board.analytics?.signals || [],
    extraMessage,
    source,
  });

  await postToTelegram(botToken, chatId, payloadText);
  return {
    sent: true,
    alertCount: alerts.length,
  };
}

module.exports = {
  sendTelegramNotification,
  getTelegramCredentials,
};
