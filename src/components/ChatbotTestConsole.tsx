'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { ALL_PROVINCES } from '@/data/provinces';
import ChatAnswerExtras, { ChatCard, ChatComparison } from './ChatAnswerExtras';
import ChatText from './ChatText';
import { streamChat } from '@/lib/chat-stream-client';

type Role = 'user' | 'model';
type ChatEntry = { role: Role; content: string; intent?: string; actions?: { label: string; href: string }[]; cards?: ChatCard[]; comparison?: ChatComparison; references?: { name: string; slug: string; category: 'dien-thoai' | 'laptop' | 'tablet' | 'phu-kien' | 'smartwatch' }[]; feedback?: 'up' | 'down'; status?: number; elapsed?: number };

const CASES = [
  { name: 'Theo ngân sách', prompt: 'Tôi muốn mua sản phẩm giá không quá 500.000đ', note: 'Nói rõ khi không có hàng trong mức giá.' },
  { name: 'Tìm sản phẩm', prompt: 'iPhone 16 Pro Max giá bao nhiêu?', note: 'Tìm đúng mẫu và giá từ database.' },
  { name: 'So sánh', prompt: 'So sánh iPhone 16 Pro Max với Samsung Galaxy S24 Ultra', note: 'Hiển thị cả hai hãng và cấu hình.' },
  { name: 'Tư vấn theo nhu cầu', prompt: 'Tư vấn điện thoại chụp ảnh dưới 30 triệu', note: 'Gợi ý mẫu theo camera và ngân sách.' },
  { name: 'Phiên bản', prompt: 'iPhone 16 Pro Max có màu và dung lượng nào, giá từng bản?', note: 'Hiện giá theo từng màu, dung lượng.' },
  { name: 'Giá nhà bán lẻ', prompt: 'Giá iPhone 17 Pro Max 256GB tại TGDD ở Hồ Chí Minh bao nhiêu?', note: 'Chỉ dẫn giá công khai đã lưu kèm nguồn và thời điểm.' },
  { name: 'Tồn kho', prompt: 'iPhone 16 Pro Max còn hàng ở Hà Nội không?', note: 'Đếm IMEI theo mẫu máy và kho khu vực.' },
  { name: 'Chi nhánh', prompt: 'Có cửa hàng nào ở Hà Nội?', note: 'Địa chỉ, giờ mở cửa và số điện thoại đang lưu.' },
  { name: 'Đánh giá', prompt: 'Đánh giá iPhone 16 Pro Max', note: 'Chỉ dùng nhận xét đang lưu.' },
  { name: 'Khuyến mãi', prompt: 'Có khuyến mãi ở Đà Nẵng không?', note: 'Lấy ưu đãi theo khu vực.' },
  { name: 'Trả góp', prompt: 'Trả góp iPhone 16 Pro Max 12 tháng', note: 'Ước tính tiền gốc; chưa gồm lãi và phí.' },
  { name: 'Bảo hành IMEI', prompt: 'Kiểm tra bảo hành máy tôi đã mua', note: 'Chatbot sẽ hướng dẫn cung cấp IMEI của chính bạn.' },
  { name: 'Tra cứu đơn', prompt: 'Tra cứu đơn hàng', note: 'Cần mã đơn và số điện thoại khớp nhau.' },
  { name: 'Khiếu nại', prompt: 'Tôi muốn khiếu nại về đơn hàng', note: 'Chatbot sẽ hỏi thông tin liên hệ trước khi tạo phiếu.' },
];
const SAMPLE_CASES = [
  { name: 'Mẫu trong Supabase', prompt: 'kiki-demo-50k-oppo-12 có giá, cấu hình và tồn kho thế nào?', note: 'Đọc trực tiếp một mẫu tạo hàng loạt trong bảng Product.' },
];

