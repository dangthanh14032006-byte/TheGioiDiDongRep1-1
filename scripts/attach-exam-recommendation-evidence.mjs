/** Attach source-backed advice to the two exact exam Product records. */
import { readFile, writeFile } from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';

const apply = process.argv.includes('--apply');
const source = JSON.parse(await readFile('data/exam-recommendation-evidence.json', 'utf8'));
const db = new PrismaClient();
const backup = [];
let updated = false;
try {
  for (const row of source.items) {
    const product = await db.product.findUnique({ where: { id: row.productId }, select: { name: true, specs: true } });
    if (!product || product.name !== row.productName) throw new Error(`Product mismatch: ${row.productId}`);
    const specs = product.specs && typeof product.specs === 'object' && !Array.isArray(product.specs) ? product.specs : {};
    const evidence = Object.fromEntries(['battery', 'camera', 'waterproof'].flatMap((need) => {
      const item = row[need];
      if (!item) return [];
      const url = new URL(item.sourceUrl);
      if (!['www.mi.com', 'news.samsung.com'].includes(url.hostname) || typeof item.claim !== 'string' || item.claim.length > 300)
        throw new Error(`Invalid evidence: ${row.productId}/${need}`);
      return [[need, { claim: item.claim, sourceUrl: url.href, checkedAtUtc: source.checkedAtUtc }]];
    }));
    backup.push({ id: row.productId, name: product.name, previous: specs.examRecommendationEvidence ?? null });
    const changed = JSON.stringify(specs.examRecommendationEvidence ?? null) !== JSON.stringify(evidence);
    if (apply && changed) {
      await db.product.update({ where: { id: row.productId }, data: {
        specs: { ...specs, examRecommendationEvidence: evidence },
      } });
      updated = true;
    }
    console.log(`${row.productId}\t${changed ? apply ? 'updated' : 'would update' : 'unchanged'}`);
  }
  if (apply && updated) {
    try {
      await writeFile('reports/exam-recommendation-evidence-before.json', JSON.stringify(backup, null, 2), { flag: 'wx' });
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error;
    }
  }
} finally {
  await db.$disconnect();
}
