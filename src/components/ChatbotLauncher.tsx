'use client';

import { usePathname } from 'next/navigation';
import ChatbotWidget from './ChatbotWidget';

export default function ChatbotLauncher() {
  const pathname = usePathname();
  return pathname === '/chatbot-test' ? null : <ChatbotWidget />;
}
