/** Freeze factual sources used by the 30-question project evaluation. Never export cost prices or customer data. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const testsetPath = process.argv[2] || 'data/exam-30-v3.json';
const output = process.argv[3] || 'data/exam-evidence-v1.json';
const source = await readFile(testsetPath);
const testset = JSON.parse(source.toString('utf8'));
const ids = new Set(testset.cases.flatMap((item) => item.sourceIds));
const productIds = [...ids].filter((id) => id.startsWith('prod-'));
const variantIds = [...ids].filter((id) => id.startsWith('var-'));

try {
  const [products, variants, references, policyFile, originFile] = await Promise.all([
    db.product.findMany({ where: { id: { in: productIds } }, select: {
      id: true, name: true, slug: true, category: { select: { slug: true } }, brand: { select: { name: true } },
      specs: true, highlights: true, updatedAt: true,
    } }),
    db.productVariant.findMany({ where: { id: { in: variantIds } }, select: {
      id: true, productId: true, sku: true, storage: true, colorName: true, salePrice: true,
      stockQuantity: true, updatedAt: true,
    } }),
    db.referenceProduct.findMany({ where: { isActive: true }, select: {
      id: true, modelKey: true, name: true, specs: true, sourceUrl: true, checkedAt: true,
    } }),
    readFile('src/lib/chat-policies.ts'),
    readFile('src/lib/product-origin.ts'),
  ]);
  const missingProducts = productIds.filter((id) => !products.some((item) => item.id === id));
  const missingVariants = variantIds.filter((id) => !variants.some((item) => item.id === id));
  if (missingProducts.length || missingVariants.length) throw new Error(`Missing IDs: ${[...missingProducts, ...missingVariants].join(', ')}`);
  const sha256 = (value) => createHash('sha256').update(value).digest('hex');
  const evidence = {
    frozenAt: new Date().toISOString(), testset: testset.version, testsetSha256: sha256(source),
    rule: 'Product/variant prices, specifications and quantities below are Supabase project data, not verified market facts or physical inventory. ReferenceProduct URLs cover manufacturer specifications for their exact models only.',
    products: products.sort((a, b) => a.id.localeCompare(b.id)).map((item) => ({ ...item,
      sourceUrl: item.specs && typeof item.specs === 'object' && !Array.isArray(item.specs) ? item.specs.sourceUrl || null : null,
    })),
    variants: variants.sort((a, b) => a.id.localeCompare(b.id)).map((item) => ({ ...item, salePrice: String(item.salePrice) })),
    referenceProducts: references.sort((a, b) => a.modelKey.localeCompare(b.modelKey)),
    policySource: { path: 'src/lib/chat-policies.ts', sha256: sha256(policyFile) },
    brandOriginSource: { path: 'src/lib/product-origin.ts', sha256: sha256(originFile) },
  };
  await mkdir('data', { recursive: true });
  await writeFile(output, JSON.stringify(evidence, null, 2) + '\n');
  console.log(JSON.stringify({ output, products: products.length, variants: variants.length,
    officialReferences: references.length, missingProducts, missingVariants, testsetSha256: evidence.testsetSha256 }));
} finally {
  await db.$disconnect();
}
