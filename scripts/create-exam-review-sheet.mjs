import { readFile, writeFile } from 'node:fs/promises';

const testset = JSON.parse(await readFile('data/exam-30-v3.json', 'utf8'));
const result = JSON.parse(await readFile(process.argv[2] || 'reports/exam-30-v3-final-after.json', 'utf8'));
const rows = new Map(result.runs[0].map((row) => [row.id, row]));
const quote = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
const header = ['id', 'mức độ', 'câu hỏi', 'ID nguồn', 'ý định chuẩn', 'câu trả lời bot', 'điểm tự động 0-2',
  'người chấm 1 (0-2)', 'người chấm 2 (0-2)', 'ghi chú đối chiếu nguồn'];
const lines = [header, ...testset.cases.map((item) => {
  const found = rows.get(item.id);
  return [item.id, item.level, item.question, item.sourceIds.join('; '), item.intent,
    found?.reply || '', found?.score ?? '', '', '', ''];
})].map((row) => row.map(quote).join(','));
const output = process.argv[3] || 'reports/exam-30-review-2-graders.csv';
await writeFile(output, '\uFEFF' + lines.join('\r\n') + '\r\n', 'utf8');
console.log(output);
