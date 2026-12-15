'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';

type Item = { id: string; name: string; slug: string; brand: string; category: string; price: number; variant: string };
type Result = { total: number; totalCategory: number; totalCatalog: number; page: number; pageSize: number;
  brands: { name: string; count: number }[]; products: Item[] };
type Choice = { id: string; label: string };
const prices: Choice[] = [
  { id: 'all', label: 'Tất cả giá' }, { id: 'under-10m', label: 'Dưới 10 triệu' },
  { id: '10m-20m', label: '10 - 20 triệu' }, { id: 'above-20m', label: 'Trên 20 triệu' },
];
const phoneNeeds: Choice[] = [
  { id: 'all', label: 'Tất cả' }, { id: 'gaming', label: 'Chơi game' },
  { id: 'battery', label: 'Pin 5.000mAh+' }, { id: 'camera', label: 'Có thông số camera' },
];
const laptopNeeds: Choice[] = [
  { id: 'all', label: 'Tất cả nhu cầu' }, { id: 'gaming', label: 'Gaming / RTX' },
  { id: 'office', label: 'Văn phòng' },
];

function FilterGroup({ label, options, value, onChange }: { label: string; options: Choice[];
  value: string; onChange: (value: string) => void }) {
  return <div><div className="mb-2 text-xs font-bold text-gray-700">{label}</div>
    <div className="flex flex-wrap gap-1.5">{options.map((option) =>
      <button key={option.id} type="button" onClick={() => onChange(option.id)} aria-pressed={value === option.id}
        className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${value === option.id
          ? 'border-black bg-black text-[#ffd400]' : 'border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100'}`}>
        {option.label}
      </button>)}</div>
  </div>;
}

export default function WebsiteCatalogShowcase({ category, initialSearch = '' }: { category: string; initialSearch?: string }) {
  const [draft, setDraft] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [brand, setBrand] = useState('');
  const [price, setPrice] = useState('all');
  const [need, setNeed] = useState('all');
  const [ram, setRam] = useState('all');
  const [storage, setStorage] = useState('all');
  const [cpu, setCpu] = useState('all');
  const [network, setNetwork] = useState('all');
  const [sort, setSort] = useState('default');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const choose = (setter: (value: string) => void) => (value: string) => { setter(value); setPage(1); };
  const clear = () => {
    setDraft(''); setSearch(''); setBrand(''); setPrice('all'); setNeed('all');
    setRam('all'); setStorage('all'); setCpu('all'); setNetwork('all'); setSort('default'); setPage(1);
  };

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ category, page: String(page), price, need, ram, storage, cpu, network, sort });
    if (search) params.set('search', search);
    if (brand) params.set('brand', brand);
    setLoading(true); setError('');
    fetch(`/api/website-catalog?${params}`, { signal: controller.signal })
      .then(async (response) => { if (!response.ok) throw new Error('Chưa tải được danh mục từ Supabase.'); return response.json() as Promise<Result>; })
      .then(setResult)
      .catch((cause) => { if (cause.name !== 'AbortError') setError(cause.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [category, search, brand, price, need, ram, storage, cpu, network, sort, page, retry]);

  const submit = (event: FormEvent) => { event.preventDefault(); setPage(1); setSearch(draft.trim()); };
  const pages = Math.max(1, Math.ceil((result?.total || 0) / (result?.pageSize || 24)));
  return <section id="danh-muc-supabase" className="space-y-5">
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
      Dữ liệu đồ án lấy từ Supabase. Giá và số lượng dùng để thử nghiệm chatbot, chưa xác nhận hàng bán hoặc tồn kho thực tế.
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-black text-gray-900">Danh mục sản phẩm</h2>
      <Link href="/kho-san-pham" className="text-sm font-semibold text-blue-700 underline">Tra cứu kho dữ liệu đầy đủ</Link>
    </div>
    <form onSubmit={submit} className="flex gap-2">
      <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={100} aria-label="Tìm trong danh mục"
        placeholder="Tìm tên hoặc thương hiệu..." className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm" />
      <button type="submit" className="rounded-lg bg-black px-4 py-2 text-sm font-bold text-yellow-300">Tìm</button>
    </form>
    <div className="flex items-center gap-2 overflow-x-auto rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
      <button type="button" onClick={() => choose(setBrand)('')} aria-pressed={!brand}
        className={`shrink-0 rounded-lg px-4 py-2 text-xs font-bold ${!brand ? 'bg-black text-[#ffd400]' : 'border border-gray-200 text-gray-700'}`}>
        Tất cả hãng ({result?.totalCategory ?? 200})
      </button>
      {result?.brands.map((item) => <button key={item.name} type="button" onClick={() => choose(setBrand)(item.name)}
        aria-pressed={brand === item.name}
        className={`shrink-0 rounded-lg px-4 py-2 text-xs font-bold ${brand === item.name ? 'bg-black text-[#ffd400]' : 'border border-gray-200 text-gray-700 hover:border-gray-400'}`}>
        {item.name} ({item.count})
      </button>)}
    </div>
    <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 text-xs font-bold">
        <div className="flex items-center gap-3"><span>BỘ LỌC TÌM KIẾM</span>
          <button type="button" onClick={clear} className="text-red-600 hover:underline">× Xóa bộ lọc</button></div>
        <label className="flex items-center gap-2">Sắp xếp:
          <select value={sort} onChange={(event) => choose(setSort)(event.target.value)} className="rounded border border-gray-300 px-2 py-1 text-xs">
            <option value="default">Thứ tự danh mục</option><option value="PRICE_ASC">Giá tăng dần</option><option value="PRICE_DESC">Giá giảm dần</option>
          </select></label>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <FilterGroup label="Khoảng giá:" options={prices} value={price} onChange={choose(setPrice)} />
        {category === 'dien-thoai' && <>
          <FilterGroup label="Nhu cầu sử dụng:" options={phoneNeeds} value={need} onChange={choose(setNeed)} />
          <FilterGroup label="Dung lượng RAM:" options={['all', '6GB', '8GB', '12GB'].map((id) => ({ id, label: id === 'all' ? 'Tất cả' : id }))} value={ram} onChange={choose(setRam)} />
          <FilterGroup label="Bộ nhớ ROM:" options={['all', '128GB', '256GB', '512GB'].map((id) => ({ id, label: id === 'all' ? 'Tất cả' : id }))} value={storage} onChange={choose(setStorage)} />
        </>}
        {category === 'laptop' && <>
          <FilterGroup label="Nhu cầu laptop:" options={laptopNeeds} value={need} onChange={choose(setNeed)} />
          <FilterGroup label="Vi xử lý CPU:" options={['all', 'M3', 'i7', 'i5'].map((id) => ({ id, label: id === 'all' ? 'Tất cả' : id }))} value={cpu} onChange={choose(setCpu)} />
          <FilterGroup label="RAM laptop:" options={['all', '8GB', '16GB', '32GB'].map((id) => ({ id, label: id === 'all' ? 'Tất cả' : id }))} value={ram} onChange={choose(setRam)} />
        </>}
        {category === 'tablet' && <FilterGroup label="Kết nối mạng:" options={[
          { id: 'all', label: 'Tất cả' }, { id: '5g', label: '5G' }, { id: 'wifi', label: 'Wi-Fi' },
        ]} value={network} onChange={choose(setNetwork)} />}
      </div>
    </div>
    <p className="text-sm text-gray-600">Tìm thấy <strong>{loading ? '…' : result?.total.toLocaleString('vi-VN') ?? 0}</strong> sản phẩm phù hợp trong nhóm này.</p>
    {error ? <div className="rounded-lg bg-red-50 p-4 text-sm text-red-800">{error} <button type="button" onClick={() => setRetry((n) => n + 1)} className="ml-2 font-bold underline">Tải lại</button></div>
      : loading ? <p className="py-8 text-center text-sm text-gray-500">Đang tải sản phẩm...</p>
        : result?.products.length ? <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {result.products.map((item) => <Link key={item.id} href={`/dien-thoai/${item.slug}`} className="group rounded-xl border border-gray-200 bg-white p-4 transition hover:border-yellow-500 hover:shadow-md">
            <p className="mb-3 text-xs font-semibold text-gray-500">{item.brand}</p>
            <h3 className="min-h-12 text-sm font-bold text-gray-900 group-hover:text-blue-700">{item.name}</h3>
            <p className="mt-2 text-xs text-gray-500">{item.variant}</p>
            <p className="mt-3 text-lg font-black text-red-700">{item.price.toLocaleString('vi-VN')}₫</p>
            <span className="mt-2 inline-block text-xs font-semibold text-blue-700">Xem sản phẩm →</span>
          </Link>)}</div>
          : <div className="rounded-xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-600">
              Không có sản phẩm khớp bộ lọc này. <button type="button" onClick={clear} className="font-bold text-blue-700 underline">Xóa bộ lọc</button>
            </div>}
    <div className="flex items-center justify-center gap-3 text-sm">
      <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((n) => n - 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Trang trước</button>
      <span>Trang {page}/{pages}</span>
      <button type="button" disabled={page >= pages || loading} onClick={() => setPage((n) => n + 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Trang sau</button>
    </div>
  </section>;
}
