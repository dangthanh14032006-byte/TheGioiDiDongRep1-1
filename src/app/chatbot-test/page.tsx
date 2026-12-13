'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { ALL_PROVINCES } from '@/data/provinces';

type Role = 'user' | 'model';
type ChatEntry = { role: Role; content: string; intent?: string; actions?: { label: string; href: string }[]; status?: number; elapsed?: number };

const CASES = [
  { name: 'Theo ngân sách', prompt: 'Tôi muốn mua sản phẩm giá không quá 500.000đ', note: 'Nói rõ khi không có hàng trong mức giá.' },
  { name: 'Tìm sản phẩm', prompt: 'iPhone 16 Pro Max giá bao nhiêu?', note: 'Tìm đúng mẫu và giá từ database.' },
  { name: 'So sánh', prompt: 'So sánh iPhone 16 Pro Max với Samsung Galaxy S24 Ultra', note: 'Hiển thị cả hai hãng và cấu hình.' },
  { name: 'Giá nhà bán lẻ', prompt: 'Giá iPhone 17 Pro Max 256GB tại TGDD ở Hồ Chí Minh bao nhiêu?', note: 'Chỉ dẫn giá công khai đã lưu kèm nguồn và thời điểm.' },
  { name: 'Tồn kho', prompt: 'iPhone 16 Pro Max còn hàng ở Hà Nội không?', note: 'Đếm IMEI theo mẫu máy và kho khu vực.' },
  { name: 'Chi nhánh', prompt: 'Có cửa hàng nào ở Hà Nội?', note: 'Địa chỉ, giờ mở cửa và số điện thoại đang lưu.' },
  { name: 'Đánh giá', prompt: 'Đánh giá iPhone 16 Pro Max', note: 'Chỉ dùng nhận xét đang lưu.' },
  { name: 'Khuyến mãi', prompt: 'Có khuyến mãi ở Đà Nẵng không?', note: 'Lấy ưu đãi theo khu vực.' },
  { name: 'Trả góp', prompt: 'Trả góp iPhone 16 Pro Max 12 tháng', note: 'Ước tính tiền gốc; chưa gồm lãi và phí.' },
  { name: 'Bảo hành IMEI', prompt: 'Bảo hành IMEI 358920114829102', note: 'Cần IMEI tồn tại trong database.' },
  { name: 'Tra cứu đơn', prompt: 'Tra cứu đơn hàng', note: 'Cần mã đơn và số điện thoại khớp nhau.' },
  { name: 'Khiếu nại', prompt: 'Tôi muốn khiếu nại về đơn hàng', note: 'Gửi yêu cầu này sẽ tạo phiếu hỗ trợ trong database.' },
];

