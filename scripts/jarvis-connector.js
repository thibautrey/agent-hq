#!/usr/bin/env node
/* eslint-disable no-console */

// Small CLI helper to pull /api/summary and print a Jarvis-friendly digest.
// Usage:
//   node scripts/jarvis-connector.js
//   AGENT_HQ_PORT=4000 node scripts/jarvis-connector.js --json

const port = process.env.AGENT_HQ_PORT || process.env.PORT || '4000';
const baseUrl = process.env.AGENT_HQ_BASE_URL || `http://localhost:${port}`;

const args = new Set(process.argv.slice(2));
const json = args.has('--json');

async function main() {
  const res = await fetch(`${baseUrl}/api/summary`);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`HTTP ${res.status}: ${body}`);
  }
  const data = await res.json();
  if (json) {
    console.log(JSON.stringify(data, null, 2));
    return;
  }

  const mission = data.mission || {};
  const alerts = Array.isArray(data.alerts) ? data.alerts : [];

  console.log('Jarvis Summary');
  console.log(`Mission: ${mission.name || '—'}`);
  console.log(`Objective: ${mission.globalObjective || '—'}`);
  console.log(`Priority: ${mission.priorityGuideline || '—'}`);
  console.log(`LastUpdated: ${mission.lastUpdated || '—'}`);
  console.log('');
  if (!alerts.length) {
    console.log('No high-priority alerts.');
    return;
  }
  console.log(`High-priority alerts (${alerts.length}):`);
  alerts.forEach((a, i) => {
    console.log(`${i + 1}. ${a.title} (${a.assignee || '—'} - ${a.column || '—'})`);
  });
}

main().catch((err) => {
  console.error(err.message || String(err));
  process.exitCode = 1;
});

