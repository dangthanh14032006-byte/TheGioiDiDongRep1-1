/** Attach manufacturer reference metadata to the seven frozen exam Product IDs. */
import { readFile } from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';

const apply = process.argv.includes('--apply');
const rows = (await readFile('data/exam-product-source-audit.csv', 'utf8')).trim().split(/\r?\n/).slice(1)
  .map((line) => {
    // The first five columns of this controlled audit file contain no commas.
    const [productId, productName, matchLevel, sourceUrl, checkedAtUtc] = line.split(',', 5);
    return { productId, productName, matchLevel, sourceUrl, checkedAtUtc };
  });
const db = new PrismaClient();
try {
  for (const row of rows) {
    const product = await db.product.findUnique({ where: { id: row.productId }, select: { name: true, specs: true } });
    if (!product || product.name !== row.productName) throw new Error(`Product mismatch: ${row.productId}`);
    const specs = product.specs && typeof product.specs === 'object' && !Array.isArray(product.specs) ? product.specs : {};
    const sourceEvidence = row.sourceUrl ? {
      url: row.sourceUrl, matchLevel: row.matchLevel, checkedAtUtc: row.checkedAtUtc,
      scope: 'manufacturer specifications only; excludes KikiMobile price, stock and assembly country',
    } : null;
    const prior = specs.examSourceEvidence;
    const changed = sourceEvidence ? !prior || Object.entries(sourceEvidence).some(([key, value]) => prior[key] !== value)
      : prior != null;
    if (apply && changed) await db.product.update({ where: { id: row.productId }, data: {
      specs: { ...specs, examSourceEvidence: sourceEvidence },
    } });
    console.log(`${row.productId}\t${row.matchLevel}\t${changed ? apply ? 'updated' : 'would update' : 'unchanged'}`);
  }
} finally {
  await db.$disconnect();
}
