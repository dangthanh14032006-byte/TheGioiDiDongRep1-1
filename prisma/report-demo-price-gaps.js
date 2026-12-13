const { PrismaClient } = require('@prisma/client');
async function main() {
  const prisma = new PrismaClient();
  try {
    const rows = await prisma.$queryRaw`
      SELECT c.slug AS category,
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE v."salePrice" <= 0)::int AS missing,
        COUNT(*) FILTER (WHERE p.name LIKE '[Dữ liệu mẫu]%')::int AS named_demo,
        COUNT(*) FILTER (WHERE NOT p."isActive")::int AS inactive,
        MIN(v."salePrice") AS min_price,
        MAX(v."salePrice") AS max_price
      FROM "ProductVariant" v
      JOIN "Product" p ON p.id = v."productId"
      JOIN "Category" c ON c.id = p."categoryId"
      GROUP BY c.slug ORDER BY c.slug
    `;
    console.log(JSON.stringify(rows, (_key, value) => typeof value === 'object' && value?.constructor?.name === 'Decimal' ? Number(value) : value, 2));
  } finally { await prisma.$disconnect(); }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
