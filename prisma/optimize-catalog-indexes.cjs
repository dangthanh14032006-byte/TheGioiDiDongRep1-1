const { PrismaClient } = require('@prisma/client');

async function main() {
  const db = new PrismaClient();
  try {
    const statements = [
      'CREATE INDEX IF NOT EXISTS "Product_categoryId_brandId_idx" ON "Product" ("categoryId", "brandId")',
      'CREATE INDEX IF NOT EXISTS "ProductVariant_salePrice_productId_idx" ON "ProductVariant" ("salePrice", "productId")',
      'CREATE INDEX IF NOT EXISTS "ProductVariant_active_product_price_idx" ON "ProductVariant" ("productId", "salePrice") WHERE "isActive" = true',
      'CREATE EXTENSION IF NOT EXISTS pg_trgm',
      'CREATE INDEX IF NOT EXISTS "Product_name_trgm_idx" ON "Product" USING gin (name gin_trgm_ops)',
      'CREATE INDEX IF NOT EXISTS "Product_name_fts_idx" ON "Product" USING gin (to_tsvector(\'simple\', name))',
    ];
    for (const statement of statements) {
      await db.$executeRawUnsafe(statement);
      console.log(`OK: ${statement.split(' ON ')[0]}`);
    }
  } finally { await db.$disconnect(); }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
