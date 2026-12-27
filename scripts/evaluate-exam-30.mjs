import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const testsetPath = process.argv[5] || 'data/exam-30-v1.json';
const testset = JSON.parse(await readFile(testsetPath, 'utf8'));
const endpoint = process.argv[2] || 'http://localhost:3102/api/chat';
const output = process.argv[3] || 'reports/exam-30-v1-results.json';
const repeat = Math.min(3, Math.max(1, Number(process.argv[4] || 1)));
const caseFilter = process.argv[6] || 'all';
const cases = caseFilter === 'all' ? testset.cases : testset.cases.filter((item) => item.level === caseFilter);
const codeRevision = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
const allRuns = [];
const delayMs = Math.max(0, Number(process.env.CHAT_TEST_DELAY_MS || 0));

async function ask(item, index, run, history, recentProducts) {
  const start = performance.now();
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.${run + 1}.${Math.floor(index / 250) + 1}.${index % 250 + 1}` },
      body: JSON.stringify({ message: item.question, history: history.slice(-8), context: {
        currentPath: '/dien-thoai', region: 'MIEN_NAM', city: 'Hồ Chí Minh',
        ...(recentProducts.length ? { recentProducts: recentProducts.slice(0, 10) } : {}),
      } }), signal: AbortSignal.timeout(60000),
    });
    const body = await response.json();
    const reply = String(body.reply || body.error || '');
    const must = item.must.map((value) => ({ value, found: reply.toLocaleLowerCase('vi-VN').includes(value.toLocaleLowerCase('vi-VN')) }));
    const forbidden = item.mustNot.map((value) => ({ value, found: reply.toLocaleLowerCase('vi-VN').includes(value.toLocaleLowerCase('vi-VN')) }));
    const intentMatch = body.intent === item.intent;
    const requiredMatch = must.every((part) => part.found);
    const forbiddenMatch = forbidden.every((part) => !part.found);
    const displayedPrices = Array.from(reply.matchAll(/(?:từ|giá:)\s*(\d{1,3}(?:[.,]\d{3})+)\s*[₫đ]/gi), (match) => Number(match[1].replace(/[.,]/g, '')));
    const priceMatch = !item.maxDisplayedPrice || (displayedPrices.length > 0 && displayedPrices.every((price) => price <= item.maxDisplayedPrice));
    const score = response.status !== 200 || !reply ? 0 : intentMatch && requiredMatch && forbiddenMatch && priceMatch ? 2 : requiredMatch && forbiddenMatch && priceMatch ? 1 : 0;
    return { id: item.id, level: item.level, question: item.question, sourceIds: item.sourceIds,
      expectedIntent: item.intent, intent: body.intent || null, intentMatch, requiredMatch, forbiddenMatch,
      must, forbidden, displayedPrices, priceMatch, score, httpStatus: response.status, elapsedMs: Math.round(performance.now() - start),
      metrics: body.metrics || null, ai: body.ai || null, experiment: body.experiment || null, references: body.references || [], reply };
  } catch (error) {
    return { id: item.id, level: item.level, question: item.question, sourceIds: item.sourceIds,
      expectedIntent: item.intent, httpStatus: null, score: 0, elapsedMs: Math.round(performance.now() - start),
      error: error instanceof Error ? error.message : String(error) };
  }
}

for (let run = 0; run < repeat; run++) {
  const results = [];
  let history = [];
  let recentProducts = [];
  for (const [index, item] of cases.entries()) {
    if ((run > 0 || index > 0) && delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
    if (item.level !== 'hard-context') { history = []; recentProducts = []; }
    const result = await ask(item, index, run, history, recentProducts);
    results.push(result);
    if (item.level === 'hard-context') {
      history.push({ role: 'user', content: item.question.slice(0, 500) });
      history.push({ role: 'model', content: (result.reply || 'Không có câu trả lời.').slice(0, 500) });
      history = history.slice(-8);
      if (result.references?.length) recentProducts = result.references.filter((ref) => ref.name && ref.slug && ref.category).slice(0, 10);
    }
    process.stdout.write(`${run + 1}/${repeat} ${item.id} ${result.httpStatus || 'ERR'} score=${result.score} ${result.intent || '-'} ${result.elapsedMs}ms\n`);
  }
  allRuns.push(results);
}

const primary = allRuns[0];
const percentile = (numbers, fraction) => numbers.length ? numbers.slice().sort((a, b) => a - b)[Math.ceil(numbers.length * fraction) - 1] : null;
const validTimes = allRuns.flat().filter((row) => row.httpStatus === 200).map((row) => row.elapsedMs);
const summary = {
  total: primary.length, http200: primary.filter((row) => row.httpStatus === 200).length,
  intentMatches: primary.filter((row) => row.intentMatch).length,
  automaticScore: primary.reduce((sum, row) => sum + row.score, 0), maximumScore: primary.length * 2,
  byLevel: ['easy', 'medium', 'hard-context'].map((level) => {
    const rows = primary.filter((row) => row.level === level);
    return { level, count: rows.length, score: rows.reduce((sum, row) => sum + row.score, 0), maximum: rows.length * 2 };
  }),
  medianElapsedMs: percentile(validTimes, 0.5), p95ElapsedMs: percentile(validTimes, 0.95),
  reportedInputTokens: primary.reduce((sum, row) => sum + (row.metrics?.gemini?.inputTokens || 0), 0),
  reportedOutputTokens: primary.reduce((sum, row) => sum + (row.metrics?.gemini?.outputTokens || 0), 0),
  withServerMetrics: primary.filter((row) => row.metrics).length,
};
const document = { testset: testset.version, testsetPath, caseFilter, frozenAt: testset.frozenAt, rubricRevision: testset.rubricRevision || null, testedAt: new Date().toISOString(),
  endpoint, codeRevision, repeat, scoring: 'Tự động: 2 = đúng intent + đủ chuỗi bắt buộc + không có chuỗi cấm + giá hiển thị trong giới hạn nếu có; 1 = đủ điều kiện nội dung, sai intent; 0 = lỗi hoặc sai điều kiện. Chưa thay thế chấm tay độc lập.',
  summary, runs: allRuns };
await mkdir('reports', { recursive: true });
await writeFile(output, JSON.stringify(document, null, 2), 'utf8');
const markdown = `# Kết quả 30 câu Đồ án 1\n\n- Bộ câu hỏi: ${testset.version}, đóng băng ${testset.frozenAt}.\n- Chạy lúc: ${document.testedAt}. Mã: ${codeRevision}. Endpoint: ${endpoint}.\n- Tự động: **${summary.automaticScore}/${summary.maximumScore} điểm**, intent đúng ${summary.intentMatches}/${summary.total}, HTTP 200 ${summary.http200}/${summary.total}.\n- Thời gian phản hồi: trung vị ${summary.medianElapsedMs} ms, p95 ${summary.p95ElapsedMs} ms trên ${repeat} lần chạy.\n- Token Gemini được API báo: đầu vào ${summary.reportedInputTokens}, đầu ra ${summary.reportedOutputTokens}; ${summary.withServerMetrics}/${summary.total} lượt có số đo từ máy chủ. Các nhánh trả sớm chưa có số đo server.\n- Cách chấm: ${document.scoring}\n\n| Mức độ | Điểm tự động |\n|---|---:|\n${summary.byLevel.map((row) => `| ${row.level} | ${row.score}/${row.maximum} |`).join('\n')}\n\n## Câu chưa đạt 2 điểm\n\n| ID | Ý định đúng/đo được | Điểm | Thiếu hoặc sai |\n|---|---|---:|---|\n${primary.filter((row) => row.score < 2).map((row) => `| ${row.id} | ${row.expectedIntent}/${row.intent || '-'} | ${row.score} | ${[...(row.must || []).filter((part) => !part.found).map((part) => `thiếu ${part.value}`), ...(row.forbidden || []).filter((part) => part.found).map((part) => `có ${part.value}`), row.error || ''].filter(Boolean).join('; ').replaceAll('|', '/') || 'sai intent'} |`).join('\n')}\n`;
await writeFile(output.replace(/\.json$/, '.md'), `${markdown.trimEnd()}\n`, 'utf8');
process.stdout.write(JSON.stringify({ output, summary }) + '\n');
