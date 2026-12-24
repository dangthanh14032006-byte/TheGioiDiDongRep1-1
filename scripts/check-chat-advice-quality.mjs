import { readFile, writeFile } from 'node:fs/promises';

const endpoint = process.argv[2] || 'http://localhost:3105/api/chat';
const output = process.argv[3] || 'reports/exam-advice-quality.json';
const cases = JSON.parse(await readFile('data/exam-30-v3.json', 'utf8')).cases;
const checks = new Map([
  ['M11', ['mAh', 'thời lượng dùng thực tế']],
  ['M12', ['OIS', 'ảnh chụp thử', '[Nguồn hãng]']],
  ['M13', ['thương hiệu Trung Quốc', 'nơi lắp ráp', 'Anh/Chị muốn lọc']],
  ['M16', ['IP67', 'điều kiện thử nghiệm', 'theo thời gian', '[Nguồn hãng]']],
]);

const results = [];
for (const [id, expected] of checks) {
  const item = cases.find((row) => row.id === id);
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ message: item.question, history: [], context: {
      currentPath: '/dien-thoai', region: 'MIEN_NAM', city: 'Hồ Chí Minh',
    } }), signal: AbortSignal.timeout(60000),
  });
  const body = await response.json();
  const reply = String(body.reply || '');
  const missing = expected.filter((phrase) => !reply.includes(phrase));
  const hasLink = /\]\(\/dien-thoai\/[^)]+\)/.test(reply);
  const passed = response.status === 200 && body.intent === 'RECOMMEND'
    && hasLink && missing.length === 0;
  results.push({ id, question: item.question, intent: body.intent, status: response.status,
    passed, missing, hasLink, reply });
  process.stdout.write(`${id} ${passed ? 'PASS' : 'FAIL'} ${response.status} ${body.intent} ${missing.join(', ')}\n`);
}
await writeFile(output, JSON.stringify({ endpoint, testedAt: new Date().toISOString(), results }, null, 2));
if (results.some((row) => !row.passed)) process.exitCode = 1;
