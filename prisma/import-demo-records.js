// Loads explicitly simulated records into DemoRecord only. Never activates Product or Order rows.
const fs = require('node:fs');
const { PrismaClient } = require('@prisma/client');
const { z } = require('zod');

const schema = z.object({
  sourceKey: z.string().startsWith('demo-docx:').max(150),
  sourceName: z.string().max(180),
  kind: z.enum(['policy', 'installment', 'branch', 'product', 'order', 'note']),
  name: z.string().min(1).max(200),
  categorySlug: z.enum(['dien-thoai', 'laptop', 'tablet', 'phu-kien', 'smartwatch']).nullable(),
  payload: z.record(z.string()),
});

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error('Cần đường dẫn JSONL đã trích từ DOCX.');
  const rows = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/).map((line) => schema.parse(JSON.parse(line)));
  const keys = new Set(rows.map((row) => row.sourceKey));
  if (keys.size !== rows.length) throw new Error('Mã bản ghi giả lập bị trùng.');
  const db = new PrismaClient();
  try {
    let created = 0;
    for (let offset = 0; offset < rows.length; offset += 500) {
      created += (await db.demoRecord.createMany({ data: rows.slice(offset, offset + 500), skipDuplicates: true })).count;
    }
    console.log(JSON.stringify({ parsed: rows.length, created, alreadyPresent: rows.length - created }));
  } finally { await db.$disconnect(); }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
