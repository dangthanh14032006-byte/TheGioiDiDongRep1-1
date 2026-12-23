import { PrismaClient } from '@prisma/client';
import { mkdir, writeFile } from 'node:fs/promises';

const prisma = new PrismaClient();
const output = process.argv[2] || 'reports/chatbot-database-audit-current.json';
const tables = [
  'User', 'Category', 'Brand', 'Product', 'ProductVariant', 'ExternalOffer',
  'ReferenceProduct', 'DemoRecord', 'InventoryIMEI', 'Order', 'OrderItem',
  'FlashSale', 'FlashSaleItem', 'InstallmentRequest', 'StoreBranch',
  'ProductReview', 'RegionalPromotion', 'SupportTicket',
];
const existing = new Set((await prisma.$queryRaw`
  SELECT tablename FROM pg_tables WHERE schemaname = 'public'
`).map((row) => row.tablename));
const count = async (table) => {
  if (!existing.has(table)) return [table, null];
  const rows = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS count FROM "${table}"`);
  return [table, rows[0].count];
};

try {
  const [tableCounts, orders, reviews, branches, promotions, externalOffers,
    references, demos, tickets, installments, users, flashSales, searchIndexes, extensions] = await Promise.all([
    Promise.all(tables.map(count)),
    prisma.$queryRaw`SELECT "orderStatus"::text AS status, "paymentStatus"::text AS payment, COUNT(*)::int AS count FROM "Order" GROUP BY 1, 2 ORDER BY count DESC`,
    prisma.$queryRaw`SELECT rating, "verifiedPurchase", COUNT(*)::int AS count FROM "ProductReview" GROUP BY 1, 2 ORDER BY rating`,
    prisma.$queryRaw`SELECT region, COUNT(*)::int AS total, COUNT(*) FILTER (WHERE "isActive")::int AS active FROM "StoreBranch" GROUP BY region ORDER BY region`,
    prisma.$queryRaw`SELECT region, COUNT(*)::int AS total, COUNT(*) FILTER (WHERE "isActive")::int AS active FROM "RegionalPromotion" GROUP BY region ORDER BY region`,
    prisma.$queryRaw`SELECT source, COUNT(*)::int AS total, COUNT(*) FILTER (WHERE "isActive")::int AS active, MAX("priceAsOf") AS latest_price_date FROM "ExternalOffer" GROUP BY source ORDER BY total DESC`,
    prisma.$queryRaw`SELECT COUNT(*) FILTER (WHERE "isActive")::int AS active, MAX("checkedAt") AS latest_checked_at FROM "ReferenceProduct"`,
    existing.has('DemoRecord')
      ? prisma.$queryRaw`SELECT kind, "sourceName", COUNT(*)::int AS count FROM "DemoRecord" GROUP BY kind, "sourceName" ORDER BY count DESC`
      : [],
    prisma.$queryRaw`SELECT status, "assignedTeam", COUNT(*)::int AS count FROM "SupportTicket" GROUP BY status, "assignedTeam" ORDER BY count DESC`,
    prisma.$queryRaw`SELECT status, COUNT(*)::int AS count FROM "InstallmentRequest" GROUP BY status ORDER BY count DESC`,
    prisma.$queryRaw`SELECT role::text AS role, COUNT(*)::int AS count FROM "User" GROUP BY role ORDER BY count DESC`,
    prisma.$queryRaw`SELECT COUNT(*) FILTER (WHERE "isActive")::int AS active, COUNT(*) FILTER (WHERE "isActive" AND now() BETWEEN "startTime" AND "endTime")::int AS live_now FROM "FlashSale"`,
    prisma.$queryRaw`SELECT tablename, indexname FROM pg_indexes WHERE schemaname = 'public'
      AND indexname IN ('Product_name_trgm_idx', 'Product_name_fts_idx', 'ProductVariant_salePrice_productId_idx', 'ProductVariant_active_product_price_idx') ORDER BY indexname`,
    prisma.$queryRaw`SELECT extname FROM pg_extension WHERE extname IN ('pg_trgm', 'vector') ORDER BY extname`,
  ]);
  const result = {
    auditedAt: new Date().toISOString(),
    note: 'Read-only aggregate audit; no personal details or credentials are exported. A null table count means the Prisma model is not present in this database.',
    tableCounts: Object.fromEntries(tableCounts), orders, reviews, branches,
    promotions, externalOffers, references: references[0], demos, tickets,
    installments, users, flashSales: flashSales[0], searchIndexes, extensions,
  };
  await mkdir('reports', { recursive: true });
  await writeFile(output, JSON.stringify(result, null, 2), 'utf8');
  process.stdout.write(JSON.stringify({ output, ...result }, null, 2) + '\n');
} finally {
  await prisma.$disconnect();
}
