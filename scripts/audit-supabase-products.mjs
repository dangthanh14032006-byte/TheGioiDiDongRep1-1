import { PrismaClient } from '@prisma/client';
import { mkdir, writeFile } from 'node:fs/promises';

const prisma = new PrismaClient();
const output = process.argv[2] || 'reports/supabase-products-audit.json';
const query = (statement) => prisma.$queryRawUnsafe(statement);

try {
  const [productStatus, provenance, categories, brands, variants, imeis, origin, specs, nameQuality,
    variantGroups, imeiGroups, duplicateBrandNames] = await Promise.all([
    query(`SELECT COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE "isActive")::int AS active,
      COUNT(*) FILTER (WHERE NOT "isActive")::int AS inactive,
      COUNT(*) FILTER (WHERE BTRIM(name) = '')::int AS empty_name,
      COUNT(*) FILTER (WHERE BTRIM(description) = '')::int AS empty_description,
      COUNT(*) FILTER (WHERE BTRIM(slug) = '')::int AS empty_slug
      FROM "Product"`),
    query(`SELECT CASE WHEN id LIKE 'kiki-100k-%' THEN 'kiki-100k'
        WHEN id LIKE 'import-5000-%' THEN 'import-5000'
        WHEN id LIKE 'tgdd-prod-%' THEN 'tgdd-prod'
        WHEN name LIKE '[Dữ liệu mẫu]%' THEN 'named-demo'
        ELSE 'other' END AS data_group,
      COUNT(*)::int AS products,
      COUNT(*) FILTER (WHERE "isActive")::int AS active,
      COUNT(*) FILTER (WHERE specs->>'isProjectData' = 'true')::int AS project_flag,
      COUNT(*) FILTER (WHERE specs->>'dataStatus' = 'Dữ liệu đồ án')::int AS project_status,
      COUNT(*) FILTER (WHERE description LIKE '[Dữ liệu đồ án]%')::int AS project_description,
      COUNT(*) FILTER (WHERE NULLIF(BTRIM(specs->>'source'), '') IS NOT NULL)::int AS source_text,
      COUNT(*) FILTER (WHERE (specs->>'sourceUrl') ~ '^https://')::int AS source_url
      FROM "Product" GROUP BY 1 ORDER BY products DESC`),
    query(`SELECT c.slug, c.name,
      COUNT(p.id)::int AS products,
      COUNT(p.id) FILTER (WHERE p."isActive")::int AS active
      FROM "Category" c LEFT JOIN "Product" p ON p."categoryId" = c.id
      GROUP BY c.id, c.slug, c.name ORDER BY products DESC`),
    query(`SELECT b.slug, b.name, COUNT(p.id)::int AS products
      FROM "Brand" b LEFT JOIN "Product" p ON p."brandId" = b.id
      GROUP BY b.id, b.slug, b.name ORDER BY products DESC LIMIT 30`),
    query(`SELECT COUNT(*)::int AS total,
      COUNT(DISTINCT "productId")::int AS products_with_variant,
      COUNT(*) FILTER (WHERE "isActive")::int AS active,
      COUNT(*) FILTER (WHERE "salePrice" <= 0)::int AS zero_or_negative_price,
      COUNT(*) FILTER (WHERE "salePrice" > 0 AND "salePrice" < 100000)::int AS below_100k,
      COUNT(*) FILTER (WHERE "salePrice" > 50000000)::int AS above_50m,
      COUNT(*) FILTER (WHERE "originalPrice" < "salePrice")::int AS original_below_sale,
      COUNT(*) FILTER (WHERE "stockQuantity" > 0)::int AS positive_stock_rows,
      COALESCE(SUM("stockQuantity"), 0)::bigint AS recorded_stock_sum,
      COUNT(*) FILTER (WHERE BTRIM("colorName") = '')::int AS empty_color,
      COUNT(*) FILTER (WHERE BTRIM(storage) = '')::int AS empty_storage,
      MIN("salePrice")::text AS min_price, MAX("salePrice")::text AS max_price
      FROM "ProductVariant"`),
    query(`SELECT status::text AS status, COUNT(*)::int AS imeis
      FROM "InventoryIMEI" GROUP BY status ORDER BY imeis DESC`),
    query(`SELECT COUNT(*) FILTER (WHERE NULLIF(BTRIM(specs->>'origin'), '') IS NOT NULL)::int AS legacy_origin,
      COUNT(*) FILTER (WHERE NULLIF(BTRIM(specs->>'manufacturingCountry'), '') IS NOT NULL)::int AS manufacturing_country,
      COUNT(*) FILTER (WHERE (specs->>'manufacturingSourceUrl') ~ '^https://')::int AS manufacturing_source_url,
      COUNT(*) FILTER (WHERE NULLIF(BTRIM(specs->>'manufacturingCountry'), '') IS NOT NULL
        AND (specs->>'manufacturingSourceUrl') ~ '^https://')::int AS verified_manufacturing_pair
      FROM "Product"`),
    query(`SELECT COUNT(*) FILTER (WHERE NULLIF(BTRIM(specs->>'screen'), '') IS NOT NULL)::int AS screen,
      COUNT(*) FILTER (WHERE NULLIF(BTRIM(specs->>'battery'), '') IS NOT NULL)::int AS battery,
      COUNT(*) FILTER (WHERE NULLIF(BTRIM(specs->>'ram'), '') IS NOT NULL)::int AS ram,
      COUNT(*) FILTER (WHERE NULLIF(BTRIM(COALESCE(specs->>'cpu', specs->>'chip')), '') IS NOT NULL)::int AS cpu_or_chip,
      COUNT(*) FILTER (WHERE NULLIF(BTRIM(COALESCE(specs->>'rearCamera', specs->>'camera')), '') IS NOT NULL)::int AS camera,
      COUNT(*) FILTER (WHERE NULLIF(BTRIM(specs->>'charging'), '') IS NOT NULL)::int AS charging,
      COUNT(*) FILTER (WHERE NULLIF(BTRIM(specs->>'heartRate'), '') IS NOT NULL)::int AS heart_rate,
      COUNT(*) FILTER (WHERE NULLIF(BTRIM(specs->>'waterResistance'), '') IS NOT NULL)::int AS water_resistance
      FROM "Product"`),
    query(`SELECT COUNT(*) FILTER (WHERE p.name ILIKE b.name || ' ' || b.name || ' %')::int AS repeated_brand_prefix
      FROM "Product" p JOIN "Brand" b ON b.id = p."brandId"`),
    query(`SELECT CASE WHEN p.id LIKE 'kiki-100k-%' THEN 'kiki-100k'
        WHEN p.id LIKE 'tgdd-prod-%' THEN 'tgdd-prod' ELSE 'other' END AS data_group,
      COUNT(*)::int AS variants,
      COALESCE(SUM(v."stockQuantity"), 0)::bigint AS recorded_stock_sum
      FROM "ProductVariant" v JOIN "Product" p ON p.id = v."productId"
      GROUP BY 1 ORDER BY variants DESC`),
    query(`SELECT CASE WHEN p.id LIKE 'kiki-100k-%' THEN 'kiki-100k'
        WHEN p.id LIKE 'tgdd-prod-%' THEN 'tgdd-prod' ELSE 'other' END AS data_group,
      COUNT(*) FILTER (WHERE i.status = 'IN_STOCK')::int AS in_stock_imeis,
      COUNT(*) FILTER (WHERE i.status = 'SOLD')::int AS sold_imeis
      FROM "InventoryIMEI" i JOIN "ProductVariant" v ON v.id = i."variantId"
      JOIN "Product" p ON p.id = v."productId" GROUP BY 1 ORDER BY in_stock_imeis DESC`),
    query(`SELECT p.id, p.name, b.name AS brand, c.slug AS category
      FROM "Product" p JOIN "Brand" b ON b.id = p."brandId"
      JOIN "Category" c ON c.id = p."categoryId"
      WHERE p.name ILIKE b.name || ' ' || b.name || ' %'
      ORDER BY p.id LIMIT 12`),
  ]);

  const result = {
    auditedAt: new Date().toISOString(),
    note: 'Read-only audit. A recorded stockQuantity is not proof of a physical IMEI in stock. Legacy origin is not a verified assembly country.',
    productStatus: productStatus[0], provenance, categories, brands,
    variants: variants[0], imeis, origin: origin[0], specs: specs[0],
    nameQuality: nameQuality[0], variantGroups, imeiGroups,
    duplicateBrandNames,
  };
  await mkdir('reports', { recursive: true });
  await writeFile(output, JSON.stringify(result, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2), 'utf8');
  process.stdout.write(JSON.stringify({ output, products: result.productStatus.total,
    groups: provenance, variants: result.variants, origin: result.origin, imeis },
  (_, value) => typeof value === 'bigint' ? value.toString() : value, 2) + '\n');
} finally {
  await prisma.$disconnect();
}
