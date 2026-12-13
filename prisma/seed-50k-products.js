// Populate the demo catalog to exactly 50,000 products, balanced across brands.
// Every generated product has one variant and one synthetic, valid-length IMEI.
// Generated rows are inactive so they cannot be mistaken for saleable inventory.
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const TARGET = 50000;
const BATCH_SIZE = 500;
const PREFIX = 'kiki-demo-50k';
const LOCATIONS = ['Kho Tổng Hà Nội', 'Kho TP.HCM', 'Kho Đà Nẵng', 'Kho Cần Thơ'];

function imeiFor(serial) {
  // TAC 990000 is reserved here for synthetic demo records; never use for real devices.
  const first14 = `990000${String(serial).padStart(8, '0')}`;
  let sum = 0;
  for (let i = 0; i < first14.length; i++) {
    let digit = Number(first14[i]);
    if (i % 2 === 1) digit *= 2;
    sum += digit > 9 ? digit - 9 : digit;
  }
  return `${first14}${(10 - (sum % 10)) % 10}`;
}

async function insertBatch(brand, template, categoryId, start, end, brandIndex) {
  const products = [];
  const variants = [];
  const imeis = [];
  for (let n = start; n <= end; n++) {
    const key = `${PREFIX}-${brand.slug}-${n}`;
    const productId = `${key}-p`;
    const variantId = `${key}-v`;
    const serial = brandIndex * 100000 + n;
    products.push({
      id: productId,
      name: `[Dữ liệu mẫu] ${template.name} #${n}`,
      slug: key,
      categoryId,
      brandId: brand.id,
      thumbnail: template.thumbnail,
      images: template.images,
      description: 'Sản phẩm giả lập để kiểm tra tải và cấu trúc dữ liệu. Không dùng để bán hàng.',
      highlights: ['Dữ liệu mẫu'],
      specs: template.specs,
      warrantyMonths: 0,
      isFeatured: false,
      isActive: false,
    });
    variants.push({
      id: variantId,
      productId,
      sku: `${PREFIX.toUpperCase()}-${brand.slug.toUpperCase()}-${n}`,
      colorName: 'Mẫu',
      colorCode: '#888888',
      storage: 'Mẫu',
      originalPrice: 0,
      salePrice: 0,
      stockQuantity: 0,
      isActive: false,
    });
    imeis.push({
      variantId,
      imei: imeiFor(serial),
      status: 'DEFECTIVE',
      storeLocation: LOCATIONS[(serial - 1) % LOCATIONS.length],
    });
  }
  // Each stage is retryable after interruption. Unique keys prevent duplicates.
  await prisma.product.createMany({ data: products, skipDuplicates: true });
  await prisma.productVariant.createMany({ data: variants, skipDuplicates: true });
  await prisma.inventoryIMEI.createMany({ data: imeis, skipDuplicates: true });
}

async function main() {
  const brands = await prisma.brand.findMany({ orderBy: { slug: 'asc' } });
  if (brands.length === 0) throw new Error('Chưa có Brand. Chạy seed hiện có trước.');
  const totalBefore = await prisma.product.count();
  if (totalBefore > TARGET) throw new Error(`Đã có ${totalBefore} sản phẩm, vượt mục tiêu ${TARGET}.`);

  const baseCounts = [];
  for (const brand of brands) {
    const current = await prisma.product.count({ where: { brandId: brand.id } });
    const generated = await prisma.product.count({
      where: { brandId: brand.id, slug: { startsWith: `${PREFIX}-${brand.slug}-` } },
    });
    baseCounts.push(current - generated);
  }
  const baseTotal = baseCounts.reduce((a, b) => a + b, 0);
  if (baseTotal > TARGET) throw new Error('Sản phẩm gốc đã vượt 50.000.');
  const desiredGenerated = TARGET - baseTotal;
  const perBrand = Math.floor(TARGET / brands.length);
  const extras = TARGET % brands.length;

  for (let b = 0; b < brands.length; b++) {
    const brand = brands[b];
    const targetForBrand = perBrand + (b < extras ? 1 : 0);
    const needed = targetForBrand - baseCounts[b];
    if (needed < 0) throw new Error(`${brand.slug} đã vượt mức phân bổ ${targetForBrand}.`);
    const template = await prisma.product.findFirst({
      where: { brandId: brand.id, NOT: { slug: { startsWith: PREFIX } } },
      select: { name: true, thumbnail: true, images: true, specs: true, categoryId: true },
    });
    if (!template && needed > 0) throw new Error(`Thiếu sản phẩm mẫu cho hãng ${brand.slug}.`);
    if (!template) continue;
    for (let start = 1; start <= needed; start += BATCH_SIZE) {
      const end = Math.min(start + BATCH_SIZE - 1, needed);
      await insertBatch(brand, template, template.categoryId, start, end, b);
      console.log(`${brand.slug}: ${end}/${needed}`);
    }
  }

  const [products, variants, imeis, generated, generatedVariants, generatedImeis] = await Promise.all([
    prisma.product.count(),
    prisma.productVariant.count(),
    prisma.inventoryIMEI.count(),
    prisma.product.count({ where: { slug: { startsWith: PREFIX } } }),
    prisma.productVariant.count({ where: { id: { startsWith: PREFIX } } }),
    prisma.inventoryIMEI.count({ where: { variantId: { startsWith: PREFIX } } }),
  ]);
  if (products !== TARGET || generated !== desiredGenerated ||
      generatedVariants !== desiredGenerated || generatedImeis !== desiredGenerated) {
    throw new Error(`Kiểm tra thất bại: Product=${products}, mẫu=${generated}, biến thể mẫu=${generatedVariants}, IMEI mẫu=${generatedImeis}.`);
  }
  console.log(JSON.stringify({ products, variants, imeis, generated, generatedVariants, generatedImeis, brands: brands.length }));
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
