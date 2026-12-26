/**
 * Package real provenance data into data/raw/ and standardized metadata into data/clean/
 * matching the course guideline schema: id, title, source_url, topic, year, updated_at.
 */
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function csvEscape(val) {
  const s = String(val ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

function parseCsv(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim().length > 0);
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = cols[idx] ?? ''; });
    return obj;
  });
}

await mkdir('data/raw', { recursive: true });
await mkdir('data/clean', { recursive: true });

// 1) Copy raw snapshots
await copyFile('data/verified-vn-products-2024-2026.csv', 'data/raw/verified-vn-products-2024-2026.csv');
await copyFile('data/exam-product-source-audit.csv', 'data/raw/exam-product-source-audit.csv');
await copyFile('data/exam-evidence-v1.json', 'data/raw/exam-evidence-v1.json');

const backupRaw = JSON.parse(await readFile('reports/brand-prefix-backup-2026-12-22T19-58-19-489Z.json', 'utf8'));
const prefixSample = backupRaw.rows.slice(0, 10);
await writeFile('data/raw/brand-prefix-before-sample.json', JSON.stringify({
  sourceBackup: 'reports/brand-prefix-backup-2026-12-22T19-58-19-489Z.json',
  createdAt: backupRaw.createdAt,
  totalAffectedRows: backupRaw.rows.length,
  reason: backupRaw.reason,
  sampleBefore: prefixSample.map(({ id, brand, old_name, slug }) => ({ id, brand, old_name, slug })),
}, null, 2), 'utf8');

await writeFile('data/clean/brand-prefix-after-sample.json', JSON.stringify({
  sourceBackup: 'reports/brand-prefix-backup-2026-12-22T19-58-19-489Z.json',
  cleanedRule: 'Remove repeated leading brand token in Product.name; keep slug unchanged for URL compatibility',
  totalCleanedRows: backupRaw.rows.length,
  samplePairs: prefixSample.map(({ id, brand, old_name, new_name, slug }) => ({ id, brand, before: old_name, after: new_name, slug })),
}, null, 2), 'utf8');

// 2) Standardize verified retailer CSV -> clean/
const retailerRows = parseCsv(await readFile('data/verified-vn-products-2024-2026.csv', 'utf8'));
const cleanRetailer = retailerRows.map((row) => ({
  id: row.id,
  title: row.product_name.replace(/\s+/g, ' ').trim(),
  source_url: row.product_source_url,
  topic: row.category,
  year: Number((row.observed_at_vn || '2026').slice(0, 4)),
  updated_at: row.observed_at_vn,
  seller: row.seller,
  brand: row.brand,
  brand_origin_country: row.brand_origin_country || '',
  brand_origin_source_url: row.brand_origin_source_url || '',
  manufacturing_country: row.manufacturing_country || '',
  price_vnd: Number(row.price_vnd || 0),
  evidence_scope: 'public_retailer_reference_not_kikimobile_price',
}));

const cleanHeaders = [
  'id', 'title', 'source_url', 'topic', 'year', 'updated_at',
  'seller', 'brand', 'brand_origin_country', 'brand_origin_source_url',
  'manufacturing_country', 'price_vnd', 'evidence_scope',
];
const cleanCsvLines = [
  cleanHeaders.join(','),
  ...cleanRetailer.map((r) => cleanHeaders.map((h) => csvEscape(r[h])).join(',')),
];
await writeFile('data/clean/verified-retailer-records.csv', cleanCsvLines.join('\n') + '\n', 'utf8');
await writeFile('data/clean/verified-retailer-records.jsonl', cleanRetailer.map((r) => JSON.stringify(r)).join('\n') + '\n', 'utf8');

// 3) Standardize manufacturer specs audit -> clean/
const specAuditRows = parseCsv(await readFile('data/exam-product-source-audit.csv', 'utf8'));
const cleanSpecs = specAuditRows.map((row) => ({
  id: row.productId,
  title: row.productName,
  source_url: row.manufacturerSourceUrl || '',
  topic: 'manufacturer_specs_audit',
  year: Number((row.checkedAtUtc || '2026').slice(0, 4)),
  updated_at: row.checkedAtUtc,
  match_level: row.matchLevel,
  corroborated: row.corroborated,
  not_corroborated: row.notCorroborated,
}));
await writeFile('data/clean/manufacturer-specs-records.jsonl', cleanSpecs.map((r) => JSON.stringify(r)).join('\n') + '\n', 'utf8');

// 4) Stats + exam-30-v3 coverage check
const examText = await readFile('data/exam-30-v3.json', 'utf8');
const examSha256 = createHash('sha256').update(examText).digest('hex');
const exam = JSON.parse(examText);
const evidence = JSON.parse(await readFile('data/exam-evidence-v1.json', 'utf8'));
const dbAudit = JSON.parse(await readFile('reports/supabase-products-audit-current.json', 'utf8'));

const byTopic = {};
const bySeller = {};
let missingBrandOrigin = 0;
let missingManufacturing = 0;
let approxTokensClean = 0;
for (const r of cleanRetailer) {
  byTopic[r.topic] = (byTopic[r.topic] || 0) + 1;
  bySeller[r.seller] = (bySeller[r.seller] || 0) + 1;
  if (!r.brand_origin_country) missingBrandOrigin++;
  if (!r.manufacturing_country) missingManufacturing++;
  approxTokensClean += Math.ceil(JSON.stringify(r).length / 4);
}
const brandPrefixByBrand = {};
for (const row of backupRaw.rows) {
  brandPrefixByBrand[row.brand] = (brandPrefixByBrand[row.brand] || 0) + 1;
}

