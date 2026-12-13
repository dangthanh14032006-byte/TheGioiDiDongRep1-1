import './globals.css';

export const metadata = {
  title: 'Kiểm thử Chatbot AI KikiMobile',
  description: 'Ứng dụng kiểm thử chatbot độc lập với website bán hàng.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="vi"><body>{children}</body></html>;
}