export function ChatbotTestConsole({ websiteHref = '/' }: { websiteHref?: string }) {
  const websiteBase = websiteHref?.replace(/\/$/, '');
  const actionHref = (href: string) => href.startsWith('/') && websiteBase ? `${websiteBase}${href}` : href;
  const [region, setRegion] = useState<'MIEN_BAC' | 'MIEN_TRUNG' | 'MIEN_NAM'>('MIEN_NAM');
  const [city, setCity] = useState('Hồ Chí Minh');
  const [productSlug, setProductSlug] = useState('');
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<ChatEntry[]>([]);
  const [pending, setPending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [history, pending]);

  async function send(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const message = input.trim();
    if (!message || pending) return;
    const previous = history;
    setHistory((items) => [...items, { role: 'user', content: message }]);
    setInput('');
    setPending(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    const started = performance.now();
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message,
          history: previous.slice(-8).map((item) => ({ role: item.role, content: item.content.slice(0, 500) })),
          context: { region, city, currentPath: '/chatbot-test', ...(productSlug.trim() ? { productSlug: productSlug.trim() } : {}) },
        }),
      });
      const data = await response.json();
      setHistory((items) => [...items, {
        role: 'model',
        content: response.ok ? String(data.reply || 'Không có câu trả lời.') : String(data.error || 'Lỗi không xác định.'),
        intent: data.intent,
        actions: Array.isArray(data.actions) ? data.actions : [],
        status: response.status,
        elapsed: Math.round(performance.now() - started),
      }]);
    } catch (error) {
      setHistory((items) => [...items, {
        role: 'model',
        content: error instanceof Error && error.name === 'AbortError' ? 'Yêu cầu quá thời gian chờ 25 giây.' : 'Không kết nối được API chatbot.',
        status: 0,
        elapsed: Math.round(performance.now() - started),
      }]);
    } finally {
      clearTimeout(timeout);
      setPending(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 p-4 md:p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Kiểm thử Chatbot AI</h1>
            <p className="text-sm text-slate-600 mt-1">Giao diện độc lập, gọi cùng API chatbot với website bán hàng.</p>
          </div>
          {websiteBase && <Link href={websiteBase} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">Mở website bán hàng</Link>}
        </div>

        <div className="grid gap-5 lg:grid-cols-[310px_minmax(0,1fr)]">
          <aside className="rounded-xl bg-white border border-slate-200 p-4 h-fit">
            <h2 className="font-bold mb-3">Ngữ cảnh kiểm thử</h2>
            <label className="block text-sm font-medium mb-2" htmlFor="test-region">Khu vực</label>
            <select id="test-region" value={region} onChange={(e) => { const next = e.target.value as typeof region; setRegion(next); setCity(next === 'MIEN_BAC' ? 'Hà Nội' : next === 'MIEN_TRUNG' ? 'Đà Nẵng' : 'Hồ Chí Minh'); }} className="w-full rounded-lg border border-slate-300 px-3 py-2 mb-4">
              <option value="MIEN_BAC">Miền Bắc</option>
              <option value="MIEN_TRUNG">Miền Trung</option>
              <option value="MIEN_NAM">Miền Nam</option>
            </select>
            <label className="block text-sm font-medium mb-2" htmlFor="test-city">Tỉnh/thành hỏi giá</label>
            <select id="test-city" value={city} onChange={(e) => { const next = ALL_PROVINCES.find((province) => province.name === e.target.value); setCity(e.target.value); if (next) setRegion(next.region === 'Bắc' ? 'MIEN_BAC' : next.region === 'Trung' ? 'MIEN_TRUNG' : 'MIEN_NAM'); }} className="w-full rounded-lg border border-slate-300 px-3 py-2 mb-4">
              {ALL_PROVINCES.map((province) => <option key={province.id} value={province.name}>{province.name}</option>)}
            </select>
            <label className="block text-sm font-medium mb-2" htmlFor="test-slug">Slug sản phẩm đang xem (tùy chọn)</label>
            <input id="test-slug" value={productSlug} onChange={(e) => setProductSlug(e.target.value)} placeholder="iphone-16-pro-max" className="w-full rounded-lg border border-slate-300 px-3 py-2 mb-4" />
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold">Kịch bản thử</h2>
              <button type="button" onClick={() => setHistory([])} disabled={pending} className="text-sm text-blue-700 hover:underline disabled:opacity-50">Xóa hội thoại</button>
            </div>
            <div className="space-y-2">
              {CASES.map((item) => <button key={item.name} type="button" onClick={() => setInput(item.prompt)} className="w-full text-left rounded-lg border border-slate-200 p-3 hover:border-yellow-500 hover:bg-yellow-50">
                <span className="block text-sm font-semibold">{item.name}</span>
                <span className="block text-xs text-slate-600 mt-1">{item.note}</span>
              </button>)}
            </div>
            <p className="mt-4 text-xs text-slate-500">Các nút chỉ điền câu hỏi. Bấm Gửi để chạy thử. Kịch bản khiếu nại sẽ ghi phiếu thật khi gửi.</p>
          </aside>

          <section className="rounded-xl border border-slate-200 bg-white flex flex-col min-h-[680px]">
            <div className="border-b border-slate-200 p-4 flex items-center justify-between">
              <div><h2 className="font-bold">Hội thoại thử nghiệm</h2><p className="text-xs text-slate-500">Hiển thị intent, HTTP status và thời gian phản hồi.</p></div>
              <span className={`text-xs rounded-full px-3 py-1 ${pending ? 'bg-yellow-100 text-yellow-900' : 'bg-green-100 text-green-800'}`}>{pending ? 'Đang xử lý' : 'Sẵn sàng'}</span>
            </div>
            <div className="flex-1 p-4 space-y-4 overflow-y-auto max-h-[650px]">
              {history.length === 0 && <p className="text-sm text-slate-500">Chọn một kịch bản bên trái hoặc nhập câu hỏi riêng để bắt đầu.</p>}
              {history.map((item, index) => <div key={index} className={`flex ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[90%] rounded-xl p-3 text-sm ${item.role === 'user' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-900'}`}>
                  <p className="whitespace-pre-line break-words">{item.content}</p>
                  {item.role === 'model' && <div className="mt-3 pt-2 border-t border-slate-300 text-xs text-slate-500 flex flex-wrap gap-3">
                    <span>Intent: {item.intent || '—'}</span><span>HTTP: {item.status ?? '—'}</span><span>{item.elapsed ?? '—'} ms</span>
                  </div>}
                  {item.actions?.length ? <div className="mt-2 flex flex-wrap gap-2">{item.actions.filter((action) => !action.href.startsWith('/') || websiteBase).map((action, actionIndex) => <Link key={actionIndex} href={actionHref(action.href)} className="rounded-md bg-yellow-400 px-2 py-1 text-xs font-semibold text-black">{action.label}</Link>)}</div> : null}
                </div>
              </div>)}
              {pending && <p className="text-sm text-slate-500">Chatbot đang trả lời…</p>}
              <div ref={endRef} />
            </div>
            <form onSubmit={send} className="border-t border-slate-200 p-4 flex gap-2">
              <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={1000} aria-label="Câu hỏi thử chatbot" placeholder="Nhập câu hỏi để kiểm thử..." className="flex-1 min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <button type="submit" disabled={pending || !input.trim()} className="rounded-lg bg-yellow-400 px-5 py-2 font-bold disabled:opacity-50">Gửi</button>
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}

export default function ChatbotTestPage() {
  return <ChatbotTestConsole />;
}
