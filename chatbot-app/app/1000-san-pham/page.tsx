import prisma from '../../../src/lib/prisma';
import { DemoCatalog1000, DemoCatalogItem } from '../../../src/components/DemoCatalog1000';

export const dynamic = 'force-dynamic';
const categories = ['dien-thoai', 'laptop', 'tablet', 'phu-kien', 'smartwatch'];

export default async function Page() {
  let items: DemoCatalogItem[] = [];
  let error = false;
  try {
    const groups = await Promise.all(categories.map((categorySlug) => prisma.product.findMany({
      where: { name: { startsWith: '[Dữ liệu mẫu]' }, category: { slug: categorySlug } }, orderBy: { slug: 'asc' }, take: 200,
      select: { slug: true, name: true, category: { select: { slug: true } }, variants: { orderBy: { salePrice: 'asc' }, take: 1, select: { colorName: true, storage: true, salePrice: true, stockQuantity: true } } },
    })));
    items = groups.flatMap((group) => group.map((record) => {
      const variant = record.variants[0];
      return {
        code: record.slug, name: record.name,
        category: record.category.slug, variant: variant ? `${variant.storage}, ${variant.colorName}` : 'Chưa có phiên bản',
        price: variant ? Number(variant.salePrice).toLocaleString('vi-VN') : '—', stock: String(variant?.stockQuantity ?? 0),
      };
    }));
  } catch { error = true; }
  if (error) return <main className="min-h-screen bg-slate-100 p-8"><p className="mx-auto max-w-3xl rounded-lg bg-white p-6">Chưa kết nối được dữ liệu sản phẩm mẫu. Vui lòng tải lại trang sau.</p></main>;
  return <DemoCatalog1000 items={items} />;
}
