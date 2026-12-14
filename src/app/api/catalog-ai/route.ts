import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';

export const runtime = 'nodejs';

const categories = new Set(['dien-thoai', 'laptop', 'tablet', 'phu-kien', 'smartwatch']);

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const category = params.get('category') || '';
  const search = (params.get('search') || '').trim().slice(0, 100);
  const page = Math.min(6501, Math.max(1, Math.floor(Number(params.get('page')) || 1)));
  if (category && !categories.has(category)) return NextResponse.json({ error: 'Nhóm sản phẩm không hợp lệ.' }, { status: 400 });
  const where: Prisma.ProductWhereInput = {
    OR: [{ isActive: true }, { name: { startsWith: '[Dữ liệu mẫu]' } }],
    ...(category ? { category: { slug: category } } : {}),
    ...(search ? { AND: [{ OR: [{ name: { contains: search, mode: 'insensitive' } }, { slug: { contains: search.toLowerCase(), mode: 'insensitive' } }] }] } : {}),
  };
  try {
    const [total, products] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({ where, orderBy: { slug: 'asc' }, skip: (page - 1) * 20, take: 20,
        select: { id: true, name: true, slug: true, isActive: true, category: { select: { slug: true } }, brand: { select: { name: true } },
          variants: { orderBy: { salePrice: 'asc' }, take: 1, select: { salePrice: true, storage: true, colorName: true, stockQuantity: true } } } }),
    ]);
    return NextResponse.json({ total, page, pageSize: 20,
      products: products.map((product) => ({
        name: product.name, slug: product.slug, category: product.category.slug, brand: product.brand.name,
        simulated: !product.isActive || product.name.startsWith('[Dữ liệu mẫu]') || product.id.startsWith('tgdd-prod-'),
        price: product.variants[0] ? Number(product.variants[0].salePrice) : null,
        variant: product.variants[0] ? `${product.variants[0].storage}, ${product.variants[0].colorName}` : null,
        stock: product.id.startsWith('import-5000-') ? null : product.variants[0]?.stockQuantity ?? null,
      })) }, { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60' } });
  } catch (error) {
    console.error('Catalog query failed:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Chưa đọc được danh mục từ Supabase.' }, { status: 503 });
  }
}
