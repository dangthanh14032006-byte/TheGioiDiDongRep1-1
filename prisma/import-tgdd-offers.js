// Import verified TGDD offers from a JSON file. Province IDs match src/data/provinces.ts.
// Usage: node prisma/import-tgdd-offers.js path/to/offers.json
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { PrismaClient } = require('@prisma/client');
const { z } = require('zod');
const provincesSource = fs.readFileSync(path.join(__dirname, '../src/data/provinces.ts'), 'utf8');
const provinceIds = new Set(Array.from(provincesSource.matchAll(/\{ id: '([^']+)', name:/g), (match) => match[1]));
const sourceDomains = { THE_GIOI_DI_DONG: 'www.thegioididong.com', CELLPHONES: 'cellphones.com.vn', FPT_SHOP: 'fptshop.com.vn' };

function slug(value) {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const rowSchema = z.object({
  source: z.enum(['THE_GIOI_DI_DONG', 'CELLPHONES', 'FPT_SHOP']).default('THE_GIOI_DI_DONG'),
  productName: z.string().min(3).max(200),
  categorySlug: z.enum(['dien-thoai', 'laptop', 'tablet', 'phu-kien', 'smartwatch']),
  brandName: z.string().min(2).max(80),
  variantName: z.string().max(100).optional(),
  price: z.number().int().positive(),
  originalPrice: z.number().int().positive().optional(),
  promotionText: z.string().max(1000).optional(),
  region: z.string().refine((value) => value === 'TOAN_QUOC' || provinceIds.has(value), 'Mã tỉnh/thành không có trong src/data/provinces.ts'),
  priceAsOf: z.string().datetime({ offset: true }),
  sourceUrl: z.string().url(),
}).refine((row) => new URL(row.sourceUrl).hostname === sourceDomains[row.source], 'Tên miền nguồn không khớp nhà bán lẻ');

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error('Cần đường dẫn file JSON. Xem prisma/tgdd-offers.example.json.');
  const rows = z.array(rowSchema).min(1).parse(JSON.parse(fs.readFileSync(file, 'utf8')));
  const prisma = new PrismaClient();
  try {
    for (const row of rows) {
      const sourceKey = `${row.source === 'THE_GIOI_DI_DONG' ? 'tgdd' : row.source.toLowerCase()}-${row.region}-${row.categorySlug}-${slug(row.productName)}`;
      await prisma.$executeRaw`
        INSERT INTO "ExternalOffer" ("id", "source", "sourceKey", "sourceUrl", "productName", "categorySlug", "brandName", "variantName", "price", "originalPrice", "promotionText", "region", "priceAsOf", "isActive", "updatedAt")
        VALUES (${randomUUID()}, ${row.source}, ${sourceKey}, ${row.sourceUrl}, ${row.productName}, ${row.categorySlug}, ${row.brandName}, ${row.variantName || null}, ${row.price}, ${row.originalPrice || null}, ${row.promotionText || null}, ${row.region}, ${new Date(row.priceAsOf)}, true, NOW())
        ON CONFLICT ("sourceKey") DO UPDATE SET
          "sourceUrl" = EXCLUDED."sourceUrl", "price" = EXCLUDED."price",
          "originalPrice" = EXCLUDED."originalPrice", "promotionText" = EXCLUDED."promotionText",
          "priceAsOf" = EXCLUDED."priceAsOf", "updatedAt" = NOW()
      `;
    }
    console.log(JSON.stringify({ imported: rows.length, regions: [...new Set(rows.map((row) => row.region))] }));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
