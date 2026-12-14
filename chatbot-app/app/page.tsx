import { ChatbotTestConsole } from '../../src/components/ChatbotTestConsole';

export default function Page() {
  return <ChatbotTestConsole websiteHref={process.env.NEXT_PUBLIC_WEBSITE_URL || 'https://kikimobile.vercel.app'} catalogHref="/1000-san-pham" />;
}
