'use client';

import Link from 'next/link';
import { useState } from 'react';
import { addToCart } from '@/lib/chat-cart';

export type ChatCard = {
  name: string; slug: string; image: string; price: number | null; variant: string | null;
  variants: { storage: string; color: string; price: number }[];
};
export type ChatComparison = { name: string; price: number; screen: string; chip: string; ram: string; battery: string }[];

const price = (value: number) => `${value.toLocaleString('vi-VN')}₫`;

export default function ChatAnswerExtras({ cards, comparison, websiteBase = '' }: {
  cards?: ChatCard[]; comparison?: ChatComparison; websiteBase?: string;
}) {
  const [added, setAdded] = useState<string | null>(null);
  if (!cards?.length && !comparison?.length) return null;
  const base = websiteBase === '/' ? '' : websiteBase.replace(/\/$/, '');
  const sameSite = !base || (typeof window !== 'undefined' && new URL(base).origin === window.location.origin);
  return <div className="mt-2 space-y-2">
    {comparison && comparison.length > 1 && <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
      <table className="w-full min-w-[350px] text-left text-[10px]"><thead><tr className="bg-gray-100"><th className="p-2">Tiêu chí</th>{comparison.map((item) => <th key={item.name} className="p-2">{item.name}</th>)}</tr></thead>
        <tbody>{([
          ['Giá từ', (item: ChatComparison[number]) => price(item.price)],
          ['Màn hình', (item: ChatComparison[number]) => item.screen],
          ['Chip', (item: ChatComparison[number]) => item.chip],
          ['RAM', (item: ChatComparison[number]) => item.ram],
          ['Pin', (item: ChatComparison[number]) => item.battery],
        ] as const).map(([label, value]) => <tr key={label} className="border-t"><th className="p-2 font-medium">{label}</th>{comparison.map((item) => <td key={item.name} className="p-2">{value(item)}</td>)}</tr>)}</tbody>
      </table>
    </div>}
    <div className="grid gap-2 sm:grid-cols-2">
      {cards?.map((card) => <div key={card.slug} className="rounded-lg border border-gray-200 bg-white p-2 text-[11px]">
        <div className="flex gap-2"><img src={card.image} alt="" className="h-14 w-14 shrink-0 object-contain" onError={(event) => { event.currentTarget.src = '/demo-product.svg'; }} />
          <div><div className="font-semibold">{card.name}</div><div className="text-gray-500">{card.variant}</div><div className="font-bold text-red-600">{card.price ? price(card.price) : 'Liên hệ'}</div></div></div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Link href={`${base}/dien-thoai/${card.slug}`} className="rounded bg-yellow-400 px-2 py-1 font-semibold text-black">Xem sản phẩm</Link>
          {sameSite && card.price && card.variant && <button type="button" className="rounded border border-gray-300 px-2 py-1 font-semibold" onClick={() => {
            addToCart({ slug: card.slug, name: card.name, variant: card.variant!, image: card.image, price: card.price! });
            setAdded(card.slug);
          }}>{added === card.slug ? 'Đã thêm vào giỏ' : 'Thêm vào giỏ'}</button>}
        </div>
      </div>)}
    </div>
  </div>;
}
