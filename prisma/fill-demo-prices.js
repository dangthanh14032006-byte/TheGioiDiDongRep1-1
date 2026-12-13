// Deterministic test prices for inactive demo products. These are not store offers.
const { PrismaClient } = require('@prisma/client');

const ranges = [
  ['phu-kien', 100_000, 5_000_000],
  ['smartwatch', 500_000, 20_000_000],
  ['dien-thoai', 1_000_000, 50_000_000],
  ['tablet', 1_000_000, 35_000_000],
  ['laptop', 5_000_000, 50_000_000],
];

async function main() {
  const prisma = new PrismaClient();
  try {
    for (const [category, minimum, maximum] of ranges) {
      const updated = await prisma.$executeRaw`
        WITH ranked AS (
          SELECT v.id,
            ROW_NUMBER() OVER (PARTITION BY p."brandId" ORDER BY split_part(p.slug, '-', array_length(string_to_array(p.slug, '-'), 1))::int) AS rn,
            COUNT(*) OVER (PARTITION BY p."brandId") AS total
          FROM "ProductVariant" v
          JOIN "Product" p ON p.id = v."productId"
          JOIN "Category" c ON c.id = p."categoryId"
          WHERE c.slug = ${category}
            AND NOT p."isActive" AND p.name LIKE '[Dữ liệu mẫu]%'
        ), priced AS (
          SELECT id,
            (${minimum}::numeric + FLOOR((rn - 1)::numeric * (${maximum}::numeric - ${minimum}::numeric)
              / GREATEST(total - 1, 1) / 10000) * 10000) AS amount
          FROM ranked
        )
        UPDATE "ProductVariant" v
        SET "salePrice" = priced.amount,
            "originalPrice" = LEAST(50000000, CEIL(priced.amount * 1.10 / 10000) * 10000),
            "updatedAt" = NOW()
        FROM priced WHERE v.id = priced.id
      `;
      console.log(JSON.stringify({ category, updated, minimum, maximum }));
    }
  } finally { await prisma.$disconnect(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
