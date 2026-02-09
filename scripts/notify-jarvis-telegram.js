#!/usr/bin/env node
/* eslint-disable no-console */

// Sends a Telegram notification based on board state.
// Defaults to: "send only if there are high-priority alerts not in Done".
//
// Usage:
//   node scripts/notify-jarvis-telegram.js
//   node scripts/notify-jarvis-telegram.js --force
//   node scripts/notify-jarvis-telegram.js --message "hello"

const { readBoard } = require('../backend/store');
const { sendTelegramNotification } = require('../backend/telegram');

function parseArgs(argv) {
  const args = argv.slice(2);
  const out = { force: false, message: '' };
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--force') out.force = true;
    else if (a === '--message') out.message = String(args[i + 1] || '');
  }
  return out;
}

async function main() {
  const { force, message } = parseArgs(process.argv);
  const board = await readBoard();
  const result = await sendTelegramNotification({
    board,
    force,
    extraMessage: message,
    source: 'cron',
  });

  if (!result.sent) {
    console.log(`Not sent (${result.reason}).`);
    return;
  }
  console.log(`Sent (${result.alertCount} alert(s)).`);
}

main().catch((err) => {
  console.error(err.message || String(err));
  process.exitCode = 1;
});

