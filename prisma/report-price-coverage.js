const { PrismaClient } = require('@prisma/client');

async function main() {
  const prisma = new PrismaClient();
  try {
    const [products, variants, offers] = await Promise.all([
      prisma.$queryRaw`
        SELECT COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE "isActive")::int AS active,
          COUNT(*) FILTER (WHERE NOT "isActive")::int AS inactive
        FROM "Product" p
      `,
      prisma.$queryRaw`
        SELECT COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE "isActive")::int AS active,
          COUNT(*) FILTER (WHERE "salePrice" IS NULL OR "salePrice" <= 0)::int AS missing_sale_price,
          COUNT(*) FILTER (WHERE "isActive" AND "salePrice" > 0)::int AS active_with_price,
          COUNT(DISTINCT "productId")::int AS products_with_variants
        FROM "ProductVariant"
      `,
      prisma.$queryRaw`
        SELECT COUNT(*)::int AS total,
          COUNT(DISTINCT LOWER("productName"))::int AS distinct_product_names,
          COUNT(*) FILTER (WHERE "region" = 'TOAN_QUOC')::int AS without_province,
          COUNT(*) FILTER (WHERE "region" <> 'TOAN_QUOC')::int AS with_province
        FROM "ExternalOffer" WHERE "isActive"
      `,
    ]);
    console.log(JSON.stringify({ products: products[0], variants: variants[0], externalOffers: offers[0] }, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
