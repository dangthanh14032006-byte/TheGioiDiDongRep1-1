'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import WebsiteCatalogShowcase from '@/components/WebsiteCatalogShowcase';
import { Smartphone, Laptop, Tablet, Headphones, Watch } from 'lucide-react';

const categories = [
  { id: 'dien-thoai', name: 'Điện thoại', icon: Smartphone },
  { id: 'laptop', name: 'Laptop', icon: Laptop },
  { id: 'tablet', name: 'Tablet', icon: Tablet },
  { id: 'phu-kien', name: 'Phụ kiện', icon: Headphones },
  { id: 'smartwatch', name: 'Smartwatch', icon: Watch },
];

function CategoryContent() {
  const params = useSearchParams();
  const router = useRouter();
  const category = categories.some((item) => item.id === params.get('category'))
    ? params.get('category')! : 'dien-thoai';
  const current = categories.find((item) => item.id === category)!;
  const Icon = current.icon;

  return <div className="flex min-h-screen flex-col">
    <Header />
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6">
      <nav aria-label="Danh mục sản phẩm" className="flex items-center gap-2 overflow-x-auto rounded-2xl border border-gray-200 bg-white p-2.5 shadow-sm">
        {categories.map((item) => {
          const ItemIcon = item.icon;
          return <button key={item.id} type="button" onClick={() => router.push(`/dien-thoai?category=${item.id}`)}
            aria-current={category === item.id ? 'page' : undefined}
            className={`flex shrink-0 items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold ${category === item.id ? 'bg-[#ffd400] text-black' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
            <ItemIcon className="h-4 w-4" />{item.name}<span className="rounded-full bg-black/10 px-1.5">200</span>
          </button>;
        })}
      </nav>
      <div className="rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 p-6 text-black shadow-sm">
        <h1 className="flex items-center gap-2 text-2xl font-black uppercase tracking-tight sm:text-3xl"><Icon className="h-8 w-8" />{current.name}</h1>
        <p className="mt-1 text-sm font-semibold">200 sản phẩm trong nhóm · Chọn hãng, giá và cấu hình để tìm mẫu phù hợp.</p>
      </div>
      <WebsiteCatalogShowcase key={category} category={category} initialSearch={params.get('search') || ''} />
    </main>
    <Footer />
  </div>;
}

export default function CategoryPhonePage() {
  return <Suspense fallback={<div className="p-8 text-center text-sm">Đang tải danh mục sản phẩm...</div>}>
    <CategoryContent />
  </Suspense>;
}
