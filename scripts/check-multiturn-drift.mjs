/**
 * Multi-turn drift & clarification checker.
 * Usage: node scripts/check-multiturn-drift.mjs [endpoint] [output.json] [scenarios.json]
 * Mirrors ChatbotWidget: history = last 8 messages (500 chars), recentProducts = references of the latest bot turn that had references.
 */
import { readFile, writeFile } from 'node:fs/promises';

const endpoint = process.argv[2] || 'http://localhost:3107/api/chat';
const output = process.argv[3] || 'reports/multiturn-drift-results.json';
const suitePath = process.argv[4] || 'data/multiturn-scenarios-v1.json';
const suite = JSON.parse(await readFile(suitePath, 'utf8'));
const delayMs = Math.max(0, Number(process.env.CHAT_TEST_DELAY_MS || 0));
const low = (s) => String(s || '').toLocaleLowerCase('vi-VN');
const CLARIFY_WORDS = /(ngân sách|nhu cầu|ưu tiên|loại|dùng để|dùng chủ yếu|hãng|điện thoại|laptop|tablet|máy tính bảng|đồng hồ|phụ kiện|mẫu nào)/i;

function evaluate(reply, body, expect) {
  const failures = [];
  const refs = Array.isArray(body.references) ? body.references : [];
  const listedProducts = (reply.match(/^\s*-\s+.+?:\s+từ\s+\d/gm) || []).length;
  const prices = Array.from(reply.matchAll(/(?:từ|giá:)\s*(\d{1,3}(?:[.,]\d{3})+)\s*[₫đ]/gi), (m) => Number(m[1].replace(/[.,]/g, '')));
  if (expect.intents && !expect.intents.includes(body.intent)) failures.push(`intent=${body.intent} ∉ [${expect.intents.join(',')}]`);
  if (expect.clarify) {
    if (!/\?/.test(reply)) failures.push('không đặt câu hỏi lại');
    if (!CLARIFY_WORDS.test(reply)) failures.push('câu hỏi lại không nhắm vào thông tin còn thiếu');
    if (listedProducts > 0 || refs.length > 0) failures.push(`đã liệt kê ${Math.max(listedProducts, refs.length)} sản phẩm thay vì hỏi lại`);
  }
  if (expect.ask) {
    if (!/\?/.test(reply)) failures.push('không có câu hỏi gợi mở');
    if (!CLARIFY_WORDS.test(reply)) failures.push('câu hỏi gợi mở không nhắm thông tin còn thiếu');
  }
  if (expect.noProducts === true && (listedProducts > 0 || refs.length > 0)) failures.push('chèn sản phẩm không liên quan');
  if (expect.categories) {
    const wrong = refs.filter((r) => r.category && !expect.categories.includes(r.category));
    if (wrong.length) failures.push(`lệch danh mục: ${wrong.map((r) => `${r.name} [${r.category}]`).join('; ')}`);
  }
  if (expect.maxPrice && prices.some((p) => p > expect.maxPrice)) failures.push(`giá vượt ${expect.maxPrice}: ${prices.filter((p) => p > expect.maxPrice).join(', ')}`);
  if (expect.minPrice && prices.some((p) => p < expect.minPrice)) failures.push(`giá thấp hơn ${expect.minPrice}: ${prices.filter((p) => p < expect.minPrice).join(', ')}`);
  if (expect.any && !expect.any.some((s) => low(reply).includes(low(s)))) failures.push(`thiếu một trong: ${expect.any.join(' | ')}`);
  if (expect.all) for (const s of expect.all) if (!low(reply).includes(low(s))) failures.push(`thiếu: ${s}`);
  if (expect.none) for (const s of expect.none) if (low(reply).includes(low(s))) failures.push(`có chuỗi cấm: ${s}`);
  return { failures, refs, prices, listedProducts };
}

const results = [];
let turnTotal = 0, turnPass = 0, scenarioPass = 0;
for (const [si, sc] of suite.scenarios.entries()) {
  const history = [];
  let recentProducts;
  const turns = [];
  for (const [ti, turn] of sc.turns.entries()) {
    if (turnTotal > 0 && delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
    const started = performance.now();
    let body = {}, status = 0;
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.77.${si + 1}.${ti + 1}` },
        body: JSON.stringify({ message: turn.q, history: history.slice(-8), context: {
          currentPath: '/', region: 'MIEN_NAM', city: 'Hồ Chí Minh', ...(recentProducts ? { recentProducts } : {}),
        } }),
        signal: AbortSignal.timeout(60000),
      });
      status = res.status;
      body = await res.json();
    } catch (error) { body = { reply: '', error: String(error) }; }
    const reply = String(body.reply || body.error || '');
    const ev = status === 200 ? evaluate(reply, body, turn.expect) : { failures: [`HTTP ${status}`], refs: [], prices: [] };
    const pass = ev.failures.length === 0;
    turnTotal++; if (pass) turnPass++;
    turns.push({ q: turn.q, expect: turn.expect, intent: body.intent, pass, failures: ev.failures,
      references: ev.refs.map((r) => `${r.name} [${r.category}]`), prices: ev.prices, ms: Math.round(performance.now() - started), reply });
    history.push({ role: 'user', content: turn.q.slice(0, 500) }, { role: 'model', content: reply.slice(0, 500) });
    if (ev.refs.length) recentProducts = ev.refs.filter((r) => r.name && r.slug && r.category).slice(0, 10);
    process.stdout.write(`${sc.id}.${ti + 1} ${pass ? 'PASS' : 'FAIL'} [${body.intent}] ${turn.q}${pass ? '' : `\n      → ${ev.failures.join(' | ')}`}\n`);
  }
  const ok = turns.every((t) => t.pass);
  if (ok) scenarioPass++;
  results.push({ id: sc.id, title: sc.title, pass: ok, turns });
}
const summary = { suite: suite.version, testedAt: new Date().toISOString(), endpoint,
  scenarios: suite.scenarios.length, scenarioPass, turns: turnTotal, turnPass,
  turnPassPct: Number((turnPass / turnTotal * 100).toFixed(1)) };
await writeFile(output, JSON.stringify({ summary, results }, null, 2), 'utf8');
const md = [`# Kiểm tra hội thoại liên tục (${suite.version})`, '',
  `- Chạy lúc: ${summary.testedAt}`, `- Kịch bản đạt trọn vẹn: **${scenarioPass}/${summary.scenarios}**`,
  `- Lượt đạt: **${turnPass}/${turnTotal} (${summary.turnPassPct}%)**`, '',
  ...results.flatMap((r) => [`## ${r.id} — ${r.title} ${r.pass ? '✅' : '❌'}`, '',
    '| # | Khách hỏi | Intent | Kết quả | Ghi chú |', '|---:|---|---|---|---|',
    ...r.turns.map((t, i) => `| ${i + 1} | ${t.q} | ${t.intent || '-'} | ${t.pass ? 'Đạt' : 'Lỗi'} | ${(t.failures.join('; ') || (t.references.slice(0, 3).join('; ') || 'Không kèm sản phẩm')).replaceAll('|', '/')} |`), '',
    '<details><summary>Câu trả lời đầy đủ</summary>', '',
    ...r.turns.map((t, i) => `**${i + 1}. ${t.q}**\n\n\`\`\`\n${t.reply}\n\`\`\`\n`), '</details>', ''])].join('\n');
await writeFile(output.replace(/\.json$/, '.md'), md, 'utf8');
console.log(JSON.stringify(summary));
