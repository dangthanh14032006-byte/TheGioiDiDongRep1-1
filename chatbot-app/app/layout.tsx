import './globals.css';

export const metadata = {
  title: 'Chatbot AI KikiMobile',
  description: 'Chatbot tư vấn sản phẩm mô phỏng cho đồ án KikiMobile.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="vi"><body>{children}</body></html>;
}
