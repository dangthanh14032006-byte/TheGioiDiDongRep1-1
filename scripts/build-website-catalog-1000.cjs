/** Chọn 200 sản phẩm mỗi nhóm từ Supabase, rải đều theo giá đang lưu.
 * Chạy lại khi muốn đổi tập 1.000 mẫu hiển thị trên website.
 */
const fs = require('node:fs');
const path = require('node:path');
const { PrismaClient } = require('@prisma/client');

const db = new PrismaClient();
const categories = ['dien-thoai', 'laptop', 'tablet', 'phu-kien', 'smartwatch'];

async function main() {
  const rows = await db.$queryRawUnsafe(`
    WITH prices AS (
      SELECT p.id, p.slug, p.name, c.slug AS category, b.name AS brand,
        MIN(v."salePrice") AS price,
        CASE WHEN p.name LIKE '[Dữ liệu mẫu]%' OR p.id LIKE 'kiki-100k-%'
          OR p.id LIKE 'import-5000-%' THEN 1 ELSE 0 END AS simulated
      FROM "Product" p
      JOIN "Category" c ON c.id = p."categoryId"
      JOIN "Brand" b ON b.id = p."brandId"
      JOIN "ProductVariant" v ON v."productId" = p.id
      WHERE p."isActive" = true AND v."isActive" = true
        AND v."salePrice" > 0 AND v."salePrice" <= 50000000
        AND p.id NOT LIKE 'tgdd-prod-%'
        AND c.slug IN ('dien-thoai', 'laptop', 'tablet', 'phu-kien', 'smartwatch')
      GROUP BY p.id, c.slug, b.name
    ), bands AS (
      SELECT *, NTILE(200) OVER (PARTITION BY category ORDER BY price, id) AS band
      FROM prices
    ), selected AS (
      SELECT *, ROW_NUMBER() OVER (PARTITION BY category, band
        ORDER BY CASE WHEN band = 200 THEN -price ELSE 0 END, simulated, price, id) AS position
      FROM bands
    )
    SELECT id, slug, name, category, brand, price, simulated
    FROM selected WHERE position = 1 ORDER BY category, band
  `);
  const items = rows.map((row) => ({ id: row.id, slug: row.slug, name: row.name,
    category: row.category, brand: row.brand, selectedPrice: Number(row.price), simulated: Boolean(row.simulated) }));
  const counts = Object.fromEntries(categories.map((category) => [category, items.filter((item) => item.category === category).length]));
  if (items.length !== 1000 || categories.some((category) => counts[category] !== 200)
    || new Set(items.map((item) => item.id)).size !== 1000
    || new Set(items.map((item) => item.name)).size !== 1000
    || new Set(items.map((item) => item.slug)).size !== 1000
    || items.some((item) => item.selectedPrice <= 0 || item.selectedPrice > 50000000
      || !/^[a-z0-9-]{1,120}$/.test(item.slug))) {
    throw new Error(`Danh mục chưa đủ 1.000 mẫu hợp lệ: ${JSON.stringify(counts)}`);
  }
  const output = path.join(__dirname, '..', 'src', 'data', 'website-catalog-1000.json');
  const lines = items.map((item) => `    ${JSON.stringify(item)}`).join(',\n');
  fs.writeFileSync(output, `{\n  "source": "Supabase Product/ProductVariant",\n  "selection": "200 mẫu mỗi nhóm, rải theo giá 0–50 triệu",\n  "items": [\n${lines}\n  ]\n}\n`);
  console.log(`Đã chọn ${items.length} sản phẩm: ${JSON.stringify(counts)}`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
