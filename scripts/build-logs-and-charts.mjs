/**
 * Aggregate all 5 final ablation JSONs (v0..v4, 3 runs each) into:
 *  - reports/log.csv (450 rows, sanitized, no secrets)
 *  - reports/exam-final-ablation-summary.json
 *  - reports/exam-30-review-2-graders.csv (fresh v0 run 1; human columns left EMPTY)
 *  - reports/charts/01..06-*.png (4 comparison charts + 2 mandatory Pearson r scatter plots)
 *
 * Uses headless Microsoft Edge (or Chrome) to render clean SVG/HTML charts to PNG.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const VARIANTS = [
  { id: 'v0-baseline', short: 'v0', label: 'v0 (Mốc)', note: 'topK=15, cand=12, hist=6, Gemini bật' },
  { id: 'v1-topk10', short: 'v1', label: 'v1 (topK=10)', note: 'Chỉ đổi topK 15→10' },
  { id: 'v2-candidates8', short: 'v2', label: 'v2 (cand=8)', note: 'Chỉ đổi ứng viên Gemini 12→8' },
  { id: 'v3-history4', short: 'v3', label: 'v3 (hist=4)', note: 'Chỉ đổi lịch sử Gemini 6→4' },
  { id: 'v4-no-gemini', short: 'v4', label: 'v4 (Tắt AI)', note: 'Chỉ tắt Gemini (rule-based)' },
];

// Official Gemini API Paid Tier pricing checked 2026-12-25 (gemini-3.5-flash-lite):
// Input: $0.30 / 1M tokens; Output (incl. thinking): $2.50 / 1M tokens.
const PRICE_INPUT_PER_M = 0.30;
const PRICE_OUTPUT_PER_M = 2.50;
const PRICE_CHECKED_AT = '2026-12-25';

const BROWSER = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].find((p) => existsSync(p));
if (!BROWSER) throw new Error('Neither Microsoft Edge nor Google Chrome found for chart rendering.');

const csvEscape = (v) => {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
const xmlEscape = (v) => String(v ?? '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const mean = (arr) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
const median = (arr) => {
  if (!arr.length) return 0;
  const s = arr.slice().sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};
const percentile = (arr, f) => {
  if (!arr.length) return 0;
  const s = arr.slice().sort((a, b) => a - b);
  return s[Math.max(0, Math.min(s.length - 1, Math.ceil(s.length * f) - 1))];
};

function pearsonAndOls(points) {
  const n = points.length;
  if (n < 2) return { r: null, slope: 0, intercept: 0, varianceZero: true };
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0, dx2 = 0, dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const slope = dx2 > 0 ? num / dx2 : 0;
  const intercept = my - slope * mx;
  if (dx2 === 0 || dy2 === 0) return { r: null, slope, intercept, varianceZero: true };
  return { r: num / Math.sqrt(dx2 * dy2), slope, intercept, varianceZero: false };
}

function classifyErrorCause(row) {
  if (row.score === 2) return 'none';
  if (/chưa truy cập được danh mục Supabase|đang gặp lỗi kết nối dữ liệu/.test(row.reply || '')) return 'infra_supabase_fallback';
  if (row.level === 'hard-context' && !row.requiredMatch) return 'lost_context';
  if (!row.intentMatch) return 'model_or_intent_misunderstood';
  if (!row.priceMatch || !row.forbiddenMatch) return 'retrieval_wrong';
  return 'missing_data_or_rule';
}

const testset = JSON.parse(await readFile('data/exam-30-v3.json', 'utf8'));
const logRows = [];
const variantStats = [];
const allScatterPoints = [];
let v0PrimaryRows = null;

for (const v of VARIANTS) {
  const doc = JSON.parse(await readFile(`reports/exam-30-final-${v.id}.json`, 'utf8'));
  const runs = doc.runs || [];
  if (v.id === 'v0-baseline') v0PrimaryRows = runs[0] || [];

  const runTotals = [];
  const perQuestionScores = new Map();
  let totalFallback = 0;

  runs.forEach((runRows, runIdx) => {
    let inTok = 0, outTok = 0, calls = 0, scoreSum = 0, ctxSum = 0, intentOk = 0, httpOk = 0, fb = 0;
    for (const r of runRows) {
      const iTok = r.metrics?.gemini?.inputTokens || 0;
      const oTok = r.metrics?.gemini?.outputTokens || 0;
      const tTok = r.metrics?.gemini?.totalTokens || (iTok + oTok);
      const gCalls = r.metrics?.gemini?.calls || 0;
      const aiUsed = Boolean(r.ai?.used || gCalls > 0);
      const retMs = r.metrics?.retrievalMs ?? '';
      const srvTotalMs = r.metrics?.totalMs ?? '';
      const nonRetMs = (typeof srvTotalMs === 'number' && typeof retMs === 'number') ? Math.max(0, srvTotalMs - retMs) : '';
      const isFb = /chưa truy cập được danh mục Supabase|đang gặp lỗi kết nối dữ liệu/.test(r.reply || '');
      if (isFb) fb++;
      inTok += iTok;
      outTok += oTok;
      calls += gCalls;
      scoreSum += r.score ?? 0;
      if (r.level === 'hard-context') ctxSum += r.score ?? 0;
      if (r.intentMatch) intentOk++;
      if (r.httpStatus === 200) httpOk++;

      if (!perQuestionScores.has(r.id)) perQuestionScores.set(r.id, []);
      perQuestionScores.get(r.id).push(r.score ?? 0);

      const errorCause = classifyErrorCause(r);
      logRows.push({
        version: v.short,
        variant_id: v.id,
        run: runIdx + 1,
        question_id: r.id,
        level: r.level,
        intent_expected: r.expectedIntent,
        intent_actual: r.intent || '',
        ai_used: aiUsed ? 'true' : 'false',
        ai_model: r.ai?.model || '',
        gemini_calls: gCalls,
        input_tokens: iTok,
        output_tokens: oTok,
        total_tokens: tTok,
        t_retrieval_ms: retMs,
        t_non_retrieval_ms: nonRetMs,
        t_server_total_ms: srvTotalMs,
        t_client_total_ms: r.elapsedMs ?? '',
        http_status: r.httpStatus ?? '',
        auto_score: r.score ?? 0,
        context_score: r.level === 'hard-context' ? (r.score ?? 0) : '',
        error_cause: errorCause,
        human_score_1: '',
        human_score_2: '',
        retrieved_ids: (r.references || []).map((x) => x.slug || x.name).join('; '),
        source_ids: (r.sourceIds || []).join('; '),
        reply_preview: String(r.reply || '').replace(/\s+/g, ' ').slice(0, 180),
      });

      if (r.httpStatus === 200) {
        allScatterPoints.push({
          version: v.short,
          run: runIdx + 1,
          questionId: r.id,
          aiUsed,
          x: iTok,
          y: (r.elapsedMs ?? 0) / 1000,
        });
      }
    }
    totalFallback += fb;
    runTotals.push({
      run: runIdx + 1, inTok, outTok, totalTok: inTok + outTok, calls,
      scoreSum, accuracyPct: (scoreSum / 60) * 100,
      ctxSum, contextPct: (ctxSum / 20) * 100,
      intentOk, httpOk, fallbackCount: fb,
    });
  });

  const allElapsedMs = runs.flat().filter((r) => r.httpStatus === 200).map((r) => r.elapsedMs);
  const allRetrievalMs = runs.flat().map((r) => r.metrics?.retrievalMs).filter((x) => typeof x === 'number');
  const avgInTok30 = mean(runTotals.map((t) => t.inTok));
  const avgOutTok30 = mean(runTotals.map((t) => t.outTok));
  const avgTokPerQ = (avgInTok30 + avgOutTok30) / 30;
  const avgScore = mean(runTotals.map((t) => t.scoreSum));
  const avgAccPct = mean(runTotals.map((t) => t.accuracyPct));
  const avgCtxPct = mean(runTotals.map((t) => t.contextPct));
  const cost30Usd = (avgInTok30 / 1e6) * PRICE_INPUT_PER_M + (avgOutTok30 / 1e6) * PRICE_OUTPUT_PER_M;
  const cost1kUsd = (cost30Usd / 30) * 1000;

  variantStats.push({
    id: v.id,
    short: v.short,
    label: v.label,
    note: v.note,
    codeRevision: doc.codeRevision,
    testedAt: doc.testedAt,
    runsCount: runs.length,
    runs: runTotals,
    totalFallback,
    avgInputTokensPer30: Number(avgInTok30.toFixed(1)),
    avgOutputTokensPer30: Number(avgOutTok30.toFixed(1)),
    avgTotalTokensPer30: Number((avgInTok30 + avgOutTok30).toFixed(1)),
    avgTokensPerQuestion: Number(avgTokPerQ.toFixed(2)),
    avgGeminiCallsPer30: Number(mean(runTotals.map((t) => t.calls)).toFixed(2)),
    avgLatencyMs: Number(mean(allElapsedMs).toFixed(1)),
    medianLatencyMs: Number(median(allElapsedMs).toFixed(1)),
    p95LatencyMs: Number(percentile(allElapsedMs, 0.95).toFixed(1)),
    avgRetrievalMs: Number(mean(allRetrievalMs).toFixed(1)),
    avgScore: Number(avgScore.toFixed(2)),
    accuracyPct: Number(avgAccPct.toFixed(2)),
    contextPct: Number(avgCtxPct.toFixed(2)),
    estimatedCostPer30Usd: Number(cost30Usd.toFixed(6)),
    estimatedCostPer1kUsd: Number(cost1kUsd.toFixed(4)),
    perQuestionAvgScore: Object.fromEntries(
      testset.cases.map((c) => [c.id, Number(mean(perQuestionScores.get(c.id) || []).toFixed(2))]),
    ),
  });
}

// Write unified reports/log.csv
const logHeaders = Object.keys(logRows[0]);
const logCsv = [
  logHeaders.join(','),
  ...logRows.map((r) => logHeaders.map((h) => csvEscape(r[h])).join(',')),
].join('\n') + '\n';
await writeFile('reports/log.csv', '\uFEFF' + logCsv, 'utf8');

// Refresh reports/exam-30-review-2-graders.csv from latest v0 run 1 (EMPTY human columns!)
if (v0PrimaryRows) {
  const rowMap = new Map(v0PrimaryRows.map((r) => [r.id, r]));
  const reviewHeader = [
    'id', 'mức độ', 'câu hỏi', 'ID nguồn', 'ý định chuẩn', 'câu trả lời bot',
    'điểm tự động 0-2', 'người chấm 1 (0-2)', 'người chấm 2 (0-2)', 'ghi chú đối chiếu nguồn',
  ];
  const reviewLines = [
    reviewHeader,
    ...testset.cases.map((item) => {
      const f = rowMap.get(item.id);
      return [item.id, item.level, item.question, item.sourceIds.join('; '), item.intent,
        f?.reply || '', f?.score ?? '', '', '', ''];
    }),
  ].map((line) => line.map(csvEscape).join(','));
  await writeFile('reports/exam-30-review-2-graders.csv', '\uFEFF' + reviewLines.join('\r\n') + '\r\n', 'utf8');
}

// Correlations
const corrTokAcc = pearsonAndOls(variantStats.map((s) => ({ x: s.avgTokensPerQuestion, y: s.accuracyPct })));
const corrInLatAll = pearsonAndOls(allScatterPoints);
const aiPoints = allScatterPoints.filter((p) => p.aiUsed);
const corrInLatAi = pearsonAndOls(aiPoints);

const bestAcc = Math.max(...variantStats.map((s) => s.accuracyPct));
const summaryDoc = {
  generatedAt: new Date().toISOString(),
  testset: testset.version,
  frozenAt: testset.frozenAt,
  pricingRef: {
    model: 'gemini-3.5-flash-lite',
    tier: 'Standard Paid Tier (Free Tier also available with rate limits)',
    inputUsdPer1M: PRICE_INPUT_PER_M,
    outputUsdPer1M: PRICE_OUTPUT_PER_M,
    checkedAt: PRICE_CHECKED_AT,
    sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
  },
  bestAccuracyPct: bestAcc,
  thresholdMinus5Pct: bestAcc - 5,
  variants: variantStats,
  correlations: {
    tokensPerQuestionVsAccuracy: { n: variantStats.length, ...corrTokAcc },
    inputTokensVsLatencyAll: { n: allScatterPoints.length, ...corrInLatAll },
    inputTokensVsLatencyAiOnly: { n: aiPoints.length, ...corrInLatAi },
  },
  totalLogRows: logRows.length,
};
await writeFile('reports/exam-final-ablation-summary.json', JSON.stringify(summaryDoc, null, 2), 'utf8');

// Helper: render HTML SVG chart -> PNG via headless Edge/Chrome
await mkdir('reports/charts', { recursive: true });
const tmpDir = path.resolve('tmp/chart-html');
await mkdir(tmpDir, { recursive: true });

async function renderChart(name, width, height, svgBody) {
  const html = `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: ${width}px; height: ${height}px; background: #ffffff;
    font-family: "Segoe UI", Arial, sans-serif; overflow: hidden; }
  svg { display: block; width: ${width}px; height: ${height}px; }
</style></head><body>${svgBody}</body></html>`;
  const htmlPath = path.join(tmpDir, `${name}.html`);
  const pngPath = path.resolve('reports/charts', `${name}.png`);
  await writeFile(htmlPath, html, 'utf8');
  execFileSync(BROWSER, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars',
    `--window-size=${width},${height}`,
    `--screenshot=${pngPath}`,
    `file:///${htmlPath.replaceAll('\\', '/')}`,
  ], { stdio: 'ignore' });
  console.log(`Rendered ${pngPath}`);
}

const fmtNum = (n, d = 0) => Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtR = (c) => c.r === null ? 'không xác định (phương sai = 0)' : `r = ${c.r.toFixed(3)}`;

// CHART 1: Stacked Bar — Avg Input & Output Tokens per 30-Q run
{
  const W = 1200, H = 680, pl = 100, pr = 60, pt = 110, pb = 110;
  const cw = W - pl - pr, ch = H - pt - pb;
  const maxVal = Math.max(1000, ...variantStats.map((s) => s.avgTotalTokensPer30)) * 1.18;
  const barW = Math.min(110, cw / variantStats.length * 0.56);
  const step = cw / variantStats.length;
  let bars = '';
  let ticks = '';
  for (let i = 0; i <= 5; i++) {
    const val = (maxVal / 5) * i;
    const y = pt + ch - (val / maxVal) * ch;
    ticks += `<line x1="${pl}" y1="${y}" x2="${W - pr}" y2="${y}" stroke="#e2e8f0" stroke-width="1"/>
      <text x="${pl - 12}" y="${y + 5}" text-anchor="end" font-size="13" fill="#475569">${fmtNum(val)}</text>`;
  }
  variantStats.forEach((s, i) => {
    const cx = pl + step * i + step / 2;
    const x = cx - barW / 2;
    const hIn = (s.avgInputTokensPer30 / maxVal) * ch;
    const hOut = (s.avgOutputTokensPer30 / maxVal) * ch;
    const yIn = pt + ch - hIn;
    const yOut = yIn - hOut;
    bars += `<rect x="${x}" y="${yIn}" width="${barW}" height="${hIn}" fill="#2563eb" rx="2"/>`;
    if (hOut > 0.5) bars += `<rect x="${x}" y="${yOut}" width="${barW}" height="${hOut}" fill="#f59e0b" rx="2"/>`;
    bars += `<text x="${cx}" y="${yOut - 10}" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">${fmtNum(s.avgTotalTokensPer30)}</text>`;
    if (hIn > 22) bars += `<text x="${cx}" y="${yIn + hIn / 2 + 5}" text-anchor="middle" font-size="12" fill="#fff">${fmtNum(s.avgInputTokensPer30)}</text>`;
    bars += `<text x="${cx}" y="${pt + ch + 26}" text-anchor="middle" font-size="14" font-weight="700" fill="#0f172a">${xmlEscape(s.label)}</text>`;
    bars += `<text x="${cx}" y="${pt + ch + 46}" text-anchor="middle" font-size="11.5" fill="#64748b">out: ${fmtNum(s.avgOutputTokensPer30)} tok</text>`;
  });
  await renderChart('01-token-stacked', W, H, `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#ffffff"/>
    <text x="${W / 2}" y="42" text-anchor="middle" font-size="22" font-weight="700" fill="#0f172a">Hình C.1 — Token trung bình đầu vào &amp; đầu ra mỗi lượt 30 câu</text>
    <text x="${W / 2}" y="68" text-anchor="middle" font-size="13.5" fill="#64748b">Trung bình 3 lần chạy/phiên bản trên bộ câu hỏi đóng băng exam-30-v3 (Gemini usageMetadata)</text>
    <rect x="${W - 350}" y="82" width="16" height="12" fill="#2563eb" rx="2"/><text x="${W - 328}" y="93" font-size="13" fill="#334155">Token đầu vào (input)</text>
    <rect x="${W - 180}" y="82" width="16" height="12" fill="#f59e0b" rx="2"/><text x="${W - 158}" y="93" font-size="13" fill="#334155">Token đầu ra (output)</text>
    ${ticks}
    <line x1="${pl}" y1="${pt + ch}" x2="${W - pr}" y2="${pt + ch}" stroke="#334155" stroke-width="1.5"/>
    <line x1="${pl}" y1="${pt}" x2="${pl}" y2="${pt + ch}" stroke="#334155" stroke-width="1.5"/>
    ${bars}
    <text x="26" y="${pt + ch / 2}" transform="rotate(-90 26 ${pt + ch / 2})" text-anchor="middle" font-size="14" font-weight="600" fill="#334155">Số token / 30 câu</text>
  </svg>`);
}

// CHART 2: Bar — Mean & Median Latency (s) across 3 runs
{
  const W = 1200, H = 680, pl = 100, pr = 60, pt = 110, pb = 110;
  const cw = W - pl - pr, ch = H - pt - pb;
  const maxVal = Math.max(1, ...variantStats.map((s) => Math.max(s.avgLatencyMs, s.medianLatencyMs) / 1000)) * 1.25;
  const step = cw / variantStats.length;
  const bw = Math.min(54, step * 0.30);
  let ticks = '', bars = '';
  for (let i = 0; i <= 5; i++) {
    const val = (maxVal / 5) * i;
    const y = pt + ch - (val / maxVal) * ch;
    ticks += `<line x1="${pl}" y1="${y}" x2="${W - pr}" y2="${y}" stroke="#e2e8f0"/>
      <text x="${pl - 12}" y="${y + 5}" text-anchor="end" font-size="13" fill="#475569">${val.toFixed(2)}s</text>`;
  }
  variantStats.forEach((s, i) => {
    const cx = pl + step * i + step / 2;
    const avgS = s.avgLatencyMs / 1000;
    const medS = s.medianLatencyMs / 1000;
    const hAvg = (avgS / maxVal) * ch;
    const hMed = (medS / maxVal) * ch;
    bars += `<rect x="${cx - bw - 4}" y="${pt + ch - hAvg}" width="${bw}" height="${hAvg}" fill="#0d9488" rx="3"/>
      <text x="${cx - bw / 2 - 4}" y="${pt + ch - hAvg - 8}" text-anchor="middle" font-size="12.5" font-weight="700" fill="#0f766e">${avgS.toFixed(2)}s</text>
      <rect x="${cx + 4}" y="${pt + ch - hMed}" width="${bw}" height="${hMed}" fill="#6366f1" rx="3"/>
      <text x="${cx + bw / 2 + 4}" y="${pt + ch - hMed - 8}" text-anchor="middle" font-size="12.5" font-weight="700" fill="#4338ca">${medS.toFixed(2)}s</text>
      <text x="${cx}" y="${pt + ch + 26}" text-anchor="middle" font-size="14" font-weight="700" fill="#0f172a">${xmlEscape(s.label)}</text>
      <text x="${cx}" y="${pt + ch + 46}" text-anchor="middle" font-size="11.5" fill="#64748b">p95: ${(s.p95LatencyMs / 1000).toFixed(2)}s</text>`;
  });
  await renderChart('02-latency-avg', W, H, `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#ffffff"/>
    <text x="${W / 2}" y="42" text-anchor="middle" font-size="22" font-weight="700" fill="#0f172a">Hình C.2 — Thời gian phản hồi trung bình &amp; trung vị mỗi câu</text>
    <text x="${W / 2}" y="68" text-anchor="middle" font-size="13.5" fill="#64748b">Tính trên tất cả 90 lượt HTTP 200 (3 lần chạy × 30 câu) của từng phiên bản</text>
    <rect x="${W - 390}" y="82" width="16" height="12" fill="#0d9488" rx="2"/><text x="${W - 368}" y="93" font-size="13" fill="#334155">Trung bình (mean)</text>
    <rect x="${W - 210}" y="82" width="16" height="12" fill="#6366f1" rx="2"/><text x="${W - 188}" y="93" font-size="13" fill="#334155">Trung vị (median)</text>
    ${ticks}
    <line x1="${pl}" y1="${pt + ch}" x2="${W - pr}" y2="${pt + ch}" stroke="#334155" stroke-width="1.5"/>
    <line x1="${pl}" y1="${pt}" x2="${pl}" y2="${pt + ch}" stroke="#334155" stroke-width="1.5"/>
    ${bars}
    <text x="26" y="${pt + ch / 2}" transform="rotate(-90 26 ${pt + ch / 2})" text-anchor="middle" font-size="14" font-weight="600" fill="#334155">Thời gian phản hồi (giây)</text>
  </svg>`);
}

// CHART 3: Line — Accuracy % & Context Score % with threshold (best - 5%)
{
  const W = 1200, H = 680, pl = 100, pr = 80, pt = 110, pb = 110;
  const cw = W - pl - pr, ch = H - pt - pb;
  const minY = Math.max(0, Math.min(...variantStats.map((s) => Math.min(s.accuracyPct, s.contextPct))) - 15);
  const yFloor = Math.min(80, Math.floor(minY / 5) * 5);
  const yCeil = 105;
  const yOf = (val) => pt + ch - ((val - yFloor) / (yCeil - yFloor)) * ch;
  const xOf = (i) => pl + (cw / variantStats.length) * i + cw / variantStats.length / 2;
  let ticks = '';
  for (let v = yFloor; v <= 100; v += 5) {
    const y = yOf(v);
    ticks += `<line x1="${pl}" y1="${y}" x2="${W - pr}" y2="${y}" stroke="#e2e8f0"/>
      <text x="${pl - 12}" y="${y + 5}" text-anchor="end" font-size="13" fill="#475569">${v}%</text>`;
  }
  const thresh = bestAcc - 5;
  const yThresh = yOf(thresh);
  const accPts = variantStats.map((s, i) => `${xOf(i)},${yOf(s.accuracyPct)}`).join(' ');
  const ctxPts = variantStats.map((s, i) => `${xOf(i)},${yOf(s.contextPct)}`).join(' ');
  let marks = '';
  variantStats.forEach((s, i) => {
    const x = xOf(i);
    marks += `<circle cx="${x}" cy="${yOf(s.accuracyPct)}" r="6.5" fill="#2563eb" stroke="#fff" stroke-width="2"/>
      <text x="${x}" y="${yOf(s.accuracyPct) - 14}" text-anchor="middle" font-size="12.5" font-weight="700" fill="#1d4ed8">${s.accuracyPct.toFixed(1)}%</text>
      <circle cx="${x}" cy="${yOf(s.contextPct)}" r="5.5" fill="#16a34a" stroke="#fff" stroke-width="2"/>
      <text x="${x}" y="${yOf(s.contextPct) + 20}" text-anchor="middle" font-size="12" fill="#15803d">${s.contextPct.toFixed(1)}%</text>
      <text x="${x}" y="${pt + ch + 28}" text-anchor="middle" font-size="14" font-weight="700" fill="#0f172a">${xmlEscape(s.label)}</text>`;
  });
  await renderChart('03-accuracy-context', W, H, `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#ffffff"/>
    <text x="${W / 2}" y="42" text-anchor="middle" font-size="22" font-weight="700" fill="#0f172a">Hình C.3 — Độ chính xác tự động (30 câu) &amp; Ngữ cảnh (Q21–30)</text>
    <text x="${W / 2}" y="68" text-anchor="middle" font-size="13.5" fill="#64748b">Đường đứt nét biểu thị ngưỡng chấp nhận (tốt nhất − 5% = ${thresh.toFixed(1)}%); điểm tự động chưa thay thế 2 người chấm tay</text>
    <line x1="${W - 490}" y1="88" x2="${W - 462}" y2="88" stroke="#2563eb" stroke-width="3"/><text x="${W - 455}" y="93" font-size="12.5" fill="#334155">Độ chính xác (/60)</text>
    <line x1="${W - 325}" y1="88" x2="${W - 297}" y2="88" stroke="#16a34a" stroke-width="3"/><text x="${W - 290}" y="93" font-size="12.5" fill="#334155">Ngữ cảnh Q21–30 (/20)</text>
    <line x1="${W - 140}" y1="88" x2="${W - 112}" y2="88" stroke="#dc2626" stroke-width="2" stroke-dasharray="6,4"/><text x="${W - 105}" y="93" font-size="12.5" fill="#b91c1c">Tốt nhất −5%</text>
    ${ticks}
    <line x1="${pl}" y1="${yThresh}" x2="${W - pr}" y2="${yThresh}" stroke="#dc2626" stroke-width="2" stroke-dasharray="8,5"/>
    <polyline points="${accPts}" fill="none" stroke="#2563eb" stroke-width="3"/>
    <polyline points="${ctxPts}" fill="none" stroke="#16a34a" stroke-width="2.5" stroke-dasharray="4,3"/>
    <line x1="${pl}" y1="${pt + ch}" x2="${W - pr}" y2="${pt + ch}" stroke="#334155" stroke-width="1.5"/>
    <line x1="${pl}" y1="${pt}" x2="${pl}" y2="${pt + ch}" stroke="#334155" stroke-width="1.5"/>
    ${marks}
    <text x="26" y="${pt + ch / 2}" transform="rotate(-90 26 ${pt + ch / 2})" text-anchor="middle" font-size="14" font-weight="600" fill="#334155">Tỷ lệ đạt (%)</text>
  </svg>`);
}

// CHART 4: Heatmap 30 questions x 5 versions (avg auto-score 0..2 across 3 runs)
{
  const W = 1260, H = 980, pl = 300, pr = 50, pt = 115, pb = 75;
  const cw = W - pl - pr, ch = H - pt - pb;
  const rows = testset.cases;
  const cellW = cw / variantStats.length;
  const cellH = ch / rows.length;
  const colorFor = (score) => {
    if (score >= 1.99) return { bg: '#16a34a', fg: '#ffffff' };
    if (score >= 1.5) return { bg: '#84cc16', fg: '#0f172a' };
    if (score >= 1.0) return { bg: '#facc15', fg: '#0f172a' };
    if (score > 0) return { bg: '#fb923c', fg: '#0f172a' };
    return { bg: '#dc2626', fg: '#ffffff' };
  };
  let cells = '';
  variantStats.forEach((s, ci) => {
    cells += `<text x="${pl + ci * cellW + cellW / 2}" y="${pt - 14}" text-anchor="middle" font-size="14" font-weight="700" fill="#0f172a">${xmlEscape(s.label)}</text>`;
  });
  rows.forEach((c, ri) => {
    const y = pt + ri * cellH;
    const tag = c.level === 'easy' ? 'Dễ' : c.level === 'medium' ? 'TB' : 'NC';
    const shortQ = c.question.length > 26 ? c.question.slice(0, 26) + '…' : c.question;
    cells += `<text x="${pl - 12}" y="${y + cellH / 2 + 4}" text-anchor="end" font-size="11.5" fill="#1e293b"><tspan font-weight="700">${c.id}</tspan> [${tag}] ${xmlEscape(shortQ)}</text>`;
    variantStats.forEach((s, ci) => {
      const sc = s.perQuestionAvgScore[c.id] ?? 0;
      const col = colorFor(sc);
      const x = pl + ci * cellW;
      cells += `<rect x="${x + 2}" y="${y + 1.5}" width="${cellW - 4}" height="${cellH - 3}" fill="${col.bg}" rx="3"/>
        <text x="${x + cellW / 2}" y="${y + cellH / 2 + 4}" text-anchor="middle" font-size="12" font-weight="700" fill="${col.fg}">${sc.toFixed(sc % 1 === 0 ? 0 : 2)}</text>`;
    });
  });
  await renderChart('04-heatmap-30q', W, H, `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#ffffff"/>
    <text x="${W / 2}" y="42" text-anchor="middle" font-size="22" font-weight="700" fill="#0f172a">Hình C.4 — Bản đồ nhiệt điểm tự động (30 câu × 5 phiên bản)</text>
    <text x="${W / 2}" y="68" text-anchor="middle" font-size="13.5" fill="#64748b">Điểm trung bình 3 lần chạy theo thang 0–2 trên exam-30-v3 (chưa thay thế 2 người chấm độc lập)</text>
    ${cells}
    <g transform="translate(${pl}, ${H - 42})">
      <rect x="0" y="0" width="22" height="14" fill="#16a34a" rx="2"/><text x="28" y="12" font-size="12" fill="#334155">2.0 (Đạt chuẩn)</text>
      <rect x="145" y="0" width="22" height="14" fill="#84cc16" rx="2"/><text x="173" y="12" font-size="12" fill="#334155">1.5–1.99</text>
      <rect x="260" y="0" width="22" height="14" fill="#facc15" rx="2"/><text x="288" y="12" font-size="12" fill="#334155">1.0–1.49</text>
      <rect x="375" y="0" width="22" height="14" fill="#fb923c" rx="2"/><text x="403" y="12" font-size="12" fill="#334155">0.01–0.99</text>
      <rect x="495" y="0" width="22" height="14" fill="#dc2626" rx="2"/><text x="523" y="12" font-size="12" fill="#334155">0 (Lỗi/fallback)</text>
    </g>
  </svg>`);
}

// CHART 5 (MANDATORY SCATTER #1): Avg tokens/question (X) vs Accuracy % (Y)
{
  const W = 1200, H = 680, pl = 100, pr = 70, pt = 115, pb = 105;
  const cw = W - pl - pr, ch = H - pt - pb;
  const maxX = Math.max(50, ...variantStats.map((s) => s.avgTokensPerQuestion)) * 1.18;
  const minY = Math.max(0, Math.min(...variantStats.map((s) => s.accuracyPct)) - 10);
  const yFloor = Math.min(85, Math.floor(minY / 5) * 5);
  const yCeil = 104;
  const xOf = (x) => pl + (x / maxX) * cw;
  const yOf = (y) => pt + ch - ((y - yFloor) / (yCeil - yFloor)) * ch;
  let grid = '';
  for (let i = 0; i <= 5; i++) {
    const xv = (maxX / 5) * i;
    const x = xOf(xv);
    grid += `<line x1="${x}" y1="${pt}" x2="${x}" y2="${pt + ch}" stroke="#e2e8f0"/>
      <text x="${x}" y="${pt + ch + 22}" text-anchor="middle" font-size="12.5" fill="#475569">${fmtNum(xv, 0)}</text>`;
  }
  for (let yv = yFloor; yv <= 100; yv += 5) {
    const y = yOf(yv);
    grid += `<line x1="${pl}" y1="${y}" x2="${W - pr}" y2="${y}" stroke="#e2e8f0"/>
      <text x="${pl - 12}" y="${y + 5}" text-anchor="end" font-size="12.5" fill="#475569">${yv}%</text>`;
  }
  let trend = '';
  if (!corrTokAcc.varianceZero) {
    const y0 = Math.max(yFloor, Math.min(yCeil, corrTokAcc.intercept));
    const y1 = Math.max(yFloor, Math.min(yCeil, corrTokAcc.slope * maxX + corrTokAcc.intercept));
    trend = `<line x1="${xOf(0)}" y1="${yOf(y0)}" x2="${xOf(maxX)}" y2="${yOf(y1)}" stroke="#dc2626" stroke-width="2" stroke-dasharray="8,5"/>`;
  } else {
    const yConst = yOf(variantStats[0].accuracyPct);
    trend = `<line x1="${xOf(0)}" y1="${yConst}" x2="${xOf(maxX)}" y2="${yConst}" stroke="#dc2626" stroke-width="2" stroke-dasharray="8,5"/>`;
  }
  const palette = ['#2563eb', '#0d9488', '#7c3aed', '#f59e0b', '#dc2626'];
  const labelOffsets = {
    v0: { dx: -55, dy: -36, anchor: 'end' },
    v1: { dx: -10, dy: -36, anchor: 'end' },
    v2: { dx: 0, dy: -22, anchor: 'middle' },
    v3: { dx: 8, dy: 38, anchor: 'end' },
    v4: { dx: 12, dy: -24, anchor: 'start' },
  };
  const pts = variantStats.map((s, i) => {
    const x = xOf(s.avgTokensPerQuestion);
    const y = yOf(s.accuracyPct);
    const o = labelOffsets[s.short] || { dx: 0, dy: -22, anchor: 'middle' };
    const lx = x + o.dx;
    const ly = y + o.dy;
    const leader = Math.hypot(o.dx, o.dy) > 30
      ? `<line x1="${x}" y1="${y}" x2="${lx}" y2="${ly + (o.dy < 0 ? 5 : -10)}" stroke="${palette[i]}" stroke-width="1.2" stroke-opacity="0.7"/>`
      : '';
    return `${leader}<circle cx="${x}" cy="${y}" r="8.5" fill="${palette[i]}" stroke="#ffffff" stroke-width="2.5"/>
      <text x="${lx}" y="${ly}" text-anchor="${o.anchor}" font-size="12.5" font-weight="700" fill="#0f172a">${xmlEscape(s.short)} (${fmtNum(s.avgTokensPerQuestion, 1)}; ${s.accuracyPct.toFixed(1)}%)</text>`;
  }).join('');
  await renderChart('05-scatter-tokens-vs-accuracy', W, H, `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#ffffff"/>
    <text x="${W / 2}" y="42" text-anchor="middle" font-size="22" font-weight="700" fill="#0f172a">Hình C.5 — Tương quan Token trung bình/câu vs. Độ chính xác (%)</text>
    <text x="${W / 2}" y="68" text-anchor="middle" font-size="13.5" fill="#64748b">n = ${variantStats.length} phiên bản (v0–v4) | Pearson ${xmlEscape(fmtR(corrTokAcc))} | Đường xu hướng OLS (nét đứt đỏ)</text>
    ${grid}
    ${trend}
    <line x1="${pl}" y1="${pt + ch}" x2="${W - pr}" y2="${pt + ch}" stroke="#334155" stroke-width="1.5"/>
    <line x1="${pl}" y1="${pt}" x2="${pl}" y2="${pt + ch}" stroke="#334155" stroke-width="1.5"/>
    ${pts}
    <text x="${pl + cw / 2}" y="${H - 32}" text-anchor="middle" font-size="14" font-weight="600" fill="#334155">Token trung bình mỗi câu (đầu vào + đầu ra)</text>
    <text x="26" y="${pt + ch / 2}" transform="rotate(-90 26 ${pt + ch / 2})" text-anchor="middle" font-size="14" font-weight="600" fill="#334155">Độ chính xác tự động (%)</text>
  </svg>`);
}

// CHART 6 (MANDATORY SCATTER #2): Input tokens/Q (X) vs Response time seconds (Y)
{
  const W = 1200, H = 680, pl = 100, pr = 70, pt = 115, pb = 105;
  const cw = W - pl - pr, ch = H - pt - pb;
  const maxX = Math.max(100, ...allScatterPoints.map((p) => p.x)) * 1.08;
  const maxY = Math.max(1, ...allScatterPoints.map((p) => p.y)) * 1.08;
  const xOf = (x) => pl + (x / maxX) * cw;
  const yOf = (y) => pt + ch - (y / maxY) * ch;
  let grid = '';
  for (let i = 0; i <= 5; i++) {
    const xv = (maxX / 5) * i;
    const x = xOf(xv);
    grid += `<line x1="${x}" y1="${pt}" x2="${x}" y2="${pt + ch}" stroke="#e2e8f0"/>
      <text x="${x}" y="${pt + ch + 22}" text-anchor="middle" font-size="12.5" fill="#475569">${fmtNum(xv, 0)}</text>`;
    const yv = (maxY / 5) * i;
    const y = yOf(yv);
    grid += `<line x1="${pl}" y1="${y}" x2="${W - pr}" y2="${y}" stroke="#e2e8f0"/>
      <text x="${pl - 12}" y="${y + 5}" text-anchor="end" font-size="12.5" fill="#475569">${yv.toFixed(1)}s</text>`;
  }
  const dots = allScatterPoints.map((p) =>
    `<circle cx="${xOf(p.x)}" cy="${yOf(p.y)}" r="4.5" fill="${p.aiUsed ? '#2563eb' : '#94a3b8'}" fill-opacity="${p.aiUsed ? '0.72' : '0.45'}"/>`,
  ).join('');
  let trendAll = '';
  if (!corrInLatAll.varianceZero) {
    const y0 = Math.max(0, Math.min(maxY, corrInLatAll.intercept));
    const y1 = Math.max(0, Math.min(maxY, corrInLatAll.slope * maxX + corrInLatAll.intercept));
    trendAll = `<line x1="${xOf(0)}" y1="${yOf(y0)}" x2="${xOf(maxX)}" y2="${yOf(y1)}" stroke="#dc2626" stroke-width="2.5" stroke-dasharray="8,5"/>`;
  }
  await renderChart('06-scatter-input-vs-latency', W, H, `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#ffffff"/>
    <text x="${W / 2}" y="42" text-anchor="middle" font-size="22" font-weight="700" fill="#0f172a">Hình C.6 — Tương quan Token đầu vào/câu vs. Thời gian phản hồi (giây)</text>
    <text x="${W / 2}" y="68" text-anchor="middle" font-size="13.5" fill="#64748b">n = ${allScatterPoints.length} lượt (3 lần × 30 câu × 5 bản) | Toàn bộ: ${xmlEscape(fmtR(corrInLatAll))} | Chỉ lượt gọi Gemini (n=${aiPoints.length}): ${xmlEscape(fmtR(corrInLatAi))}</text>
    <circle cx="${W - 420}" cy="92" r="5" fill="#2563eb"/><text x="${W - 410}" y="96" font-size="12.5" fill="#334155">Có gọi Gemini (ai_used=true)</text>
    <circle cx="${W - 220}" cy="92" r="5" fill="#94a3b8"/><text x="${W - 210}" y="96" font-size="12.5" fill="#334155">Không gọi Gemini</text>
    ${grid}
    ${dots}
    ${trendAll}
    <line x1="${pl}" y1="${pt + ch}" x2="${W - pr}" y2="${pt + ch}" stroke="#334155" stroke-width="1.5"/>
    <line x1="${pl}" y1="${pt}" x2="${pl}" y2="${pt + ch}" stroke="#334155" stroke-width="1.5"/>
    <text x="${pl + cw / 2}" y="${H - 32}" text-anchor="middle" font-size="14" font-weight="600" fill="#334155">Token đầu vào mỗi lượt hỏi (input_tokens)</text>
    <text x="26" y="${pt + ch / 2}" transform="rotate(-90 26 ${pt + ch / 2})" text-anchor="middle" font-size="14" font-weight="600" fill="#334155">Thời gian phản hồi (giây)</text>
  </svg>`);
}

console.log(JSON.stringify({
  logRows: logRows.length,
  correlations: summaryDoc.correlations,
  variants: variantStats.map((s) => ({
    id: s.id, avgScore: s.avgScore, accPct: s.accuracyPct, ctxPct: s.contextPct,
    avgIn30: s.avgInputTokensPer30, avgOut30: s.avgOutputTokensPer30, avgCalls30: s.avgGeminiCallsPer30,
    avgMs: s.avgLatencyMs, medMs: s.medianLatencyMs, fallback: s.totalFallback,
  })),
}, null, 2));
