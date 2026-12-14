'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

export type DemoCatalogItem = {
  code: string;
  name: string;
  category: string;
  variant: string;
  price: string;
  stock: string;
};

const categories = [
  ['dien-thoai', 'Điện thoại'], ['laptop', 'Laptop'], ['tablet', 'Tablet'],
  ['phu-kien', 'Phụ kiện'], ['smartwatch', 'Smartwatch'],
] as const;
const PAGE_SIZE = 20;

export function DemoCatalog1000({ items }: { items: DemoCatalogItem[] }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('vi');
    return items.filter((item) => (category === 'all' || item.category === category)
      && (!query || `${item.code} ${item.name} ${item.variant}`.toLocaleLowerCase('vi').includes(query)));
  }, [items, search, category]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const updateSearch = (value: string) => { setSearch(value); setPage(1); };
  const updateCategory = (value: string) => { setCategory(value); setPage(1); };

  return <main className="min-h-screen bg-slate-100 px-4 py-8 text-slate-900">
    <div className="mx-auto max-w-6xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">1.000 sản phẩm để hỏi chatbot</h1>
          <p className="mt-1 text-sm text-slate-600">200 mẫu cho mỗi nhóm, lấy trực tiếp từ dữ liệu Word đã nhập vào Supabase.</p>
        </div>
        <Link href="/" className="rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white">Mở chatbot</Link>
      </div>
      <p className="mb-5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">Toàn bộ sản phẩm, giá và tồn kho trên trang này là dữ liệu mô phỏng cho đồ án, không dùng để mua bán thật.</p>
      <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
        <input value={search} onChange={(event) => updateSearch(event.target.value)} placeholder="Tìm mã, tên, màu hoặc cấu hình..." aria-label="Tìm sản phẩm mẫu" className="rounded-lg border border-slate-300 bg-white px-4 py-3" />
        <select value={category} onChange={(event) => updateCategory(event.target.value)} aria-label="Lọc nhóm sản phẩm" className="rounded-lg border border-slate-300 bg-white px-4 py-3">
          <option value="all">Tất cả nhóm</option>
          {categories.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
      </div>
      <p className="mb-3 text-sm text-slate-600">Hiển thị {filtered.length.toLocaleString('vi-VN')} / {items.length.toLocaleString('vi-VN')} sản phẩm · Trang {current}/{pages}</p>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-50 text-slate-700"><tr><th className="p-3">Mã</th><th className="p-3">Nhóm</th><th className="p-3">Sản phẩm và phiên bản</th><th className="p-3">Giá mẫu</th><th className="p-3">Tồn mẫu</th><th className="p-3">Hỏi chatbot</th></tr></thead>
          <tbody>{shown.map((item) => <tr key={item.code} className="border-t border-slate-100 align-top">
            <td className="p-3 font-mono font-semibold">{item.code}</td>
            <td className="p-3">{categories.find(([value]) => value === item.category)?.[1] || item.category}</td>
            <td className="p-3"><strong>{item.name}</strong><span className="mt-1 block text-slate-600">{item.variant}</span></td>
            <td className="p-3 whitespace-nowrap">{item.price}đ</td>
            <td className="p-3">{item.stock}</td>
            <td className="p-3"><Link href={`/?question=${encodeURIComponent(`${item.code} giá, cấu hình và tồn kho thế nào?`)}`} className="inline-block whitespace-nowrap rounded-md bg-yellow-400 px-3 py-2 font-semibold text-black hover:bg-yellow-300">Hỏi mẫu này</Link></td>
          </tr>)}</tbody>
        </table>
        {!shown.length && <p className="p-6 text-center text-slate-600">Không có sản phẩm khớp bộ lọc.</p>}
      </div>
      <div className="mt-4 flex items-center justify-center gap-3">
        <button type="button" onClick={() => setPage(Math.max(1, current - 1))} disabled={current <= 1} className="rounded-lg border border-slate-300 bg-white px-4 py-2 disabled:opacity-40">Trước</button>
        <span className="text-sm">{current} / {pages}</span>
        <button type="button" onClick={() => setPage(Math.min(pages, current + 1))} disabled={current >= pages} className="rounded-lg border border-slate-300 bg-white px-4 py-2 disabled:opacity-40">Tiếp</button>
      </div>
    </div>
  </main>;
}
