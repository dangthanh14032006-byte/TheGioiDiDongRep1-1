import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { WEBSITE_CATALOG_ITEMS } from '@/lib/website-catalog';

export const runtime = 'nodejs';

const categories = new Set(['dien-thoai', 'laptop', 'tablet', 'phu-kien', 'smartwatch']);
const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const category = params.get('category') || '';
  const search = normalize((params.get('search') || '').trim().slice(0, 100));
  const page = Math.max(1, Math.floor(Number(params.get('page')) || 1));
  if (category && !categories.has(category)) return NextResponse.json({ error: 'Nhóm sản phẩm không hợp lệ.' }, { status: 400 });
  const filtered = WEBSITE_CATALOG_ITEMS.filter((item) => (!category || item.category === category)
    && (!search || normalize(`${item.name} ${item.brand} ${item.slug}`).includes(search)));
  const pageSize = 24;
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);
  try {
    const products = await prisma.product.findMany({ where: { id: { in: pageItems.map((item) => item.id) }, isActive: true },
      select: { id: true, name: true, slug: true, brand: { select: { name: true } }, category: { select: { slug: true } },
        variants: { where: { isActive: true, salePrice: { gt: 0, lte: 50000000 } }, orderBy: { salePrice: 'asc' }, take: 1,
          select: { salePrice: true, storage: true, colorName: true } } } });
    const byId = new Map(products.map((product) => [product.id, product]));
    return NextResponse.json({ total: filtered.length, totalCatalog: WEBSITE_CATALOG_ITEMS.length, page, pageSize,
      products: pageItems.flatMap((item) => {
        const product = byId.get(item.id);
        const variant = product?.variants[0];
        if (!product || !variant) return [];
        return [{ id: product.id, name: product.name, slug: product.slug, category: product.category.slug,
          brand: product.brand.name, price: Number(variant.salePrice), variant: `${variant.storage}, ${variant.colorName}`,
          simulated: product.name.startsWith('[Dữ liệu mẫu]') || product.id.startsWith('kiki-100k-') || product.id.startsWith('import-5000-') }];
      }) }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } });
  } catch (error) {
    console.error('Website catalog failed:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Chưa đọc được danh mục từ Supabase.' }, { status: 503 });
  }
}
