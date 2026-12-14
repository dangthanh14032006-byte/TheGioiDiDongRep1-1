// Import a user-supplied product export as explicitly simulated catalog data.
// Usage: node prisma/import-simulated-product-export.cjs path/to/export.json
const fs = require('node:fs');
const crypto = require('node:crypto');
const { PrismaClient } = require('@prisma/client');

const db = new PrismaClient();
const sourcePath = process.argv[2];
const PREFIX = 'import-5000-';

function hash(value) {
  return crypto.createHash('sha256').update(value).digest('hex').slice(0, 20);
}

function slug(value) {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function chunks(rows, size) {
  const batches = [];
  for (let index = 0; index < rows.length; index += size) batches.push(rows.slice(index, index + size));
  return batches;
}

function prepare(rows) {
  if (!Array.isArray(rows) || rows.length !== 5000) throw new Error('File phải có đúng 5.000 dòng JSON.');
  const products = new Map();
  const variants = [];
  const names = new Set();
  const categories = new Map();
  const brands = new Map();
  for (const row of rows) {
    if (!row || typeof row.name !== 'string' || typeof row.brand !== 'string' || typeof row.categorySlug !== 'string'
      || typeof row.category !== 'string' || typeof row.origin !== 'string'
      || !Number.isInteger(row.salePrice) || row.salePrice < 100000 || row.salePrice > 50000000
      || !Number.isInteger(row.originalPrice) || row.originalPrice < row.salePrice) throw new Error('Có dòng thiếu trường hoặc giá không hợp lệ.');
    if (!['dien-thoai', 'laptop', 'tablet', 'phu-kien', 'smartwatch'].includes(row.categorySlug)) throw new Error(`Danh mục không hợp lệ: ${row.categorySlug}`);
    const separator = row.name.lastIndexOf(' - ');
    if (separator < 1) throw new Error(`Thiếu màu ở tên: ${row.name}`);
    const baseName = row.name.slice(0, separator).trim();
    const color = row.name.slice(separator + 3).trim();
    const brandSlug = slug(row.brand);
    const uniqueName = `${row.categorySlug}|${brandSlug}|${row.name}`;
    if (names.has(uniqueName)) throw new Error(`Trùng tên biến thể: ${row.name}`);
    names.add(uniqueName);
    categories.set(row.categorySlug, row.category);
    brands.set(brandSlug, row.brand);
    const modelKey = `${row.categorySlug}|${brandSlug}|${baseName}`;
    const productId = `${PREFIX}${hash(modelKey)}`;
    const productSlug = `${PREFIX}${slug(baseName).slice(0, 65)}-${hash(modelKey).slice(0, 10)}`;
    const storage = baseName.match(/\b\d+\s*(?:GB|TB)\b/gi)?.at(-1)?.replace(/\s+/g, '') || 'Theo mẫu';
    if (!products.has(modelKey)) products.set(modelKey, {
      id: productId, name: `[Dữ liệu mẫu] ${baseName}`, slug: productSlug,
      categorySlug: row.categorySlug, brandSlug,
      thumbnail: '/demo-product.svg', images: ['/demo-product.svg'],
      description: 'Dữ liệu mô phỏng do người dùng cung cấp trong export-5000-products.json; giá chưa có nguồn xác minh, không xác nhận hàng đang bán.',
      highlights: ['Dữ liệu mô phỏng cho đồ án'],
      specs: { origin: row.origin, storage }, warrantyMonths: 0,
      isFeatured: false, isActive: false,
    });
    variants.push({
      id: `${PREFIX}v-${hash(uniqueName)}`, productId,
      sku: `IMP5000-${hash(uniqueName).toUpperCase()}`,
      colorName: color, colorCode: '#888888', storage,
      originalPrice: row.originalPrice, salePrice: row.salePrice,
      image: '/demo-product.svg', stockQuantity: 0, isActive: false,
    });
  }
  return { products: [...products.values()], variants, categories, brands };
}

async function main() {
  if (!sourcePath) throw new Error('Cần đường dẫn file JSON.');
  const prepared = prepare(JSON.parse(fs.readFileSync(sourcePath, 'utf8')));
  if (process.argv.includes('--dry-run')) {
    console.log(JSON.stringify({ sourceRows: prepared.variants.length, models: prepared.products.length,
      categories: [...prepared.categories.keys()], brands: prepared.brands.size }));
    return;
  }
  const categoryIds = new Map();
  const brandIds = new Map();
  for (const [categorySlug, name] of prepared.categories) {
    const row = await db.category.upsert({ where: { slug: categorySlug }, update: {}, create: { slug: categorySlug, name, order: 20 } });
    categoryIds.set(categorySlug, row.id);
  }
  for (const [brandSlug, name] of prepared.brands) {
    const row = await db.brand.upsert({ where: { slug: brandSlug }, update: {}, create: { slug: brandSlug, name } });
    brandIds.set(brandSlug, row.id);
  }
  let addedProducts = 0;
  let addedVariants = 0;
  for (const batch of chunks(prepared.products, 250)) {
    addedProducts += (await db.product.createMany({
      data: batch.map(({ categorySlug, brandSlug, ...product }) => ({
        ...product, categoryId: categoryIds.get(categorySlug), brandId: brandIds.get(brandSlug),
      })), skipDuplicates: true,
    })).count;
  }
  for (const batch of chunks(prepared.variants, 250)) {
    addedVariants += (await db.productVariant.createMany({ data: batch, skipDuplicates: true })).count;
  }
  const [totalProducts, totalVariants] = await Promise.all([
    db.product.count({ where: { id: { startsWith: PREFIX } } }),
    db.productVariant.count({ where: { sku: { startsWith: 'IMP5000-' } } }),
  ]);
  if (totalProducts !== prepared.products.length || totalVariants !== prepared.variants.length)
    throw new Error(`Nhập chưa đủ: ${totalProducts}/${prepared.products.length} mẫu, ${totalVariants}/${prepared.variants.length} biến thể.`);
  console.log(JSON.stringify({ sourceRows: prepared.variants.length, models: prepared.products.length, addedProducts, addedVariants, totalProducts, totalVariants }));
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(() => db.$disconnect());
