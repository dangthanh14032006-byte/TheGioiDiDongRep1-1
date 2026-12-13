const { PrismaClient } = require('@prisma/client');

async function main() {
  const prisma = new PrismaClient();
  try {
    const counts = await prisma.$queryRaw`
      SELECT "source", "categorySlug", "region", COUNT(*)::int AS "count"
      FROM "ExternalOffer"
      WHERE "isActive" = true
      GROUP BY "source", "categorySlug", "region"
      ORDER BY "source", "categorySlug", "region"
    `;
    console.log(JSON.stringify(counts, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
