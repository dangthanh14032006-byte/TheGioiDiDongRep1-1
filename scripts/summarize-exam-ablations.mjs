import { readFile, writeFile } from 'node:fs/promises';

const names = ['v1-topk10', 'v2-candidates8', 'v3-history4', 'v4-no-gemini'];
const baseline = JSON.parse(await readFile('reports/exam-30-v3-final-after.json', 'utf8'));
const prior = JSON.parse(await readFile('reports/exam-30-v1-rescored-v3.json', 'utf8'));
const variants = await Promise.all(names.map(async (name) => ({ name,
  ...JSON.parse(await readFile(`reports/exam-30-${name}.json`, 'utf8')).summary })));
const successful = baseline.runs.map((run, index) => ({ index: index + 1,
  score: run.reduce((sum, row) => sum + row.score, 0),
  http200: run.filter((row) => row.httpStatus === 200).length,
  fallback: run.filter((row) => /chưa truy cập được danh mục Supabase|đang gặp lỗi kết nối dữ liệu/.test(row.reply || '')).length,
}));
const stableTimes = baseline.runs.filter((run, index) => successful[index].score === 60)
  .flatMap((run) => run.map((row) => row.elapsedMs)).sort((a, b) => a - b);
const stableMedian = stableTimes.length ? (stableTimes[Math.floor((stableTimes.length - 1) / 2)]
  + stableTimes[Math.floor(stableTimes.length / 2)]) / 2 : null;
const data = { generatedAt: new Date().toISOString(), testset: baseline.testset,
  beforeFixesRescored: prior.summary[0], baselineRuns: successful, variants };
await writeFile('reports/exam-ablation-summary.json', JSON.stringify(data, null, 2));
const table = [
  ['Cấu hình', 'Điểm / 60', 'Token vào + ra', 'Trung vị ms', 'Ghi chú'],
  ['Bản trước sửa', `${prior.summary[0].score}/60`, 'Chưa đủ telemetry', 'Không so sánh', 'Chấm lại câu trả lời cũ bằng rubric v3'],
  ['v0 hiện tại', `${successful[0].score}/60`, String(baseline.summary.reportedInputTokens + baseline.summary.reportedOutputTokens), String(stableMedian), '2/3 lần đạt; lần 3 lỗi Supabase'],
  ...variants.map((v) => [v.name, `${v.automaticScore}/60`, String(v.reportedInputTokens + v.reportedOutputTokens), String(v.medianElapsedMs), 'Một lần chạy']),
];
const text = `# Thử nghiệm một yếu tố trên 30 câu\n\nBộ câu hỏi: ${baseline.testset}. Mỗi biến thể dùng cùng câu hỏi và rubric. v1 giảm top K 15→10; v2 giảm ứng viên Gemini 12→8; v3 giảm lịch sử Gemini 6→4; v4 tắt Gemini. Mỗi biến thể thay đúng một tham số so với v0.\n\n${table.map((row) => `| ${row.join(' | ')} |`).join('\n').replace(/^\| Cấu hình.*\n/, (line) => `${line}|---|---:|---:|---:|---|\n`)}\n\n- v0: lượt 1 và 2 đạt 60/60; lượt 3 trả fallback do Supabase không truy xuất được (vẫn HTTP 200). Lượt 3 không được tính là đạt.\n- Điểm 0–2 là chấm chuỗi/intent/giá tự động, chưa có hai người chấm tay.\n- v4 không dùng Gemini vẫn đạt 60/60. Bộ câu hỏi này chưa chứng minh lợi ích tăng độ đúng của Gemini.\n- Số đo thời gian và token giữa các biến thể chỉ có một lần chạy; không kết luận chênh lệch nhỏ. Không quy đổi ra tiền vì chưa xác nhận đơn giá áp dụng cho model/tài khoản.\n- Dữ liệu giá và số lượng trong Supabase là dữ liệu đồ án. 0 Product có URL nguồn riêng; không suy rộng kết quả cho giá thị trường thực.\n`;
await writeFile('reports/exam-ablation-summary.md', text);
console.log(JSON.stringify({ output: 'reports/exam-ablation-summary.md', baselineRuns: successful, variants: variants.map((v) => ({ name: v.name, score: v.automaticScore })) }));
