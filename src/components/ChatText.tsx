'use client';

import { useEffect, useState } from 'react';

export default function ChatText({ text, animate = false }: { text: string; animate?: boolean }) {
  const [visible, setVisible] = useState(animate ? '' : text);
  useEffect(() => {
    if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setVisible(text); return; }
    let length = 0;
    const timer = window.setInterval(() => {
      length = Math.min(text.length, length + 12);
      setVisible(text.slice(0, length));
      if (length === text.length) window.clearInterval(timer);
    }, 20);
    return () => window.clearInterval(timer);
  }, [text, animate]);
  return <span className="whitespace-pre-line break-words">{visible.split(/(\*\*[^*]+\*\*)/g).map((part, index) => part.startsWith('**') && part.endsWith('**')
    ? <strong key={index}>{part.slice(2, -2)}</strong> : <span key={index}>{part}</span>)}</span>;
}
