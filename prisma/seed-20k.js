const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const BRANDS_DATA = [
  { name: 'Apple', slug: 'apple', logo: 'https://cdn.tgdd.vn/Brand/1/logo-iphone-220x48.png', tac: '35391010' },
  { name: 'Samsung', slug: 'samsung', logo: 'https://cdn.tgdd.vn/Brand/1/samsungnew-220x48-1.png', tac: '35482011' },
  { name: 'Xiaomi', slug: 'xiaomi', logo: 'https://cdn.tgdd.vn/Brand/1/logo-xiaomi-220x48-5.png', tac: '86153004' },
  { name: 'OPPO', slug: 'oppo', logo: 'https://cdn.tgdd.vn/Brand/1/OPPO42-b0-220x48.png', tac: '86921005' },
  { name: 'vivo', slug: 'vivo', logo: 'https://cdn.tgdd.vn/Brand/1/vivo-logo-220-220x48-3.png', tac: '86442006' },
  { name: 'realme', slug: 'realme', logo: 'https://cdn.tgdd.vn/Brand/1/Realme42-b_37.png', tac: '86771007' },
];

const CATEGORIES_DATA = [
  { name: 'Điện thoại', slug: 'dien-thoai', icon: 'Smartphone', order: 1 },
  { name: 'Laptop', slug: 'laptop', icon: 'Laptop', order: 2 },
  { name: 'Tablet', slug: 'tablet', icon: 'Tablet', order: 3 },
  { name: 'Phụ kiện', slug: 'phu-kien', icon: 'Headphones', order: 4 },
];

const PHONE_MODELS = [
  { brand: 'apple', name: 'iPhone 16 Pro Max', basePrice: 34990000, chip: 'Apple A18 Pro', ram: '8GB', screen: '6.9" Super Retina XDR 120Hz', thumb: 'https://cdn.tgdd.vn/Products/Images/42/329149/iphone-16-pro-max-titan-sa-mac-thumb-600x600.jpg' },
  { brand: 'apple', name: 'iPhone 16 Pro', basePrice: 28990000, chip: 'Apple A18 Pro', ram: '8GB', screen: '6.3" Super Retina XDR 120Hz', thumb: 'https://cdn.tgdd.vn/Products/Images/42/329143/iphone-16-pro-titan-tu-nhien-thumb-600x600.jpg' },
  { brand: 'apple', name: 'iPhone 15 Pro Max', basePrice: 29490000, chip: 'Apple A17 Pro', ram: '8GB', screen: '6.7" Super Retina XDR 120Hz', thumb: 'https://cdn.tgdd.vn/Products/Images/42/305658/iphone-15-pro-max-blue-thumbnew-600x600.jpg' },
  { brand: 'apple', name: 'iPhone 15', basePrice: 19990000, chip: 'Apple A16 Bionic', ram: '6GB', screen: '6.1" Super Retina XDR', thumb: 'https://cdn.tgdd.vn/Products/Images/42/281570/iphone-15-hong-thumb-1-600x600.jpg' },
  { brand: 'samsung', name: 'Samsung Galaxy S24 Ultra', basePrice: 33990000, chip: 'Snapdragon 8 Gen 3', ram: '12GB', screen: '6.8" Dynamic AMOLED 2X 120Hz', thumb: 'https://cdn.tgdd.vn/Products/Images/42/307174/samsung-galaxy-s24-ultra-xam-thumb-600x600.jpg' },
  { brand: 'samsung', name: 'Samsung Galaxy Z Fold6', basePrice: 43990000, chip: 'Snapdragon 8 Gen 3', ram: '12GB', screen: '7.6" Dynamic AMOLED 2X', thumb: 'https://cdn.tgdd.vn/Products/Images/42/320721/samsung-galaxy-z-fold6-xam-thumbn-600x600.jpg' },
  { brand: 'samsung', name: 'Samsung Galaxy A55 5G', basePrice: 9990000, chip: 'Exynos 1480', ram: '8GB', screen: '6.6" Super AMOLED 120Hz', thumb: 'https://cdn.tgdd.vn/Products/Images/42/322096/samsung-galaxy-a55-5g-xanh-thumb-1-600x600.jpg' },
  { brand: 'xiaomi', name: 'Xiaomi 14 Ultra', basePrice: 29990000, chip: 'Snapdragon 8 Gen 3', ram: '16GB', screen: '6.73" LTPO AMOLED 120Hz', thumb: 'https://cdn.tgdd.vn/Products/Images/42/322126/xiaomi-14-ultra-den-thumb-600x600.jpg' },
  { brand: 'xiaomi', name: 'Xiaomi Redmi Note 13 Pro', basePrice: 7290000, chip: 'Helio G99-Ultra', ram: '8GB', screen: '6.67" AMOLED 120Hz', thumb: 'https://cdn.tgdd.vn/Products/Images/42/319670/xiaomi-redmi-note-13-pro-den-thumb-600x600.jpg' },
  { brand: 'oppo', name: 'OPPO Reno12 5G', basePrice: 12990000, chip: 'Dimensity 7300-Energy', ram: '12GB', screen: '6.7" AMOLED 120Hz', thumb: 'https://cdn.tgdd.vn/Products/Images/42/326015/oppo-reno12-5g-bac-thumb-600x600.jpg' },
  { brand: 'vivo', name: 'vivo V30e 5G', basePrice: 9490000, chip: 'Snapdragon 6 Gen 1', ram: '8GB', screen: '6.78" AMOLED 120Hz', thumb: 'https://cdn.tgdd.vn/Products/Images/42/323564/vivo-v30e-nau-thumb-600x600.jpg' },
  { brand: 'realme', name: 'realme 12', basePrice: 7990000, chip: 'Snapdragon 685', ram: '8GB', screen: '6.67" AMOLED 120Hz', thumb: 'https://cdn.tgdd.vn/Products/Images/42/324895/realme-12-xanh-thumb-600x600.jpg' },
];

