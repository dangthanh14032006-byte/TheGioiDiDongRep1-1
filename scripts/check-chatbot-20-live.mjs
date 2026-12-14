import { writeFile } from 'node:fs/promises';

const baseUrl = process.argv[2] || process.env.CHATBOT_CHECK_URL || 'https://kikimobile.vercel.app';
const outputPath = process.argv[3] || process.env.CHATBOT_CHECK_OUTPUT || 'reports/chatbot-20-live-2026-12-15.json';
const questions = [
  'Shop ơi, điện thoại mình dùng 4 năm rồi, giờ muốn đổi máy tầm 8 triệu thì chọn gì?',
  'Mình hay quay video TikTok, máy nào quay ổn mà dưới 12 triệu?',
  'Có máy nào chống nước tốt để đi mưa không?',
  'Mình tay nhỏ, muốn máy gọn nhẹ thì có mẫu nào?',
  'Máy nào sạc nhanh nhất trong tầm 10 triệu?',
  'Mình cần máy 2 SIM để tách việc và cá nhân.',
  'Điện thoại nào dùng được 4–5 năm không bị lag?',
  'Mua tặng bạn gái sinh nhật, shop gợi ý máy nào đẹp đẹp?',
  'Có nên mua iPhone đời cũ thay vì Android đời mới cùng giá không?',
  'Mình muốn mua đồng hồ thông minh theo dõi nhịp tim, tầm 2 triệu.',
  'Đồng hồ này có kết nối được với điện thoại của mình không?',
  'Cần tai nghe chống ồn để đi xe buýt, loại nào ổn?',
  'Loa bluetooth nào đủ to để đi dã ngoại?',
  'Mua máy có tặng kèm sạc không, hay phải mua riêng?',
  'Máy cũ của mình đổi lấy máy mới được không, bù thêm bao nhiêu?',
  'Trả góp thì cần giấy tờ gì, mỗi tháng đóng bao nhiêu?',
  'Mình chuyển danh bạ và ảnh từ máy cũ sang kiểu gì, shop hỗ trợ không?',
  'Làm sao biết máy shop bán là chính hãng?',
  'Đặt hôm nay thì bao giờ nhận được, có được kiểm tra hàng trước khi trả tiền không?',
  'Mua máy kèm ốp, cường lực, tai nghe thì có giảm thêm không?',
];
const results = Array(questions.length);

async function ask(index, history) {
  const started = Date.now();
  try {
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: questions[index], history,
        context: { region: 'MIEN_NAM', city: 'Hồ Chí Minh', currentPath: '/' },
      }),
      signal: AbortSignal.timeout(60000),
    });
    const body = await response.json();
    results[index] = {
      number: index + 1, question: questions[index], httpStatus: response.status,
      elapsedMs: Date.now() - started, intent: body.intent || null,
      reply: body.reply || body.error || '', ai: body.ai || null,
      actions: body.actions || [],
    };
  } catch (error) {
    results[index] = {
      number: index + 1, question: questions[index], httpStatus: null,
      elapsedMs: Date.now() - started, error: error instanceof Error ? error.message : String(error),
    };
  }
  process.stdout.write(`${index + 1}: ${results[index].httpStatus ?? 'ERR'} ${results[index].elapsedMs}ms ${results[index].intent || ''}\n`);
}

await ask(9);
await ask(10, [
  { role: 'user', content: questions[9] },
  { role: 'model', content: (results[9].reply || 'Mình cần tìm đồng hồ thông minh.').slice(0, 500) },
]);
const pending = questions.map((_, index) => index).filter((index) => index !== 9 && index !== 10);
let cursor = 0;
await Promise.all(Array.from({ length: 3 }, async () => {
  while (cursor < pending.length) {
    const index = pending[cursor++];
    await ask(index);
  }
}));
await writeFile(outputPath, JSON.stringify({ baseUrl, testedAt: new Date().toISOString(), results }, null, 2), 'utf8');
process.stdout.write(`Saved ${outputPath}\n`);
