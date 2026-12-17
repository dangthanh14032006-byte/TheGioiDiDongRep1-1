import { readFile } from 'node:fs/promises';
import { Prisma, PrismaClient } from '@prisma/client';
import ts from 'typescript';

const prisma = new PrismaClient();
const apply = process.argv.includes('--apply');

try {
  const source = await readFile('src/data/mock-data.ts', 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const catalog = {};
  new Function('exports', 'require', compiled)(catalog, () => {
    throw new Error('Unexpected runtime import in mock catalog');
  });
  const mockIds = catalog.MOCK_PRODUCTS.map((item) => item.id);
  const [tgdd, other] = await Promise.all([
    prisma.product.findMany({ where: { id: { startsWith: 'tgdd-prod-' } }, select: { id: true } }),
    prisma.$queryRaw`SELECT id FROM "Product" WHERE id NOT LIKE ${'kiki-100k-%'} AND id NOT LIKE ${'tgdd-prod-%'}`,
  ]);
  const actualOther = new Set(other.map((row) => row.id));
  if (tgdd.length !== 1000 || mockIds.length !== 16 || actualOther.size !== mockIds.length
    || mockIds.some((id) => !actualOther.has(id))) {
    throw new Error(`Unexpected Supabase scope: generated=${tgdd.length}, mock=${mockIds.length}, other=${actualOther.size}`);
  }
  process.stdout.write(`Verified scope: ${tgdd.length} generated seed products and ${mockIds.length} mock catalog products.\n`);
  if (!apply) {
    process.stdout.write('Dry run only. Pass --apply to label these products in Supabase.\n');
  } else {
    const updated = await prisma.$transaction(async (tx) => {
      const generated = await tx.$executeRaw`
        UPDATE "Product" SET
          description = '[Dữ liệu đồ án] ' || name || '. Thông số, giá, biến thể và số lượng được tạo để thử chatbot; chưa xác nhận hàng bán thực tế hoặc nguồn Thế Giới Di Động.',
          highlights = array_remove(highlights, 'Trả góp 0% - 1 đổi 1 30 ngày'),
          specs = specs || '{"dataStatus":"Dữ liệu đồ án","isProjectData":true,"source":"Dữ liệu sinh tự động bởi prisma/seed-20k.js"}'::jsonb,
          "updatedAt" = NOW()
        WHERE id LIKE 'tgdd-prod-%' AND specs->>'isProjectData' IS DISTINCT FROM 'true'
      `;
      const mock = await tx.$executeRaw`
        UPDATE "Product" SET
          description = CASE WHEN description LIKE '[Dữ liệu đồ án]%' THEN description ELSE '[Dữ liệu đồ án] ' || description END,
          specs = specs || '{"dataStatus":"Dữ liệu đồ án","isProjectData":true,"source":"Danh mục mẫu KikiMobile từ src/data/mock-data.ts"}'::jsonb,
          "updatedAt" = NOW()
        WHERE id IN (${Prisma.join(mockIds)}) AND specs->>'isProjectData' IS DISTINCT FROM 'true'
      `;
      return { generated, mock };
    }, { timeout: 20000 });
    const verified = await prisma.$queryRaw`
      SELECT COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE specs->>'isProjectData' = 'true'
          AND specs->>'dataStatus' = 'Dữ liệu đồ án')::int AS labeled
      FROM "Product"
    `;
    process.stdout.write(JSON.stringify({ updated, verified: verified[0] }) + '\n');
    if (verified[0].labeled !== verified[0].total) process.exitCode = 1;
  }
} finally {
  await prisma.$disconnect();
}
