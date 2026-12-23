/** Run four one-variable changes against the frozen 30-question testset. */
import { spawn } from 'node:child_process';
import { setTimeout as pause } from 'node:timers/promises';

const variants = [
  { id: 'v1-topk10', env: { CHAT_CONSULT_TOP_K: '10' } },
  { id: 'v2-candidates8', env: { CHAT_GEMINI_CANDIDATES: '8' } },
  { id: 'v3-history4', env: { CHAT_GEMINI_HISTORY_TURNS: '4' } },
  { id: 'v4-no-gemini', env: { CHAT_DISABLE_GEMINI: '1' } },
];
const repeat = process.argv[2] || '1';
const port = Number(process.argv[3] || 3103);
const endpoint = `http://localhost:${port}/api/chat`;

async function ready(server) {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error(`Server exited: ${server.exitCode}`);
    try {
      const response = await fetch(`http://localhost:${port}/api/db-status`, { signal: AbortSignal.timeout(1000) });
      if (response.ok) return;
    } catch { /* still starting */ }
    await pause(1000);
  }
  throw new Error('Next.js server did not become ready');
}

for (const variant of variants) {
  const clean = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('CHAT_CONSULT_TOP_K')
    && !key.startsWith('CHAT_GEMINI_CANDIDATES') && !key.startsWith('CHAT_GEMINI_HISTORY_TURNS') && !key.startsWith('CHAT_DISABLE_GEMINI')));
  const env = { ...clean, ...variant.env };
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(port)],
    { cwd: process.cwd(), env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stdout.on('data', (chunk) => process.stdout.write(`[${variant.id} server] ${chunk}`));
  server.stderr.on('data', (chunk) => process.stderr.write(`[${variant.id} server] ${chunk}`));
  try {
    await ready(server);
    process.stdout.write(`Running ${variant.id} with ${JSON.stringify(variant.env)}\n`);
    const evaluator = spawn(process.execPath, ['scripts/evaluate-exam-30.mjs', endpoint,
      `reports/exam-30-${variant.id}.json`, repeat, 'data/exam-30-v3.json'],
    { cwd: process.cwd(), env, windowsHide: true, stdio: 'inherit' });
    const exitCode = await new Promise((resolve) => evaluator.on('exit', resolve));
    if (exitCode !== 0) throw new Error(`Evaluator failed for ${variant.id}: ${exitCode}`);
  } finally {
    server.kill();
    await pause(1500);
  }
}
