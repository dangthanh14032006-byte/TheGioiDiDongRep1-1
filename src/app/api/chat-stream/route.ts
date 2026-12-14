import { NextRequest } from 'next/server';
import { POST as chatPost } from '../chat/route';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const result = await chatPost(request);
  if (!result.ok) return result;
  const payload = await result.json();
  const reply = String(payload.reply || '');
  const { reply: _reply, ...metadata } = payload;
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      controller.enqueue(encoder.encode(`${JSON.stringify({ type: 'meta', data: metadata })}\n`));
      for (let offset = 0; offset < reply.length; offset += 48) {
        controller.enqueue(encoder.encode(`${JSON.stringify({ type: 'delta', text: reply.slice(offset, offset + 48) })}\n`));
        await new Promise((resolve) => setTimeout(resolve, 15));
      }
      controller.enqueue(encoder.encode(`${JSON.stringify({ type: 'done' })}\n`));
      controller.close();
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' } });
}
