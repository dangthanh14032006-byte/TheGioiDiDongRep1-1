/** Remove only a repeated leading brand word from Product.name.
 * Product.slug and all IDs stay unchanged. Dry run by default.
 * Usage: node --env-file=.env scripts/fix-duplicate-brand-prefix.mjs [--apply]
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const apply = process.argv.includes('--apply');
const selectSql = `
  SELECT p.id, p.name AS old_name, p.slug, b.name AS brand,
         substring(p.name from char_length(b.name) + 2) AS new_name
  FROM "Product" p JOIN "Brand" b ON b.id = p."brandId"
  WHERE lower(left(p.name, char_length(b.name) * 2 + 2)) =
        lower(b.name || ' ' || b.name || ' ')
  ORDER BY p.id`;

try {
  const rows = await db.$queryRawUnsafe(selectSql);
  const distinct = new Set(rows.map((row) => row.id));
  if (distinct.size !== rows.length || rows.some((row) => !row.new_name || row.new_name === row.old_name)) {
    throw new Error('Danh sách tên cần sửa không hợp lệ.');
  }
  console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', matches: rows.length,
    samples: rows.slice(0, 12) }, null, 2));
  if (!apply || !rows.length) process.exitCode = 0;
  else {
    await mkdir('reports', { recursive: true });
    const backupPath = `reports/brand-prefix-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    await writeFile(backupPath, JSON.stringify({ createdAt: new Date().toISOString(),
      reason: 'Remove repeated leading brand in Product.name; slug unchanged', rows }, null, 2), 'utf8');
    const updated = await db.$transaction(async (tx) => tx.$executeRawUnsafe(`
      UPDATE "Product" p SET name = proposed.new_name, "updatedAt" = now()
      FROM (${selectSql}) proposed
      WHERE p.id = proposed.id AND p.name = proposed.old_name`), { timeout: 120000 });
    if (updated !== rows.length) throw new Error(`Chỉ sửa ${updated}/${rows.length} dòng; xem backup ${backupPath}.`);
    const remaining = await db.$queryRawUnsafe(`SELECT COUNT(*)::int AS count FROM (${selectSql}) remaining`);
    console.log(JSON.stringify({ updated, remaining: remaining[0].count, backupPath }));
  }
} finally {
  await db.$disconnect();
}
