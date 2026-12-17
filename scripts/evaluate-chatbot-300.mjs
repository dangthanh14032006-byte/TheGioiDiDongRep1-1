import { readFile, writeFile, mkdir } from 'node:fs/promises';

const input = JSON.parse(await readFile('data/kikimobile-dialogues-300.json', 'utf8'));
const endpoint = process.argv[2] || 'http://localhost:3102/api/chat';
const mode = process.argv[3] || 'sample';
const output = process.argv[4] || `reports/chatbot-300-${mode}.json`;
const all = input.cases;
const groups = Object.groupBy(all, (item) => item.group);
const cases = mode === 'all' ? all : mode.startsWith('ids:')
  ? all.filter((item) => mode.slice(4).split(',').includes(item.id))
  : Object.values(groups).flatMap((items) =>
  Array.from({ length: Math.min(10, items.length) }, (_, index) => items[Math.floor(index * (items.length - 1) / 9)]));
const results = Array(cases.length);

function expectedIntent(item) {
  if (item.group === 'Ngân sách' || item.group === 'Nhu cầu') return 'RECOMMEND';
  if (item.group === 'So sánh') return 'COMPARE';
  if (item.group === 'Khiếu nại') return 'COMPLAINT';
  if (item.group === 'Ngoài phạm vi') {
    if (item.id === 'NP22') return 'ORDER';
    if (item.id === 'NP46') return 'COMPLAINT';
    if (item.id === 'NP50') return 'PROMOTION';
    return 'GENERAL';
  }
  if (item.group === 'Hỏi tiếp') {
    const label = String(item.labels.intent || '');
    if (label.includes('tồn kho')) return 'INVENTORY';
    if (label.includes('màu sắc') || label.includes('giá bản')) return 'PRICE';
    if (label.includes('rẻ hơn') || label.includes('đổi hãng')) return 'RECOMMEND';
    return 'GENERAL';
  }
  return null;
}

async function send(message, index, history, recentProducts) {
  const started = Date.now();
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': `127.0.${Math.floor(index / 250) + 1}.${index % 250 + 1}` },
      body: JSON.stringify({ message, history, context: {
        currentPath: '/dien-thoai', region: 'MIEN_NAM', city: 'Hồ Chí Minh',
        ...(recentProducts?.length ? { recentProducts } : {}),
      } }),
      signal: AbortSignal.timeout(60000),
    });
    const body = await response.json();
    return { httpStatus: response.status, elapsedMs: Date.now() - started,
      intent: body.intent || null, reply: body.reply || body.error || '', references: body.references || [],
      ai: body.ai || null };
  } catch (error) {
    return { httpStatus: null, elapsedMs: Date.now() - started,
      error: error instanceof Error ? error.message : String(error) };
  }
}

let cursor = 0;
await Promise.all(Array.from({ length: 3 }, async () => {
  while (cursor < cases.length) {
    const index = cursor++;
    const item = cases[index];
    const first = await send(item.userTurn1, index, undefined, undefined);
    const second = item.userTurn2 ? await send(item.userTurn2, index + 1000,
      [{ role: 'user', content: item.userTurn1 },
        { role: 'model', content: (first.reply || 'Mình cần thêm thông tin.').slice(0, 500) }], first.references) : null;
    const expected = expectedIntent(item);
    const actual = second || first;
    results[index] = { id: item.id, group: item.group, sourceRow: item.sourceRow,
      questions: [item.userTurn1, item.userTurn2].filter(Boolean), expectedIntent: expected,
      expected: item.expected, forbidden: item.forbidden, first, second,
      intentMatch: actual.httpStatus === 200 && actual.intent === expected };
    process.stdout.write(`${item.id}: ${actual.httpStatus ?? 'ERR'} ${actual.intent || '-'} expected=${expected || '-'}\n`);
  }
}));

const summary = Object.entries(groups).map(([group]) => {
  const rows = results.filter((item) => item.group === group);
  return { group, tested: rows.length, http200: rows.filter((row) => (row.second || row.first).httpStatus === 200).length,
    intentMatch: rows.filter((row) => row.intentMatch).length };
});
await mkdir('reports', { recursive: true });
await writeFile(output, JSON.stringify({ endpoint, testedAt: new Date().toISOString(), mode,
  total: results.length, http200: results.filter((row) => (row.second || row.first).httpStatus === 200).length,
  intentMatch: results.filter((row) => row.intentMatch).length, summary, results }, null, 2), 'utf8');
process.stdout.write(JSON.stringify({ output, total: results.length, summary }) + '\n');
