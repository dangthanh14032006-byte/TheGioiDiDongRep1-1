// Prices transcribed from dated price tables published by The Gioi Di Dong.
// Keep these as external offers: they are not KikiMobile selling prices or stock.
const { PrismaClient } = require('@prisma/client');
const { randomUUID } = require('node:crypto');
const prisma = new PrismaClient();

const sources = [
  {
    url: 'https://www.thegioididong.com/dtdd-apple-iphone-17-series',
    priceAsOf: '2026-12-11T00:00:00+07:00',
    rows: [
      ['iPhone 17e 256GB', 21990000], ['iPhone 17e 512GB', 26990000],
      ['iPhone 17 256GB', 28990000], ['iPhone 17 512GB', 33990000],
      ['iPhone 17 Pro 256GB', 31990000], ['iPhone 17 Pro 512GB', 38490000],
      ['iPhone 17 Pro 1TB', 43990000], ['iPhone 17 Pro Max 256GB', 33990000],
      ['iPhone 17 Pro Max 1TB', 47990000], ['iPhone 17 Pro Max 2TB', 60990000],
    ],
  },
  {
    url: 'https://www.thegioididong.com/dtdd-apple-iphone-16-series',
    priceAsOf: '2026-12-11T00:00:00+07:00',
    rows: [
      ['iPhone 16 128GB', 24990000], ['iPhone 16 256GB', 24990000],
      ['iPhone 16 Plus 128GB', 24990000], ['iPhone 16 Plus 256GB', 27990000],
      ['iPhone 16 Pro 128GB', 25590000], ['iPhone 16 Pro 256GB', 30990000],
      ['iPhone 16 Pro 1TB', 42990000], ['iPhone 16 Pro Max 256GB', 33990000],
      ['iPhone 16 Pro Max 512GB', 39990000], ['iPhone 16e 128GB', 15990000],
      ['iPhone 16e 256GB', 16190000], ['iPhone 16e 512GB', 19990000],
    ],
  },
];

async function main() {
  let count = 0;
  for (const source of sources) for (const [productName, price] of source.rows) {
    const sourceKey = `tgdd-${productName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const data = {
      source: 'THE_GIOI_DI_DONG', sourceUrl: source.url,
      productName, categorySlug: 'dien-thoai', brandName: 'Apple',
      variantName: productName.split(' ').at(-1), price,
      region: 'TOAN_QUOC', priceAsOf: new Date(source.priceAsOf), isActive: true,
    };
    await prisma.$executeRaw`
      INSERT INTO "ExternalOffer" ("id", "source", "sourceKey", "sourceUrl", "productName", "categorySlug", "brandName", "variantName", "price", "region", "priceAsOf", "isActive", "updatedAt")
      VALUES (${randomUUID()}, ${data.source}, ${sourceKey}, ${data.sourceUrl}, ${data.productName}, ${data.categorySlug}, ${data.brandName}, ${data.variantName}, ${data.price}, ${data.region}, ${data.priceAsOf}, true, NOW())
      ON CONFLICT ("sourceKey") DO UPDATE SET
        "sourceUrl" = EXCLUDED."sourceUrl", "price" = EXCLUDED."price", "priceAsOf" = EXCLUDED."priceAsOf", "updatedAt" = NOW()
    `;
    count++;
  }
  console.log(JSON.stringify({ source: 'THE_GIOI_DI_DONG', imported: count, priceAsOf: '2026-12-11' }));
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
