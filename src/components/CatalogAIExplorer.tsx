'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';

type Item = { name: string; slug: string; brand: string; category: string; simulated: boolean; price: number | null; variant: string | null; stock: number | null };
type Result = { total: number; page: number; pageSize: number; products: Item[] };
const categories = [
  ['dien-thoai', 'Điện thoại'], ['laptop', 'Laptop'], ['tablet', 'Tablet'],
  ['phu-kien', 'Phụ kiện'], ['smartwatch', 'Smartwatch'],
] as const;

export function CatalogAIExplorer({ chatbotHref }: { chatbotHref: string }) {
  const [category, setCategory] = useState('');
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page) });
    if (category) params.set('category', category);
    if (search) params.set('search', search);
    setLoading(true);
    setError('');
    fetch(`/api/catalog-ai?${params}`, { signal: controller.signal })
      .then(async (response) => { if (!response.ok) throw new Error('Chưa đọc được danh mục Supabase.'); return response.json() as Promise<Result>; })
      .then(setResult)
      .catch((caught) => { if (caught.name !== 'AbortError') setError(caught.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [category, search, page]);
  const submit = (event: FormEvent) => { event.preventDefault(); setPage(1); setSearch(draft.trim()); };
  const totalPages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;
  return <main className="min-h-screen bg-slate-100 px-4 py-8 text-slate-900">
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-3xl font-bold">Danh mục Supabase cho chatbot</h1><p className="mt-1 text-sm text-slate-600">Tìm sản phẩm trên toàn bộ bảng Product, tải 20 mẫu mỗi trang.</p></div>
        <Link href={chatbotHref} className="rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white">Mở chatbot</Link>
      </div>
      <p className="mb-5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">Dòng có nhãn “Mô phỏng” là dữ liệu tạo cho đồ án. Giá và số lượng của dòng này không xác nhận hàng bán thực tế hoặc tồn kho tại tỉnh/thành.</p>
      <form onSubmit={submit} className="mb-4 flex flex-wrap gap-2">
        <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={100} aria-label="Tìm sản phẩm" placeholder="Tên máy hoặc mã slug..." className="min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-white px-4 py-3" />
        <select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }} aria-label="Nhóm sản phẩm" className="rounded-lg border border-slate-300 bg-white px-4 py-3">
          <option value="">Tất cả nhóm</option>{categories.map(([slug, label]) => <option key={slug} value={slug}>{label}</option>)}
        </select>
        <button type="submit" className="rounded-lg bg-yellow-400 px-5 py-3 font-semibold">Tìm</button>
      </form>
      <p className="mb-3 text-sm text-slate-600">{loading ? 'Đang tải...' : error || `${result?.total.toLocaleString('vi-VN') || 0} sản phẩm khớp · Trang ${page}/${totalPages}`}</p>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-50"><tr><th className="p-3">Sản phẩm</th><th className="p-3">Nhóm</th><th className="p-3">Giá trong bảng</th><th className="p-3">Số lượng ghi nhận</th><th className="p-3">Hỏi chatbot</th></tr></thead>
          <tbody>{(result?.products || []).map((item) => <tr key={item.slug} className="border-t border-slate-100 align-top">
            <td className="p-3"><strong>{item.name}</strong><span className="block text-xs text-slate-500">{item.brand} · {item.variant || 'Chưa có phiên bản'}</span>{item.simulated && <span className="mt-1 inline-block rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-900">Mô phỏng</span>}</td>
            <td className="p-3">{categories.find(([slug]) => slug === item.category)?.[1] || item.category}</td>
            <td className="p-3 whitespace-nowrap">{item.price === null ? 'Chưa có' : `${item.price.toLocaleString('vi-VN')}₫`}</td>
            <td className="p-3">{item.stock === null ? 'Chưa có' : item.stock}</td>
            <td className="p-3"><Link className="inline-block whitespace-nowrap rounded-lg bg-yellow-400 px-3 py-2 font-semibold" href={`${chatbotHref}?productSlug=${encodeURIComponent(item.slug)}&question=${encodeURIComponent('Mẫu này có giá, cấu hình và tồn kho thế nào?')}`}>Hỏi mẫu này</Link></td>
          </tr>)}</tbody>
        </table>
        {!loading && !error && !result?.products.length && <p className="p-6 text-center text-slate-600">Không có sản phẩm khớp.</p>}
      </div>
      <div className="mt-4 flex justify-center gap-3"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)} className="rounded-lg border bg-white px-4 py-2 disabled:opacity-40">Trước</button><span className="py-2 text-sm">{page} / {totalPages}</span><button type="button" disabled={page >= totalPages || loading} onClick={() => setPage(page + 1)} className="rounded-lg border bg-white px-4 py-2 disabled:opacity-40">Tiếp</button></div>
    </div>
  </main>;
}