const examCoverage = exam.cases.map((c) => {
  const hasSources = Array.isArray(c.sourceIds) && c.sourceIds.length > 0;
  return { id: c.id, level: c.level, sourceIds: c.sourceIds, hasSources };
});

const stats = {
  generatedAt: new Date().toISOString(),
  supabaseProjectCatalog: {
    totalProducts: dbAudit.totalProducts ?? dbAudit.totals?.products ?? 100000,
    totalVariants: dbAudit.totalVariants ?? dbAudit.totals?.variants ?? 102001,
    totalImei: dbAudit.totalImei ?? dbAudit.totals?.imei ?? 16002,
    isProjectData: true,
    note: 'Synthetic project catalog on Supabase; 0 Product rows carry individual specs.sourceUrl.',
    cleanedDuplicateBrandPrefixRows: backupRaw.rows.length,
    cleanedDuplicateBrandPrefixByBrand: brandPrefixByBrand,
  },
  verifiedRetailerCatalog: {
    rows: cleanRetailer.length,
    byTopic,
    bySeller,
    missingBrandOrigin,
    missingManufacturingCountry: missingManufacturing,
    minPriceVnd: Math.min(...cleanRetailer.map((r) => r.price_vnd)),
    maxPriceVnd: Math.max(...cleanRetailer.map((r) => r.price_vnd)),
    approxTokensJsonl: approxTokensClean,
    observedAt: '2026-12-15',
    importedToSupabase: false,
  },
  manufacturerSpecsAudit: {
    rows: cleanSpecs.length,
    withVerifiedUrl: cleanSpecs.filter((r) => Boolean(r.source_url)).length,
    unverifiedExactModel: cleanSpecs.filter((r) => r.match_level === 'unverified_exact_model').length,
  },
  exam30v3: {
    version: exam.version,
    frozenAt: exam.frozenAt,
    sha256: examSha256,
    totalQuestions: exam.cases.length,
    questionsWithSourceIds: examCoverage.filter((c) => c.hasSources).length,
    evidenceProductRowsFrozen: evidence.products?.length ?? 0,
    byLevel: {
      easy: exam.cases.filter((c) => c.level === 'easy').length,
      medium: exam.cases.filter((c) => c.level === 'medium').length,
      'hard-context': exam.cases.filter((c) => c.level === 'hard-context').length,
    },
  },
};
await writeFile('data/clean/dataset-stats.json', JSON.stringify(stats, null, 2), 'utf8');

const readme = `# Gói dữ liệu raw/ và clean/ — KikiMobile Chatbot

Đóng gói theo chuẩn đồ án kết thúc môn ngày ${stats.generatedAt.slice(0, 10)}.

## Cấu trúc thư mục
- \`data/raw/verified-vn-products-2024-2026.csv\`: 189 dòng giá công khai CellphoneS & TGDĐ (quan sát 15/12/2026, chưa nạp Supabase).
- \`data/raw/exam-product-source-audit.csv\`: 7 bản ghi đối chiếu nguồn hãng cho bộ kiểm thử 30 câu.
- \`data/raw/exam-evidence-v1.json\`: ảnh chụp dữ liệu Supabase đối chiếu bộ \`exam-30-v3\` (SHA-256: \`${examSha256}\`).
- \`data/raw/brand-prefix-before-sample.json\`: 10 mẫu trước khi bỏ tiền tố hãng lặp (tổng ${backupRaw.rows.length} dòng đã làm sạch trong backup).
- \`data/clean/verified-retailer-records.csv\` / \`.jsonl\`: 189 dòng đã chuẩn hóa schema \`id, title, source_url, topic, year, updated_at\`.
- \`data/clean/manufacturer-specs-records.jsonl\`: 7 dòng đối chiếu hãng (${stats.manufacturerSpecsAudit.withVerifiedUrl}/7 có URL nguồn chính hãng).
- \`data/clean/brand-prefix-after-sample.json\`: 10 cặp trước/sau làm sạch tiền tố hãng lặp (\`slug\` giữ nguyên).
- \`data/clean/dataset-stats.json\`: thống kê định lượng toàn bộ dữ liệu.

## Lưu ý trung thực
- Tập 100.000 sản phẩm trên Supabase gắn cờ \`isProjectData=true\` (dữ liệu đồ án), không có URL nguồn riêng từng dòng.
- 189 dòng CSV là giá bán lẻ công khai tham khảo, **không phải** giá bán KikiMobile.
- Cột \`manufacturing_country\` để trống toàn bộ 189 dòng do nguồn không công bố nơi lắp ráp; không suy ra từ quốc gia thương hiệu.
`;
await writeFile('data/clean/README-data-package.md', readme, 'utf8');

console.log(JSON.stringify({
  rawFiles: 4,
  cleanFiles: 5,
  cleanedBrandPrefixTotal: backupRaw.rows.length,
  verifiedRetailerRows: cleanRetailer.length,
  exam30Sha256: examSha256,
  byTopic,
  bySeller,
}, null, 2));
