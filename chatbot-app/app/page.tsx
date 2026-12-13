import { ChatbotTestConsole } from '../../src/app/chatbot-test/page';

export default function Page() {
  return <ChatbotTestConsole websiteHref={process.env.NEXT_PUBLIC_WEBSITE_URL || 'https://kikimobile.vercel.app'} />;
}