const COLORS = [
  { name: 'Titan Sa Mạc', code: '#C5B49E' },
  { name: 'Titan Tự Nhiên', code: '#A5A29B' },
  { name: 'Titan Đen', code: '#1C1C1E' },
  { name: 'Xanh Dương', code: '#2B4C7E' },
  { name: 'Bạc Ánh Kim', code: '#E5E7EB' },
  { name: 'Tím Lavender', code: '#C4B5FD' },
];

const STORAGES = ['128GB', '256GB', '512GB', '1TB'];
const STORES = ['Kho Tổng Hà Nội', 'Kho TP.HCM', 'Kho Đà Nẵng', 'Kho Cần Thơ'];

async function chunkInsert(model, data, chunkSize = 1000, label = '') {
  let inserted = 0;
  for (let i = 0; i < data.length; i += chunkSize) {
    const chunk = data.slice(i, i + chunkSize);
    const res = await model.createMany({ data: chunk, skipDuplicates: true });
    inserted += res.count;
    process.stdout.write(`\r   -> ${label}: ${Math.min(i + chunkSize, data.length)}/${data.length} (đã thêm ${inserted})`);
  }
  console.log('');
  return inserted;
}

async function main() {
  console.log('🚀 Bắt đầu nạp 20,000+ dữ liệu Thế Giới Di Động vào Supabase...');
  const startTime = Date.now();

  // 1. Upsert Categories & Brands
  const catMap = {};
  for (const c of CATEGORIES_DATA) {
    const cat = await prisma.category.upsert({
      where: { slug: c.slug },
      update: {},
      create: c,
    });
    catMap[c.slug] = cat.id;
  }

  const brandMap = {};
  const tacMap = {};
  for (const b of BRANDS_DATA) {
    const brand = await prisma.brand.upsert({
      where: { slug: b.slug },
      update: {},
      create: { name: b.name, slug: b.slug, logo: b.logo },
    });
    brandMap[b.slug] = brand.id;
    tacMap[b.slug] = b.tac;
  }

  // 2. Tạo 1,000 Products
  const products = [];
  for (let i = 1; i <= 1000; i++) {
    const tpl = PHONE_MODELS[(i - 1) % PHONE_MODELS.length];
    const suffix = i <= PHONE_MODELS.length ? '' : ` - Phiên bản ${i}`;
    const slug = `tgdd-${tpl.brand}-${tpl.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${i}`;
    products.push({
      id: `tgdd-prod-${i}`,
      name: `${tpl.name}${suffix}`,
      slug,
      categoryId: catMap['dien-thoai'],
      brandId: brandMap[tpl.brand],
      thumbnail: tpl.thumb,
      images: [tpl.thumb],
      description: `${tpl.name} chính hãng Thế Giới Di Động, trang bị ${tpl.chip}, RAM ${tpl.ram}, màn hình ${tpl.screen}. Hỗ trợ trả góp 0%, bảo hành 12 tháng toàn quốc.`,
      highlights: [tpl.screen, `Chip ${tpl.chip}`, `RAM ${tpl.ram}`, 'Trả góp 0% - 1 đổi 1 30 ngày'],
      specs: {
        screen: tpl.screen,
        chip: tpl.chip,
        ram: tpl.ram,
        os: tpl.brand === 'apple' ? 'iOS 18' : 'Android 14',
        battery: '5000 mAh, Sạc nhanh',
      },
      warrantyMonths: 12,
      isFeatured: i <= 24,
      isActive: true,
    });
  }
  const prodCount = await chunkInsert(prisma.product, products, 500, 'Products');

  // 3. Tạo 3,000 ProductVariants (3 biến thể / sản phẩm)
  const variants = [];
  const variantIds = [];
  const variantTacs = [];
  let vIdx = 1;
  for (let i = 1; i <= 1000; i++) {
    const tpl = PHONE_MODELS[(i - 1) % PHONE_MODELS.length];
    for (let j = 0; j < 3; j++) {
      const color = COLORS[(i + j) % COLORS.length];
      const storage = STORAGES[(i + j) % STORAGES.length];
      const origPrice = tpl.basePrice + j * 3000000;
      const salePrice = origPrice - 1500000;
      const vid = `tgdd-var-${vIdx}`;
      variants.push({
        id: vid,
        productId: `tgdd-prod-${i}`,
        sku: `TGDD-${tpl.brand.toUpperCase()}-${i}-${j + 1}`,
        colorName: color.name,
        colorCode: color.code,
        storage,
        originalPrice: origPrice,
        salePrice,
        costPrice: salePrice - 2500000,
        image: tpl.thumb,
        stockQuantity: 6,
        isActive: true,
      });
      variantIds.push(vid);
      variantTacs.push(tacMap[tpl.brand]);
      vIdx++;
    }
  }
  const varCount = await chunkInsert(prisma.productVariant, variants, 1000, 'ProductVariants');

  // 4. Tạo 16,000 InventoryIMEI (tổng cộng 1,000 + 3,000 + 16,000 = 20,000 bản ghi!)
  const imeis = [];
  for (let k = 0; k < 16000; k++) {
    const vPos = k % variantIds.length;
    const tac = variantTacs[vPos]; // 8 chữ số
    const serial = String(1000000 + k).slice(-7); // 7 chữ số -> tổng 15 chữ số IMEI chuẩn
    imeis.push({
      variantId: variantIds[vPos],
      imei: `${tac}${serial}`,
      status: k % 20 === 0 ? 'SOLD' : 'IN_STOCK',
      storeLocation: STORES[k % STORES.length],
    });
  }
  const imeiCount = await chunkInsert(prisma.inventoryIMEI, imeis, 2000, 'InventoryIMEI');

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`\n✅ HOÀN TẤT NẠP DỮ LIỆU VÀO SUPABASE TRONG ${elapsed}s!`);
  console.log(`   - Products mới: ${prodCount}`);
  console.log(`   - ProductVariants mới: ${varCount}`);
  console.log(`   - InventoryIMEI mới: ${imeiCount}`);
  console.log(`   - Tổng bản ghi mới: ${prodCount + varCount + imeiCount}`);
}

main()
  .catch((e) => {
    console.error('❌ Lỗi khi nạp dữ liệu:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
