import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { WEBSITE_CATALOG_ITEMS } from '@/lib/website-catalog';

export const runtime = 'nodejs';
const categories = new Set(['dien-thoai', 'laptop', 'tablet', 'phu-kien', 'smartwatch']);
const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const field = (value: unknown) => typeof value === 'string' || typeof value === 'number' ? String(value) : '';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const category = params.get('category') || '';
  if (category && !categories.has(category)) return NextResponse.json({ error: 'Nhóm sản phẩm không hợp lệ.' }, { status: 400 });
  const search = normalize((params.get('search') || '').trim().slice(0, 100));
  const brand = normalize((params.get('brand') || '').trim().slice(0, 80));
  const priceRange = params.get('price') || 'all';
  const need = params.get('need') || 'all';
  const ram = params.get('ram') || 'all';
  const storage = params.get('storage') || 'all';
  const cpu = params.get('cpu') || 'all';
  const network = params.get('network') || 'all';
  const sort = params.get('sort') || 'default';
  const page = Math.max(1, Math.min(100, Math.floor(Number(params.get('page')) || 1)));
  const pageSize = 24;
  const selection = WEBSITE_CATALOG_ITEMS.filter((item) => !category || item.category === category);
  const brandCounts = new Map<string, number>();
  for (const item of selection) brandCounts.set(item.brand, (brandCounts.get(item.brand) || 0) + 1);
  const brands = Array.from(brandCounts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'vi'))
    .map(([name, count]) => ({ name, count }));
  const candidates = selection.filter((item) => (!brand || normalize(item.brand) === brand)
    && (!search || normalize(`${item.name} ${item.brand} ${item.slug}`).includes(search)));

  try {
    const products = await prisma.product.findMany({
      where: { id: { in: candidates.map((item) => item.id) }, isActive: true },
      select: { id: true, name: true, slug: true, specs: true, highlights: true,
        brand: { select: { name: true } }, category: { select: { slug: true } },
        variants: { where: { isActive: true, salePrice: { gt: 0, lte: 50000000 } },
          orderBy: { salePrice: 'asc' }, take: 1,
          select: { salePrice: true, storage: true, colorName: true } } },
    });
    const byId = new Map(products.map((product) => [product.id, product]));
    const filtered = candidates.flatMap((item) => {
      const product = byId.get(item.id);
      const variant = product?.variants[0];
      if (!product || !variant) return [];
      const price = Number(variant.salePrice);
      if (priceRange === 'under-10m' && price >= 10000000) return [];
      if (priceRange === '10m-20m' && (price < 10000000 || price > 20000000)) return [];
      if (priceRange === 'above-20m' && price <= 20000000) return [];
      const specs = product.specs && typeof product.specs === 'object' && !Array.isArray(product.specs)
        ? product.specs as Record<string, unknown> : {};
      const spec = (keys: string[]) => keys.map((key) => field(specs[key])).join(' ');
      const ramText = normalize(`${spec(['ram', 'RAM', 'memory'])} ${product.name}`);
      const storageText = normalize(`${variant.storage} ${product.name}`);
      const cpuText = normalize(`${spec(['cpu', 'chip', 'processor'])} ${product.name}`);
      const networkText = normalize(`${spec(['sim', 'network', 'connectivity'])} ${product.name}`);
      const featureText = normalize(`${product.name} ${product.highlights.join(' ')}`);
      if (ram !== 'all' && !new RegExp(`(^|[^0-9])${normalize(ram).replace('gb', '\\s*gb')}($|[^0-9])`).test(ramText)) return [];
      if (storage !== 'all' && !storageText.includes(normalize(storage))) return [];
      if (cpu !== 'all' && !cpuText.includes(normalize(cpu))) return [];
      if (network === '5g' && !networkText.includes('5g')) return [];
      if (network === 'wifi' && !networkText.includes('wifi') && !networkText.includes('wi-fi')) return [];
      if (need === 'gaming' && !/(gaming|rtx|rog|tuf)/.test(featureText)) return [];
      if (need === 'office' && !/(office|van phong|mong nhe|macbook|thinkpad|inspiron)/.test(featureText)) return [];
      if (need === 'battery' && !/(?:[5-9][0-9]{3}\s*mah|pin trau)/.test(normalize(`${spec(['battery', 'pin'])} ${featureText}`))) return [];
      if (need === 'camera' && !spec(['rearCamera', 'camera', 'frontCamera']).trim() && !featureText.includes('camera')) return [];
      return [{ id: product.id, name: product.name.replace(/^\[Dữ liệu mẫu\]\s*/, ''), slug: product.slug,
        category: product.category.slug, brand: product.brand.name, price,
        variant: `${variant.storage}, ${variant.colorName}` }];
    });
    if (sort === 'PRICE_ASC') filtered.sort((a, b) => a.price - b.price);
    if (sort === 'PRICE_DESC') filtered.sort((a, b) => b.price - a.price);
    const offset = (page - 1) * pageSize;
    return NextResponse.json({ total: filtered.length, totalCategory: selection.length,
      totalCatalog: WEBSITE_CATALOG_ITEMS.length, page, pageSize, brands,
      products: filtered.slice(offset, offset + pageSize) },
    { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } });
  } catch (error) {
    console.error('Website catalog failed:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Chưa đọc được danh mục từ Supabase.' }, { status: 503 });
  }
}
