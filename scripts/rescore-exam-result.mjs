import { readFile, writeFile } from 'node:fs/promises';

const input = process.argv[2] || 'reports/exam-30-v1-baseline.json';
const testsetPath = process.argv[3] || 'data/exam-30-v3.json';
const output = process.argv[4] || 'reports/exam-30-v1-rescored-v3.json';
const result = JSON.parse(await readFile(input, 'utf8'));
const testset = JSON.parse(await readFile(testsetPath, 'utf8'));
const gold = new Map(testset.cases.map((item) => [item.id, item]));
const runs = result.runs.map((run) => run.map((row) => {
  const item = gold.get(row.id);
  if (!item || row.question !== item.question) throw new Error(`Question changed: ${row.id}`);
  const reply = row.reply || '';
  const contains = (value) => reply.toLocaleLowerCase('vi-VN').includes(value.toLocaleLowerCase('vi-VN'));
  const requiredMatch = item.must.every(contains);
  const forbiddenMatch = item.mustNot.every((value) => !contains(value));
  const displayedPrices = Array.from(reply.matchAll(/(?:từ|giá:)\s*(\d{1,3}(?:[.,]\d{3})+)\s*[₫đ]/gi), (match) => Number(match[1].replace(/[.,]/g, '')));
  const priceMatch = !item.maxDisplayedPrice || (displayedPrices.length > 0 && displayedPrices.every((price) => price <= item.maxDisplayedPrice));
  const intentMatch = row.intent === item.intent;
  const score = row.httpStatus !== 200 || !reply ? 0 : requiredMatch && forbiddenMatch && priceMatch ? intentMatch ? 2 : 1 : 0;
  return { id: row.id, score, intentMatch, requiredMatch, forbiddenMatch, priceMatch };
}));
const summary = runs.map((run) => ({ score: run.reduce((total, row) => total + row.score, 0),
  intentMatches: run.filter((row) => row.intentMatch).length }));
await writeFile(output, JSON.stringify({ source: input, rubric: testsetPath, method: 'Re-score saved answers only; no repeat API calls.', summary, runs }, null, 2));
console.log(JSON.stringify({ output, summary }));
