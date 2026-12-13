// Synchronize the small storefront demo catalog with the database used by chat.
// Existing products are preserved; only missing products and variants are added.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const source = fs.readFileSync(path.join(__dirname, '../src/data/mock-data.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const catalog = {};
new Function('exports', 'require', compiled)(catalog, require);

async function main() {
  let addedProducts = 0;
  let addedVariants = 0;
  for (const item of catalog.MOCK_PRODUCTS) {
    const category = await prisma.category.upsert({
      where: { slug: item.category }, update: {},
      create: { slug: item.category, name: item.category, order: 10 },
    });
    const brandSlug = item.brand.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const brand = await prisma.brand.upsert({
      where: { slug: brandSlug }, update: {}, create: { name: item.brand, slug: brandSlug },
    });
    const existing = await prisma.product.findUnique({ where: { slug: item.slug }, select: { id: true } });
    const product = existing || await prisma.product.create({
      data: {
        id: item.id, name: item.name, slug: item.slug,
        categoryId: category.id, brandId: brand.id,
        thumbnail: item.thumbnail, images: item.images,
        description: item.description, highlights: item.highlights,
        specs: item.specs, warrantyMonths: item.warrantyMonths,
        isFeatured: item.isFeatured, isActive: true,
      }, select: { id: true },
    });
    if (!existing) addedProducts++;
    const result = await prisma.productVariant.createMany({
      data: item.variants.map((variant) => ({
        id: variant.id, productId: product.id, sku: variant.sku,
        colorName: variant.colorName, colorCode: variant.colorCode,
        storage: variant.storage, originalPrice: variant.originalPrice,
        salePrice: variant.salePrice, image: variant.image,
        stockQuantity: variant.stockQuantity, isActive: true,
      })),
      skipDuplicates: true,
    });
    addedVariants += result.count;
  }
  console.log(JSON.stringify({ catalogProducts: catalog.MOCK_PRODUCTS.length, addedProducts, addedVariants }));
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
