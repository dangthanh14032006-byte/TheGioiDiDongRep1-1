import assert from 'node:assert/strict';

const endpoint = process.argv[2] || 'http://localhost:3102/api/chat';
const context = { currentPath: '/dien-thoai', region: 'MIEN_NAM', city: 'Hồ Chí Minh' };

async function ask(message, history = [], recentProducts = []) {
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ message, history, context: { ...context, recentProducts } }),
    signal: AbortSignal.timeout(60000),
  });
  assert.equal(response.status, 200, `${message}: HTTP ${response.status}`);
  return response.json();
}

const installment = await ask('Shop có trả góp không?');
assert.equal(installment.intent, 'INSTALLMENT');
assert.match(installment.reply, /trả góp/i);
assert.doesNotMatch(installment.reply, /iPad Pro/i);

const product = await ask('Mình muốn xem iPhone 15 128GB.');
assert.equal(product.intent, 'GENERAL');
assert.match(product.reply, /iPhone 15 128GB/);
assert.doesNotMatch(product.reply, /Pro Max/);
assert.equal(product.references?.length, 1);

const price = await ask('Giá máy đó bao nhiêu?', [
  { role: 'user', content: 'Mình muốn xem iPhone 15 128GB.' },
  { role: 'model', content: product.reply },
], product.references);
assert.equal(price.intent, 'PRICE');
assert.match(price.reply, /128GB, Xanh Lam: 18\.990\.000/);
assert.doesNotMatch(price.reply, /Chưa có phiên bản màu hoặc dung lượng/);

const budget = await ask('Tôi muốn xem điện thoại Samsung dưới 10 triệu');
assert.equal(budget.intent, 'RECOMMEND');
assert.match(budget.reply, /Galaxy A55/);
assert.doesNotMatch(budget.reply, /Galaxy Z (?:Flip|Fold)|\b1TB\b|\b512GB\b/);

const battery = await ask('Pin Samsung Galaxy A55 5G 128GB bao nhiêu?');
assert.equal(battery.intent, 'SPECS');
assert.match(battery.reply, /5000 mAh/);
assert.match(battery.reply, /Nguồn hãng: https:\/\/news\.samsung\.com\/vn\/samsung-galaxy-a55-5g/);

const unsourced = await ask('Thông số pin sạc dự phòng Anker 10.000mAh PowerCore 20W');
assert.equal(unsourced.intent, 'SPECS');
assert.match(unsourced.reply, /Sạc: chưa có dữ liệu xác minh/);
assert.doesNotMatch(unsourced.reply, /Nguồn hãng: https:\/\//);

const colorStock = await ask('Samsung Galaxy A05 256GB màu xanh lá còn mấy máy?');
assert.equal(colorStock.intent, 'INVENTORY');
assert.match(colorStock.reply, /Samsung Galaxy A05 256GB - Xanh lá/);
assert.match(colorStock.reply, /tồn kho mô phỏng cho đồ án/);
assert.doesNotMatch(colorStock.reply, /Chưa có phiên bản màu\/dung lượng khớp/);

console.log('7 tình huống hồi quy: đạt');