export function ChatbotTestConsole({ websiteHref = '/', catalogHref }: { websiteHref?: string; catalogHref?: string }) {
  const websiteBase = websiteHref?.replace(/\/$/, '');
  const actionHref = (href: string) => href.startsWith('/') && websiteBase ? `${websiteBase}${href}` : href;
  const [region, setRegion] = useState<'MIEN_BAC' | 'MIEN_TRUNG' | 'MIEN_NAM'>('MIEN_NAM');
  const [city, setCity] = useState('Hồ Chí Minh');
  const [productSlug, setProductSlug] = useState('');
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<ChatEntry[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [pending, setPending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [history, pending]);
  useEffect(() => {
    try { const saved = JSON.parse(sessionStorage.getItem('kiki_test_history') || '[]'); if (Array.isArray(saved)) setHistory(saved.slice(-20)); } catch { /* Ignore invalid data. */ }
    const question = new URLSearchParams(window.location.search).get('question');
    if (question) setInput(question.slice(0, 1000));
    const selectedSlug = new URLSearchParams(window.location.search).get('productSlug');
    if (selectedSlug && /^[a-z0-9-]{1,120}$/.test(selectedSlug)) setProductSlug(selectedSlug);
    setHydrated(true);
  }, []);
  useEffect(() => { if (hydrated) sessionStorage.setItem('kiki_test_history', JSON.stringify(history.slice(-20))); }, [history, hydrated]);

  async function send(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const message = input.trim();
    if (!message || pending) return;
    const previous = history;
    const recentProducts = [...previous].reverse().find((item) => item.role === 'model' && item.references?.length)?.references;
    setHistory((items) => [...items, { role: 'user', content: message }]);
    setInput('');
    setPending(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    const started = performance.now();
    try {
      let received = false;
      await streamChat({
          message,
          history: previous.slice(-8).map((item) => ({ role: item.role, content: item.content.slice(0, 500) })),
          context: { region, city, currentPath: '/chatbot-test', recentProducts, ...(productSlug.trim() ? { productSlug: productSlug.trim() } : {}) },
      }, controller.signal, (partial, data) => {
        const entry: ChatEntry = { role: 'model', content: partial, intent: String(data.intent || 'GENERAL'),
          actions: Array.isArray(data.actions) ? data.actions as ChatEntry['actions'] : [],
          cards: Array.isArray(data.cards) ? data.cards as ChatCard[] : [],
          comparison: Array.isArray(data.comparison) ? data.comparison as ChatComparison : undefined,
          references: Array.isArray(data.references) ? data.references as ChatEntry['references'] : undefined,
          status: 200, elapsed: Math.round(performance.now() - started) };
        const isFirstChunk = !received;
        received = true;
        setHistory((items) => isFirstChunk ? [...items, entry] : items.map((item, index) => index === previous.length + 1 ? entry : item));
      });
      if (!received) throw new Error('Không có câu trả lời.');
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

  async function sendFeedback(index: number, rating: 'up' | 'down') {
    const question = history[index - 1]?.content || '';
    const answer = history[index]?.content || '';
    try {
      const response = await fetch('/api/chat-feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating, question: question.slice(0, 1000), answer: answer.slice(0, 2000) }) });
      if (response.ok) setHistory((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, feedback: rating } : item));
    } catch { /* Feedback is optional and does not interrupt chat. */ }
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 p-4 md:p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Chatbot AI KikiMobile</h1>
            <p className="text-sm text-slate-600 mt-1">Trợ lý tư vấn cho đồ án KikiMobile.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {catalogHref && <Link href={catalogHref} className="rounded-lg border border-amber-400 bg-amber-100 px-4 py-2 text-sm font-semibold hover:bg-amber-200">Khám phá danh mục Supabase</Link>}
            {websiteBase && <Link href={websiteBase} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">Mở website bán hàng</Link>}
          </div>
        </div>

        <p className="mb-5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">Danh mục Supabase có cả sản phẩm tạo hàng loạt cho đồ án. Chatbot ghi rõ những dòng mô phỏng; giá và số lượng của chúng không xác nhận hàng bán thực tế.</p>
        <div className="grid gap-5 lg:grid-cols-[310px_minmax(0,1fr)]">
          <aside className="rounded-xl bg-white border border-slate-200 p-4 h-fit">
            <h2 className="font-bold mb-3">Ngữ cảnh tư vấn</h2>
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
              <h2 className="font-bold">Câu hỏi gợi ý</h2>
              <button type="button" onClick={() => setHistory([])} disabled={pending} className="text-sm text-blue-700 hover:underline disabled:opacity-50">Xóa hội thoại</button>
            </div>
            <div className="space-y-2">
              {[...CASES, ...SAMPLE_CASES].map((item) => <button key={item.name} type="button" onClick={() => setInput(item.prompt)} className="w-full text-left rounded-lg border border-slate-200 p-3 hover:border-yellow-500 hover:bg-yellow-50">
                <span className="block text-sm font-semibold">{item.name}</span>
                <span className="block text-xs text-slate-600 mt-1">{item.note}</span>
              </button>)}
            </div>
            <p className="mt-4 text-xs text-slate-500">Các nút chỉ điền câu hỏi. Bấm Gửi để chạy thử. Kịch bản khiếu nại sẽ ghi phiếu thật khi gửi.</p>
          </aside>

          <section className="rounded-xl border border-slate-200 bg-white flex flex-col min-h-[680px]">
            <div className="border-b border-slate-200 p-4 flex items-center justify-between">
              <div><h2 className="font-bold">Hội thoại tư vấn</h2><p className="text-xs text-slate-500">Hiển thị intent, HTTP status và thời gian phản hồi.</p></div>
              <span className={`text-xs rounded-full px-3 py-1 ${pending ? 'bg-yellow-100 text-yellow-900' : 'bg-green-100 text-green-800'}`}>{pending ? 'Đang xử lý' : 'Sẵn sàng'}</span>
            </div>
            <div className="flex-1 p-4 space-y-4 overflow-y-auto max-h-[650px]">
              {history.length === 0 && <p className="text-sm text-slate-500">Chọn một kịch bản bên trái hoặc nhập câu hỏi riêng để bắt đầu.</p>}
              {history.map((item, index) => <div key={index} className={`flex ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[90%] rounded-xl p-3 text-sm ${item.role === 'user' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-900'}`}>
                  <p><ChatText text={item.content} /></p>
                  {item.role === 'model' && <div className="mt-3 pt-2 border-t border-slate-300 text-xs text-slate-500 flex flex-wrap gap-3">
                    <span>Intent: {item.intent || '—'}</span><span>HTTP: {item.status ?? '—'}</span><span>{item.elapsed ?? '—'} ms</span>
                  </div>}
                  {item.actions?.length ? <div className="mt-2 flex flex-wrap gap-2">{item.actions.map((action, actionIndex) => <Link key={actionIndex} href={actionHref(action.href)} className="rounded-md bg-yellow-400 px-2 py-1 text-xs font-semibold text-black">{action.label}</Link>)}</div> : null}
                  {item.role === 'model' && <ChatAnswerExtras cards={item.cards} comparison={item.comparison} websiteBase={websiteBase || '/'} />}
                  {item.role === 'model' && item.status === 200 && <div className="mt-2 flex gap-2 text-xs text-slate-500"><span>Hữu ích?</span>
                    <button type="button" disabled={Boolean(item.feedback)} onClick={() => sendFeedback(index, 'up')} aria-label="Đánh giá hữu ích">👍</button>
                    <button type="button" disabled={Boolean(item.feedback)} onClick={() => sendFeedback(index, 'down')} aria-label="Đánh giá chưa hữu ích">👎</button>
                    {item.feedback && <span>Đã ghi nhận</span>}
                  </div>}
                </div>
              </div>)}
              {pending && <p className="text-sm text-slate-500">Chatbot đang trả lời…</p>}
              <div ref={endRef} />
            </div>
            <form onSubmit={send} className="border-t border-slate-200 p-4 flex gap-2">
              <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={1000} aria-label="Câu hỏi cho chatbot" placeholder="Hỏi về sản phẩm, giá, trả góp, giao hàng..." className="flex-1 min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <button type="submit" disabled={pending || !input.trim()} className="rounded-lg bg-yellow-400 px-5 py-2 font-bold disabled:opacity-50">Gửi</button>
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}

