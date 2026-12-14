import prisma from '../../../src/lib/prisma';
import { DemoCatalog1000, DemoCatalogItem } from '../../../src/components/DemoCatalog1000';

export const dynamic = 'force-dynamic';
const categories = ['dien-thoai', 'laptop', 'tablet', 'phu-kien', 'smartwatch'];

export default async function Page() {
  let items: DemoCatalogItem[] = [];
  let error = false;
  try {
    const groups = await Promise.all(categories.map((categorySlug) => prisma.demoRecord.findMany({
      where: { kind: 'product', categorySlug }, orderBy: { sourceKey: 'asc' }, take: 200,
      select: { sourceKey: true, name: true, categorySlug: true, payload: true },
    })));
    items = groups.flatMap((group) => group.map((record) => {
      const fields = record.payload && typeof record.payload === 'object' && !Array.isArray(record.payload)
        ? record.payload as Record<string, unknown> : {};
      return {
        code: record.sourceKey.split(':').at(-1) || '', name: record.name,
        category: record.categorySlug || '', variant: String(fields['Cấu hình, màu'] || ''),
        price: String(fields['Giá (đ)'] || '—'), stock: String(fields['Tồn'] || '0'),
      };
    }));
  } catch { error = true; }
  if (error) return <main className="min-h-screen bg-slate-100 p-8"><p className="mx-auto max-w-3xl rounded-lg bg-white p-6">Chưa kết nối được dữ liệu sản phẩm mẫu. Vui lòng tải lại trang sau.</p></main>;
  return <DemoCatalog1000 items={items} />;
}
