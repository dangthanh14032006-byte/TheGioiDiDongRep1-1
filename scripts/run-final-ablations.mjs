/**
 * Run v0 baseline + 4 single-variable ablations (v1..v4) against frozen data/exam-30-v3.json.
 * Default: 3 repeated runs per variant on a dedicated local Next.js production server.
 * Saves to reports/exam-30-final-<id>.json so historical files remain intact.
 */
import { spawn } from 'node:child_process';
import { setTimeout as pause } from 'node:timers/promises';

const variants = [
  { id: 'v0-baseline', label: 'v0 (mốc: topK=15, cand=12, hist=6)', env: {} },
  { id: 'v1-topk10', label: 'v1 (topK: 15→10)', env: { CHAT_CONSULT_TOP_K: '10' } },
  { id: 'v2-candidates8', label: 'v2 (ứng viên Gemini: 12→8)', env: { CHAT_GEMINI_CANDIDATES: '8' } },
  { id: 'v3-history4', label: 'v3 (lịch sử Gemini: 6→4)', env: { CHAT_GEMINI_HISTORY_TURNS: '4' } },
  { id: 'v4-no-gemini', label: 'v4 (tắt Gemini)', env: { CHAT_DISABLE_GEMINI: '1' } },
];

const repeat = process.argv[2] || '3';
const port = Number(process.argv[3] || 3106);
const endpoint = `http://localhost:${port}/api/chat`;
const onlyArg = process.argv[4] || '';
const selected = onlyArg ? variants.filter((v) => onlyArg.split(',').includes(v.id)) : variants;

async function ready(server) {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error(`Server exited early: ${server.exitCode}`);
    try {
      const response = await fetch(`http://localhost:${port}/api/db-status`, { signal: AbortSignal.timeout(2000) });
      if (response.ok) return;
    } catch { /* still starting */ }
    await pause(1000);
  }
  throw new Error('Next.js server did not become ready');
}

for (const variant of selected) {
  const clean = Object.fromEntries(
    Object.entries(process.env).filter(([key]) =>
      !['CHAT_CONSULT_TOP_K', 'CHAT_GEMINI_CANDIDATES', 'CHAT_GEMINI_HISTORY_TURNS', 'CHAT_DISABLE_GEMINI'].includes(key),
    ),
  );
  const env = { ...clean, ...variant.env };
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(port)],
    { cwd: process.cwd(), env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stderr.on('data', (chunk) => {
    const s = String(chunk);
    if (!/ExperimentalWarning/.test(s)) process.stderr.write(`[${variant.id}] ${s}`);
  });
  try {
    await ready(server);
    process.stdout.write(`\n=== Running ${variant.id}: ${variant.label} (repeat=${repeat}) ===\n`);
    const outPath = `reports/exam-30-final-${variant.id}.json`;
    const evaluator = spawn(process.execPath, [
      'scripts/evaluate-exam-30.mjs', endpoint, outPath, repeat, 'data/exam-30-v3.json',
    ], { cwd: process.cwd(), env, windowsHide: true, stdio: 'inherit' });
    const exitCode = await new Promise((resolve) => evaluator.on('exit', resolve));
    if (exitCode !== 0) throw new Error(`Evaluator failed for ${variant.id}: ${exitCode}`);
  } finally {
    server.kill();
    await pause(2000);
  }
}
process.stdout.write('\nAll selected variants completed.\n');
