import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { isListedOnWebsite } from '@/lib/website-catalog';

export const runtime = 'nodejs';

export async function GET(_request: NextRequest, { params }: { params: { slug: string } }) {
  if (!/^[a-z0-9-]{1,120}$/.test(params.slug)) return NextResponse.json({ error: 'Mã sản phẩm không hợp lệ.' }, { status: 400 });
  try {
    const product = await prisma.product.findUnique({
      where: { slug: params.slug },
      include: { brand: true, category: true, variants: { where: { isActive: true }, orderBy: { salePrice: 'asc' } },
        reviews: { select: { rating: true } } },
    });
    if (!product || !product.isActive || !product.variants.length || product.id.startsWith('tgdd-prod-')) {
      return NextResponse.json({ error: 'Sản phẩm hiện không bán.' }, { status: 404 });
    }
    const stock = await prisma.inventoryIMEI.groupBy({ by: ['variantId'], where: { variantId: { in: product.variants.map((variant) => variant.id) }, status: 'IN_STOCK' }, _count: { id: true } });
    const stockMap = new Map(stock.map((item) => [item.variantId, item._count.id]));
    const specs = product.specs && typeof product.specs === 'object' && !Array.isArray(product.specs) ? product.specs as Record<string, unknown> : {};
    const spec = (key: string) => typeof specs[key] === 'string' ? String(specs[key]) : 'Chưa có dữ liệu';
    const simulated = product.name.startsWith('[Dữ liệu mẫu]') || product.id.startsWith('kiki-100k-') || product.id.startsWith('import-5000-');
    return NextResponse.json({
      id: product.id, name: product.name, slug: product.slug, brand: product.brand.name, category: product.category.name,
      thumbnail: simulated ? '/demo-product.svg' : product.thumbnail || '/demo-product.svg',
      images: simulated ? [] : product.images, description: product.description, highlights: product.highlights,
      simulated, listedOnWebsite: isListedOnWebsite(product.id),
      warrantyMonths: product.warrantyMonths, isFeatured: product.isFeatured, installment0: false,
      rating: product.reviews.length ? product.reviews.reduce((sum, review) => sum + review.rating, 0) / product.reviews.length : 0,
      reviewsCount: product.reviews.length,
      specs: { screen: spec('screen'), cpu: spec('cpu') === 'Chưa có dữ liệu' ? spec('chip') : spec('cpu'), ram: spec('ram'), storage: spec('storage'), rearCamera: spec('rearCamera'), frontCamera: spec('frontCamera'), battery: spec('battery'), sim: spec('sim'), os: spec('os') },
      variants: product.variants.map((variant) => ({ id: variant.id, sku: variant.sku, colorName: variant.colorName, colorCode: variant.colorCode,
        storage: variant.storage, originalPrice: Number(variant.originalPrice), salePrice: Number(variant.salePrice), image: simulated ? '/demo-product.svg' : variant.image || product.thumbnail || '/demo-product.svg',
        stockQuantity: simulated ? variant.stockQuantity : stockMap.get(variant.id) || 0 })),
    });
  } catch {
    return NextResponse.json({ error: 'Chưa tải được sản phẩm. Vui lòng thử lại.' }, { status: 503 });
  }
}
