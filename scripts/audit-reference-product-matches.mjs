/** Read-only review of verified model references against the project catalog. */
import { readFile } from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const refs = JSON.parse(await readFile('prisma/reference-products.verified.json', 'utf8'));
try {
  for (const ref of refs) {
    const matches = await db.$queryRaw`
      SELECT p.id, p.name, p.slug, b.name AS brand, c.slug AS category,
             similarity(lower(p.name), lower(${ref.name})) AS similarity
      FROM "Product" p JOIN "Brand" b ON b.id = p."brandId"
      JOIN "Category" c ON c.id = p."categoryId"
      WHERE b.name ILIKE ${ref.brandName} AND c.slug = ${ref.categorySlug}
      ORDER BY similarity(lower(p.name), lower(${ref.name})) DESC
      LIMIT 3`;
    console.log(JSON.stringify({ reference: ref.name, sourceUrl: ref.sourceUrl, matches: matches.map(({id,name,slug,similarity}) => ({id,name,slug,similarity})) }));
  }
} finally {
  await db.$disconnect();
}
