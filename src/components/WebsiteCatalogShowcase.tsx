'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';

type Item = { id: string; name: string; slug: string; brand: string; category: string; price: number; variant: string; simulated: boolean };
type Result = { total: number; totalCatalog: number; page: number; pageSize: number; products: Item[] };

export default function WebsiteCatalogShowcase({ category, initialSearch = '' }: { category: string; initialSearch?: string }) {
  const [draft, setDraft] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => { setDraft(initialSearch); setSearch(initialSearch); setPage(1); }, [category, initialSearch]);
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ category, page: String(page) });
    if (search) params.set('search', search);
    setLoading(true);
    setError('');
    fetch(`/api/website-catalog?${params}`, { signal: controller.signal })
      .then(async (response) => { if (!response.ok) throw new Error('Chưa tải được danh mục Supabase.'); return response.json() as Promise<Result>; })
      .then(setResult)
      .catch((cause) => { if (cause.name !== 'AbortError') setError(cause.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [category, search, page, retry]);

  const submit = (event: FormEvent) => { event.preventDefault(); setPage(1); setSearch(draft.trim()); };
  const pages = Math.max(1, Math.ceil((result?.total || 0) / (result?.pageSize || 24)));
  return <section id="danh-muc-supabase" className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-6 shadow-sm">
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-xl font-black text-gray-900">Sản phẩm từ Supabase</h2>
        <p className="mt-1 text-sm text-gray-600">{result ? `${result.total.toLocaleString('vi-VN')} mẫu trong nhóm này · ${result.totalCatalog.toLocaleString('vi-VN')} mẫu trên website` : 'Đang tải danh mục...'} · Chọn mẫu để mở liên kết chi tiết và hỏi chatbot.</p></div>
      <Link href="/kho-san-pham" className="text-sm font-semibold text-blue-700 underline">Tra cứu toàn bộ kho dữ liệu</Link>
    </div>
    <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">Mẫu có nhãn “Mô phỏng” dùng cho đồ án. Giá đọc từ Supabase; số lượng mô phỏng không xác nhận tồn kho hàng thật.</p>
    <form onSubmit={submit} className="mb-4 flex gap-2">
      <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={100} aria-label="Tìm trong danh mục" placeholder="Tìm tên hoặc thương hiệu trong nhóm này..." className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm" />
      <button type="submit" className="rounded-lg bg-black px-4 py-2 text-sm font-bold text-yellow-300">Tìm</button>
    </form>
    {error ? <div className="rounded-lg bg-red-50 p-4 text-sm text-red-800">{error} <button type="button" onClick={() => setRetry((n) => n + 1)} className="ml-2 font-bold underline">Tải lại</button></div>
      : loading ? <p className="py-8 text-center text-sm text-gray-500">Đang tải sản phẩm...</p>
        : result?.products.length ? <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {result.products.map((item) => <Link key={item.id} href={`/dien-thoai/${item.slug}`} className="group rounded-xl border border-gray-200 p-4 transition hover:border-yellow-500 hover:shadow-md">
            <div className="mb-3 flex items-center justify-between gap-2"><span className="text-xs font-semibold text-gray-500">{item.brand}</span>{item.simulated && <span className="rounded bg-amber-100 px-2 py-1 text-[11px] font-semibold text-amber-900">Mô phỏng</span>}</div>
            <h3 className="min-h-12 text-sm font-bold text-gray-900 group-hover:text-blue-700">{item.name.replace(/^\[Dữ liệu mẫu\]\s*/, '')}</h3>
            <p className="mt-2 text-xs text-gray-500">{item.variant}</p>
            <p className="mt-3 text-lg font-black text-red-700">{item.price.toLocaleString('vi-VN')}₫</p>
            <span className="mt-2 inline-block text-xs font-semibold text-blue-700">Xem sản phẩm →</span>
          </Link>)}</div>
          : <p className="py-8 text-center text-sm text-gray-500">Không có mẫu khớp trong nhóm này.</p>}
    <div className="mt-5 flex items-center justify-center gap-3 text-sm">
      <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((n) => n - 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Trang trước</button>
      <span>Trang {page}/{pages}</span>
      <button type="button" disabled={page >= pages || loading} onClick={() => setPage((n) => n + 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Trang sau</button>
    </div>
  </section>;
}
