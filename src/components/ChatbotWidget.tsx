'use client';

import React, { useState, useRef, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import ChatAnswerExtras, { ChatCard, ChatComparison } from './ChatAnswerExtras';
import ChatText from './ChatText';
import { readCart } from '@/lib/chat-cart';
import { streamChat } from '@/lib/chat-stream-client';
import { 
  Bot, 
  Send, 
  X, 
  Sparkles, 
  ChevronDown, 
  RotateCcw, 
  MessageSquare,
  ShieldAlert,
  MapPin,
  ArrowRight
} from 'lucide-react';

interface ChatAction {
  label: string;
  href: string;
  type?: 'primary' | 'secondary' | 'urgent';
}

interface ChatProductRef {
  name: string;
  slug: string;
  category: 'dien-thoai' | 'laptop' | 'tablet' | 'phu-kien' | 'smartwatch';
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  actions?: ChatAction[];
  cards?: ChatCard[];
  comparison?: ChatComparison;
  feedback?: 'up' | 'down';
  animate?: boolean;
  retryText?: string;
  references?: ChatProductRef[];
}

const QUICK_PROMPTS = [
  '📍 Kiểm tra tồn kho chi nhánh gần đây',
  '⭐ Đánh giá thực tế iPhone 16 Pro Max',
  '💳 Tính trả góp iPhone 16 Pro Max 12 tháng',
  '🛡️ Tra cứu bảo hành IMEI',
  '🔎 Tra cứu đơn hàng',
  '⚖️ So sánh điện thoại dưới 10 triệu',
  '💻 Tư vấn laptop Dell',
  '⌚ Tư vấn smartwatch',
];
function promptsFor(pathname: string) {
  if (/^\/dien-thoai\/[^/]+$/.test(pathname)) return ['Thông số pin, sạc và màn hình của máy này?', 'Máy này còn bản 512GB không?', 'Tính trả góp máy này 12 tháng', ...QUICK_PROMPTS.slice(0, 3)];
  if (pathname === '/gio-hang') return ['Giỏ hàng của tôi có gì?', 'Tôi có thể thanh toán thế nào?', ...QUICK_PROMPTS.slice(0, 3)];
  if (pathname === '/tra-gop') return ['Tính trả góp iPhone 16 Pro Max 12 tháng', 'Có thể trả trước bao nhiêu?', ...QUICK_PROMPTS.slice(0, 3)];
  return QUICK_PROMPTS;
}

const WELCOME_MESSAGE: ChatMessage = {
  id: 'msg-welcome',
  sender: 'bot',
  text: 'Chào Anh/Chị! Em là trợ lý AI của KikiMobile. Em có thể tư vấn chọn máy theo ngân sách hoặc nhu cầu, so sánh sản phẩm, kiểm tra giá, tồn kho, trả góp và bảo hành theo IMEI. Anh/Chị đang cần tìm gì ạ?',
  timestamp: 'Vừa xong',
};

export default function ChatbotWidget() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [region, setRegion] = useState<'MIEN_BAC' | 'MIEN_TRUNG' | 'MIEN_NAM'>('MIEN_NAM');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [hydrated, setHydrated] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem('kiki_chat_messages');
      const savedRegion = sessionStorage.getItem('kiki_chat_region');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.every((m) => m && typeof m.text === 'string' && ['user', 'bot'].includes(m.sender))) {
          setMessages(parsed.slice(-20));
        }
      }
      if (savedRegion === 'MIEN_BAC' || savedRegion === 'MIEN_TRUNG' || savedRegion === 'MIEN_NAM') setRegion(savedRegion);
    } catch { /* Ignore invalid browser storage. */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem('kiki_chat_messages', JSON.stringify(messages.slice(-20).map((item) => ({ ...item, animate: false }))));
      sessionStorage.setItem('kiki_chat_region', region);
    } catch { /* Storage can be unavailable in private mode. */ }
  }, [messages, region, hydrated]);

  // Cuộn xuống tin nhắn mới nhất
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isLoading]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend || input;
    if (!text.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${crypto.randomUUID()}`,
      sender: 'user',
      text: text.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      // Chuẩn bị lịch sử gửi lên API
      const historyPayload = messages.filter((m) => m.id !== 'msg-welcome').slice(-20).map((m) => ({
        role: m.sender === 'user' ? 'user' : 'model',
        content: m.text.slice(0, 1500),
      }));
      const recentProducts = [...messages].reverse().find((item) => item.sender === 'bot' && item.references?.length)?.references;

      // 8. Thu thập ngữ cảnh ngầm (trang đang xem, sản phẩm đang xem, khu vực)
      const productMatch = pathname?.match(/^\/dien-thoai\/([^/]+)$/);
      const contextPayload = {
        currentPath: `${window.location.pathname}${window.location.search}`.slice(0, 150),
        productSlug: productMatch ? productMatch[1] : undefined,
        region,
        city: localStorage.getItem('tgdd_selected_province') || undefined,
        cartItems: readCart().map((item) => ({ name: item.name, variant: item.variant, quantity: item.quantity, price: item.price })),
        recentProducts,
      };

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 35000);
      const botId = `bot-${crypto.randomUUID()}`;
      let received = false;
      let data: Record<string, unknown>;
      try {
        data = await streamChat({
          message: text.trim(),
          history: historyPayload,
          context: contextPayload,
        }, controller.signal, (partial, meta) => {
          if (!received) {
            received = true;
            setMessages((prev) => [...prev, { id: botId, sender: 'bot', text: partial, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              actions: Array.isArray(meta.actions) ? meta.actions as ChatAction[] : undefined,
              references: Array.isArray(meta.references) ? meta.references as ChatProductRef[] : undefined,
              cards: Array.isArray(meta.cards) ? meta.cards as ChatCard[] : undefined,
              comparison: Array.isArray(meta.comparison) ? meta.comparison as ChatComparison : undefined }]);
          } else setMessages((prev) => prev.map((item) => item.id === botId ? { ...item, text: partial } : item));
        });
      } finally {
        clearTimeout(timeout);
      }
      if (!received) throw new Error(typeof data.reply === 'string' ? data.reply : 'Chưa có câu trả lời. Vui lòng thử lại.');
    } catch (err) {
      const errorMsg: ChatMessage = {
        id: `err-${crypto.randomUUID()}`,
        sender: 'bot',
        text: err instanceof Error && err.name === 'AbortError'
          ? 'Yêu cầu mất quá nhiều thời gian. Anh/Chị vui lòng thử lại.'
          : err instanceof Error ? err.message : 'Chưa kết nối được máy chủ. Anh/Chị vui lòng thử lại.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        retryText: text.trim(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const sendFeedback = async (id: string, rating: 'up' | 'down', question: string, answer: string) => {
    try {
      const response = await fetch('/api/chat-feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating, question: question.slice(0, 1000), answer: answer.slice(0, 2000) }) });
      if (response.ok) setMessages((items) => items.map((item) => item.id === id ? { ...item, feedback: rating } : item));
    } catch { /* The conversation stays usable if feedback cannot be saved. */ }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {/* 1. NÚT NỔI MỞ CHATBOT (GÓC DƯỚI BÊN PHẢI) */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="group relative flex items-center gap-2.5 bg-black hover:bg-neutral-800 text-white pl-4 pr-5 py-3 rounded-full shadow-2xl transition-all duration-300 hover:scale-105 border-2 border-[#ffd400]"
          aria-label="Mở Chatbot AI Tư Vấn"
        >
          {/* Vòng sáng nhấp nháy */}
          <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-yellow-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-yellow-500"></span>
          </span>

          <div className="w-8 h-8 rounded-full bg-[#ffd400] text-black flex items-center justify-center font-black text-base shadow">
            ⚡
          </div>
          <div className="text-left leading-tight">
            <div className="text-[11px] font-extrabold text-[#ffd400] flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> TRỢ LÝ AI KIKIMOBILE
            </div>
            <div className="text-[10px] text-gray-300 font-semibold">Tư vấn chọn máy 24/7</div>
          </div>
        </button>
      )}

      {/* 2. CỬA SỔ HỘI THOẠI CHATBOT */}
      {isOpen && (
        <div className="bg-white rounded-2xl shadow-2xl border border-gray-300 w-[90vw] sm:w-96 h-[540px] max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-3 duration-200">
          {/* Header Cửa sổ Chat */}
          <div className="bg-[#1e232a] text-white p-3.5 flex items-center justify-between border-b border-gray-800">
            <div className="flex items-center gap-2.5">
              <div className="relative">
                <div className="w-9 h-9 rounded-full bg-[#ffd400] text-black flex items-center justify-center font-black text-lg shadow">
                  ⚡
                </div>
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-[#1e232a]"></span>
              </div>
              <div>
                <h3 className="font-extrabold text-xs text-white flex items-center gap-1.5">
                  <span>KIKIMOBILE AI ASSISTANT</span>
                  <span className="bg-[#ffd400] text-black text-[9px] font-black px-1.5 py-0.2 rounded">Gemini</span>
                </h3>
                <p className="text-[10px] text-gray-400">Trợ lý tư vấn sản phẩm & trả góp chính hãng</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-gray-300">
              <div className="flex items-center gap-1 bg-gray-800 px-2 py-1 rounded-lg text-[10px]">
                <MapPin className="w-3 h-3 text-[#ffd400]" />
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value as any)}
                  className="bg-transparent text-white outline-none cursor-pointer"
                  title="Chọn khu vực của bạn"
                >
                  <option value="MIEN_NAM" className="text-black">Miền Nam</option>
                  <option value="MIEN_BAC" className="text-black">Miền Bắc</option>
                  <option value="MIEN_TRUNG" className="text-black">Miền Trung</option>
                </select>
              </div>
              <button
                onClick={() => setMessages([WELCOME_MESSAGE])}
                disabled={isLoading}
                className="hover:text-white p-1 rounded-lg transition"
                title="Bắt đầu cuộc trò chuyện mới"
                aria-label="Bắt đầu cuộc trò chuyện mới"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="hover:text-white p-1 rounded-lg transition"
                title="Thu nhỏ"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Body: Danh sách tin nhắn */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#f8f9fa] text-xs">
            {/* Banner bảo mật nhỏ */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-2 text-[10px] text-yellow-800 flex items-start gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <span>
                Trợ lý AI chỉ tư vấn sản phẩm, giá bán, khuyến mãi và trả góp tại KikiMobile. Không hỗ trợ mật khẩu hoặc thông tin quản trị.
              </span>
            </div>

            {messages.map((msg, messageIndex) => (
              <div
                key={msg.id}
                className={`flex gap-2 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.sender === 'bot' && (
                  <div className="w-6 h-6 rounded-full bg-[#ffd400] text-black flex items-center justify-center font-bold text-[10px] flex-shrink-0 mt-0.5">
                    ⚡
                  </div>
                )}
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 space-y-1 shadow-xs ${
                    msg.sender === 'user'
                      ? 'bg-black text-white rounded-br-xs'
                      : 'bg-white text-gray-900 border border-gray-200 rounded-bl-xs'
                  }`}
                >
                  <div className="leading-relaxed"><ChatText text={msg.text} animate={msg.animate} /></div>
                  {msg.sender === 'bot' && msg.actions && msg.actions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1.5">
                      {msg.actions.map((act, idx) =>
                        act.href.startsWith('tel:') ? (
                          <a
                            key={idx}
                            href={act.href}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-red-600 text-white hover:bg-red-700 transition"
                          >
                            {act.label}
                            <ArrowRight className="w-3 h-3" />
                          </a>
                        ) : (
                          <Link
                            key={idx}
                            href={act.href}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold transition ${
                              act.type === 'primary'
                                ? 'bg-[#ffd400] text-black hover:bg-yellow-400'
                                : 'bg-gray-100 text-gray-800 hover:bg-gray-200 border border-gray-200'
                            }`}
                          >
                            {act.label}
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        )
                      )}
                    </div>
                  )}
                  {msg.sender === 'bot' && <ChatAnswerExtras cards={msg.cards} comparison={msg.comparison} />}
                  {msg.retryText && <button type="button" disabled={isLoading} onClick={() => handleSendMessage(msg.retryText)} className="text-xs font-semibold text-blue-700 disabled:opacity-50">Gửi lại</button>}
                  {msg.sender === 'bot' && msg.id !== 'msg-welcome' && <div className="flex gap-2 pt-1 text-[10px] text-gray-500">
                    <span>Câu trả lời hữu ích?</span>
                    <button type="button" aria-label="Đánh giá hữu ích" disabled={Boolean(msg.feedback)} onClick={() => sendFeedback(msg.id, 'up', messages[messageIndex - 1]?.text || '', msg.text)} className="hover:text-green-700 disabled:font-bold">👍</button>
                    <button type="button" aria-label="Đánh giá chưa hữu ích" disabled={Boolean(msg.feedback)} onClick={() => sendFeedback(msg.id, 'down', messages[messageIndex - 1]?.text || '', msg.text)} className="hover:text-red-700 disabled:font-bold">👎</button>
                    {msg.feedback && <span>Đã ghi nhận</span>}
                  </div>}
                  <div
                    className={`text-[9px] text-right ${
                      msg.sender === 'user' ? 'text-gray-400' : 'text-gray-400'
                    }`}
                  >
                    {msg.timestamp}
                  </div>
                </div>
              </div>
            ))}

            {/* Trạng thái đang gõ */}
            {isLoading && (
              <div className="flex gap-2 justify-start items-center text-gray-400 text-xs">
                <div className="w-6 h-6 rounded-full bg-[#ffd400] text-black flex items-center justify-center font-bold text-[10px] flex-shrink-0">
                  ⚡
                </div>
                <div className="bg-white border border-gray-200 rounded-2xl px-3 py-2 flex items-center gap-1.5 shadow-xs">
                  <span className="w-1.5 h-1.5 bg-yellow-500 rounded-full animate-bounce"></span>
                  <span className="w-1.5 h-1.5 bg-yellow-500 rounded-full animate-bounce [animation-delay:0.2s]"></span>
                  <span className="w-1.5 h-1.5 bg-yellow-500 rounded-full animate-bounce [animation-delay:0.4s]"></span>
                  <span className="text-[10px] text-gray-500 ml-1">Đang suy nghĩ câu trả lời...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Nút câu hỏi gợi ý nhanh */}
          <div className="bg-white border-t border-gray-100 p-2 overflow-x-auto scrollbar-none flex gap-1.5 flex-shrink-0">
            {promptsFor(pathname || '/').map((prompt, idx) => (
              <button
                key={idx}
                onClick={() => handleSendMessage(prompt)}
                disabled={isLoading}
                className="bg-gray-100 hover:bg-yellow-100 hover:text-black text-gray-700 text-[11px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap transition border border-gray-200 flex-shrink-0 disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Footer: Ô nhập câu hỏi */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-2.5 bg-white border-t border-gray-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={1000}
              disabled={isLoading}
              placeholder="Hỏi về máy, giá bán, trả góp 0%..."
              className="flex-1 bg-gray-50 border border-gray-300 rounded-xl px-3.5 py-2 text-xs text-gray-900 focus:outline-none focus:border-black transition disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="bg-[#ffd400] hover:bg-[#ecc200] text-black p-2.5 rounded-xl transition font-bold disabled:opacity-40 disabled:hover:bg-[#ffd400]"
              aria-label="Gửi câu hỏi"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
