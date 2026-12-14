export async function streamChat(body: unknown, signal: AbortSignal, onDelta: (text: string, metadata: Record<string, unknown>) => void) {
  const response = await fetch('/api/chat-stream', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(typeof error.error === 'string' ? error.error : 'Máy chủ đang bận. Vui lòng thử lại.');
  }
  if (!response.body) throw new Error('Chưa nhận được nội dung phản hồi.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = '';
  let answer = '';
  let metadata: Record<string, unknown> = {};
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    pending += decoder.decode(value, { stream: true });
    const lines = pending.split('\n');
    pending = lines.pop() || '';
    for (const line of lines) {
      if (!line) continue;
      const event = JSON.parse(line);
      if (event.type === 'meta') metadata = event.data || {};
      if (event.type === 'delta') {
        answer += String(event.text || '');
        onDelta(answer, metadata);
      }
    }
  }
  return { ...metadata, reply: answer };
}
