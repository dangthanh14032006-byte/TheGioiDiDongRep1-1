/**
 * Export 20,000 sample products from Supabase PostgreSQL (read-only),
 * stratified evenly: 4,000 per category across all 5 categories,
 * prioritizing curated/clean rows first.
 * Outputs:
 *  - data/sample-20000-products.csv (UTF-8 BOM for Excel)
 *  - data/sample-20000-products.summary.json
 */
import { writeFile } from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const CATEGORIES = ['dien-thoai', 'laptop', 'tablet', 'smartwatch', 'phu-kien'];
const PER_CAT = 4000;

const csvEscape = (v) => {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

try {
  const allRows = [];
  const byCategory = {};
  const byBrand = {};
  let minPrice = Infinity;
  let maxPrice = 0;

  for (const catSlug of CATEGORIES) {
    const rows = await prisma.$queryRaw`
      SELECT
        p.id,
        c.name AS category_name,
        c.slug AS category_slug,
        b.name AS brand_name,
        p.name AS product_name,
        p.slug AS product_slug,
        v.storage,
        v."colorName" AS color_name,
        v."salePrice"::bigint AS sale_price,
        v."originalPrice"::bigint AS original_price,
        v."stockQuantity" AS stock_qty
      FROM "Product" p
      JOIN "Category" c ON c.id = p."categoryId"
      JOIN "Brand" b ON b.id = p."brandId"
      LEFT JOIN LATERAL (
        SELECT storage, "colorName", "salePrice", "originalPrice", "stockQuantity"
        FROM "ProductVariant" pv
        WHERE pv."productId" = p.id AND pv."isActive" = true AND pv."salePrice" > 0
        ORDER BY pv."salePrice" ASC
        LIMIT 1
      ) v ON true
      WHERE p."isActive" = true
        AND c.slug = ${catSlug}
        AND p.id NOT LIKE 'tgdd-prod-%'
        AND v."salePrice" IS NOT NULL
      ORDER BY
        CASE WHEN p.id NOT LIKE 'kiki-100k-%' AND p.id NOT LIKE 'import-5000-%' THEN 0 ELSE 1 END ASC,
        CASE WHEN p.name NOT ILIKE '%Phiên bản%' THEN 0 ELSE 1 END ASC,
        p.id ASC
      LIMIT ${PER_CAT}
    `;
    byCategory[catSlug] = rows.length;
    for (const r of rows) {
      const price = Number(r.sale_price || 0);
      if (price > 0 && price < minPrice) minPrice = price;
      if (price > maxPrice) maxPrice = price;
      byBrand[r.brand_name] = (byBrand[r.brand_name] || 0) + 1;
      allRows.push(r);
    }
    process.stdout.write(`Fetched ${catSlug}: ${rows.length} rows\n`);
  }

  const header = [
    'ID', 'Danh muc', 'Slug danh muc', 'Hang', 'Ten san pham', 'Slug',
    'Dung luong', 'Mau sac', 'Gia ban (VND)', 'Gia goc (VND)', 'So luong ghi nhan',
  ];
  const lines = [
    header.map(csvEscape).join(','),
    ...allRows.map((r) => [
      r.id, r.category_name, r.category_slug, r.brand_name, r.product_name, r.product_slug,
      r.storage || '', r.color_name || '', Number(r.sale_price || 0), Number(r.original_price || 0),
      Number(r.stock_qty || 0),
    ].map(csvEscape).join(',')),
  ];

  await writeFile('data/sample-20000-products.csv', '\uFEFF' + lines.join('\r\n') + '\r\n', 'utf8');
  const summary = {
    exportedAt: new Date().toISOString(),
    totalRows: allRows.length,
    stratifiedTargetPerCategory: PER_CAT,
    byCategory,
    distinctBrands: Object.keys(byBrand).length,
    topBrands: Object.entries(byBrand).sort((a, b) => b[1] - a[1]).slice(0, 12),
    minPriceVnd: Number.isFinite(minPrice) ? minPrice : 0,
    maxPriceVnd: maxPrice,
    source: 'Supabase PostgreSQL (isProjectData=true, read-only export)',
    outputFile: 'data/sample-20000-products.csv',
  };
  await writeFile('data/sample-20000-products.summary.json', JSON.stringify(summary, null, 2), 'utf8');
  console.log(JSON.stringify(summary, null, 2));
} finally {
  await prisma.$disconnect();
}
