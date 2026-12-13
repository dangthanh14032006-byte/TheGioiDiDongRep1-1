// Add 20,000 inactive demo products per non-phone category, evenly by brand.
// Re-runnable: deterministic IDs and unique slugs/SKUs make partial runs safe.
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const TARGET = 20000;
const BATCH_SIZE = 500;
const IMAGE = '/demo-product.svg';
const GROUPS = [
  { slug: 'laptop', name: 'Laptop', icon: 'Laptop', brands: ['Apple', 'ASUS', 'Dell', 'HP', 'Lenovo', 'Acer'], specs: { screen: 'Màn hình mẫu', cpu: 'CPU mẫu', ram: 'RAM mẫu', storage: 'SSD mẫu', rearCamera: 'Không áp dụng', frontCamera: 'Webcam mẫu', battery: 'Pin mẫu', sim: 'Không áp dụng', os: 'Hệ điều hành mẫu' } },
  { slug: 'tablet', name: 'Tablet', icon: 'Tablet', brands: ['Apple', 'Samsung', 'Xiaomi', 'Lenovo', 'Huawei', 'OPPO'], specs: { screen: 'Màn hình mẫu', cpu: 'Chip mẫu', ram: 'RAM mẫu', storage: 'Bộ nhớ mẫu', rearCamera: 'Camera mẫu', frontCamera: 'Camera mẫu', battery: 'Pin mẫu', sim: 'Wi-Fi/Cellular mẫu', os: 'Hệ điều hành mẫu' } },
  { slug: 'phu-kien', name: 'Phụ kiện', icon: 'Headphones', brands: ['Anker', 'Baseus', 'UGREEN', 'Logitech', 'JBL', 'Belkin'], specs: { screen: 'Không áp dụng', cpu: 'Không áp dụng', ram: 'Không áp dụng', storage: 'Không áp dụng', rearCamera: 'Không áp dụng', frontCamera: 'Không áp dụng', battery: 'Thông số mẫu', sim: 'Không áp dụng', os: 'Không áp dụng' } },
  { slug: 'smartwatch', name: 'Smartwatch', icon: 'Watch', brands: ['Apple', 'Samsung', 'Xiaomi', 'Garmin', 'Huawei', 'Amazfit'], specs: { screen: 'Màn hình mẫu', cpu: 'Chip mẫu', ram: 'Bộ nhớ mẫu', storage: 'Bộ nhớ mẫu', rearCamera: 'Không áp dụng', frontCamera: 'Không áp dụng', battery: 'Pin mẫu', sim: 'Bluetooth/LTE mẫu', os: 'Hệ điều hành mẫu' } },
];

function brandSlug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

async function insertBatch(group, categoryId, brand, start, end) {
  const products = [];
  const variants = [];
  for (let n = start; n <= end; n++) {
    const key = `kiki-demo-${group.slug}-${brand.slug}-${n}`;
    const productId = `${key}-p`;
    products.push({
      id: productId,
      name: `[Dữ liệu mẫu] ${group.name} ${brand.name} #${n}`,
      slug: key,
      categoryId,
      brandId: brand.id,
      thumbnail: IMAGE,
      images: [IMAGE],
      description: 'Dữ liệu giả lập để kiểm tra danh mục và hiệu năng. Không dùng để bán hàng.',
      highlights: ['Dữ liệu mẫu'],
      specs: group.specs,
      warrantyMonths: 0,
      isFeatured: false,
      isActive: false,
    });
    variants.push({
      id: `${key}-v`,
      productId,
      sku: `KIKI-DEMO-${group.slug.toUpperCase()}-${brand.slug.toUpperCase()}-${n}`,
      colorName: 'Mẫu',
      colorCode: '#888888',
      storage: 'Mẫu',
      originalPrice: 0,
      salePrice: 0,
      stockQuantity: 0,
      isActive: false,
    });
  }
  await prisma.product.createMany({ data: products, skipDuplicates: true });
  await prisma.productVariant.createMany({ data: variants, skipDuplicates: true });
}

async function main() {
  for (const group of GROUPS) {
    const category = await prisma.category.upsert({
      where: { slug: group.slug },
      update: {},
      create: { slug: group.slug, name: group.name, icon: group.icon, order: GROUPS.indexOf(group) + 2 },
    });
    const brands = [];
    for (const name of group.brands) {
      brands.push(await prisma.brand.upsert({
        where: { slug: brandSlug(name) },
        update: {},
        create: { name, slug: brandSlug(name) },
      }));
    }
    const prefix = `kiki-demo-${group.slug}-`;
    const current = await prisma.product.count({ where: { categoryId: category.id } });
    const generated = await prisma.product.count({ where: { categoryId: category.id, slug: { startsWith: prefix } } });
    const baseCount = current - generated;
    if (baseCount > TARGET) throw new Error(`${group.slug}: đã có ${baseCount} sản phẩm gốc, vượt ${TARGET}.`);
    const targetGenerated = TARGET - baseCount;
    // Existing real products keep their brands. Divide the remaining demo rows evenly.
    const perBrand = Math.floor(targetGenerated / brands.length);
    const extras = targetGenerated % brands.length;
    for (let b = 0; b < brands.length; b++) {
      const needed = perBrand + (b < extras ? 1 : 0);
      for (let start = 1; start <= needed; start += BATCH_SIZE) {
        const end = Math.min(start + BATCH_SIZE - 1, needed);
        await insertBatch(group, category.id, brands[b], start, end);
        console.log(`${group.slug}/${brands[b].slug}: ${end}/${needed}`);
      }
    }
    const [products, sampleProducts, sampleVariants] = await Promise.all([
      prisma.product.count({ where: { categoryId: category.id } }),
      prisma.product.count({ where: { categoryId: category.id, slug: { startsWith: prefix } } }),
      prisma.productVariant.count({ where: { product: { categoryId: category.id, slug: { startsWith: prefix } } } }),
    ]);
    if (products !== TARGET || sampleProducts !== targetGenerated || sampleVariants !== targetGenerated) {
      throw new Error(`${group.slug}: kiểm tra thất bại: ${products} sản phẩm, ${sampleProducts} mẫu, ${sampleVariants} biến thể mẫu.`);
    }
    console.log(JSON.stringify({ category: group.slug, products, sampleProducts, sampleVariants, brands: brands.length }));
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
