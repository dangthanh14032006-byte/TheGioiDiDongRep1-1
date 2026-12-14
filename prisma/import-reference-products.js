// Import verified model specifications. Reference rows never imply KikiMobile stock or price.
// Usage: node prisma/import-reference-products.js path/to/products.json
const fs = require('node:fs');
const { PrismaClient } = require('@prisma/client');
const { z } = require('zod');

const specSchema = z.record(z.string().min(1).max(300));
const rowSchema = z.object({
  modelKey: z.string().regex(/^[a-z0-9-]{4,120}$/),
  name: z.string().min(3).max(180),
  brandName: z.string().min(2).max(80),
  categorySlug: z.enum(['dien-thoai', 'laptop', 'tablet', 'phu-kien', 'smartwatch']),
  specs: specSchema.refine((value) => Object.keys(value).length > 0, 'Cần ít nhất một thông số'),
  sourceUrl: z.string().url().refine((value) => {
    const host = new URL(value).hostname;
    return ['apple.com', 'samsung.com', 'mi.com', 'dell.com', 'asus.com', 'lenovo.com', 'hp.com', 'acer.com', 'anker.com', 'logitech.com'].some((domain) => host === domain || host.endsWith(`.${domain}`));
  }, 'Cần URL thông số từ hãng'),
  checkedAt: z.string().datetime({ offset: true }),
});

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error('Cần đường dẫn JSON chứa thông số đã xác minh.');
  const rows = z.array(rowSchema).min(1).parse(JSON.parse(fs.readFileSync(file, 'utf8')));
  const keys = new Set(rows.map((row) => row.modelKey));
  if (keys.size !== rows.length) throw new Error('Trùng modelKey trong file nhập.');
  const db = new PrismaClient();
  try {
    for (const row of rows) {
      const { checkedAt, ...data } = row;
      await db.referenceProduct.upsert({ where: { modelKey: row.modelKey },
        create: { ...data, checkedAt: new Date(checkedAt) },
        update: { ...data, checkedAt: new Date(checkedAt), isActive: true } });
    }
    console.log(JSON.stringify({ imported: rows.length, uniqueModels: keys.size }));
  } finally { await db.$disconnect(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
