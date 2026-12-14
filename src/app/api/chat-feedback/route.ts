import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';

export const runtime = 'nodejs';
const schema = z.object({ rating: z.enum(['up', 'down']), question: z.string().max(1000), answer: z.string().max(2000) });
const attempts = new Map<string, { count: number; until: number }>();

function redact(text: string) {
  return text.replace(/\b0\d{9,10}\b/g, '[số điện thoại]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\b\d{15}\b/g, '[IMEI]');
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0] || 'anonymous';
  const now = Date.now();
  const entry = attempts.get(ip);
  if (entry && entry.until > now && entry.count >= 10) return NextResponse.json({ error: 'Vui lòng thử lại sau.' }, { status: 429 });
  attempts.set(ip, { count: entry && entry.until > now ? entry.count + 1 : 1, until: entry && entry.until > now ? entry.until : now + 60_000 });
  let body: unknown;
  try { const raw = await request.text(); if (raw.length > 4000) return NextResponse.json({ error: 'Nội dung quá dài.' }, { status: 413 }); body = JSON.parse(raw); }
  catch { return NextResponse.json({ error: 'Dữ liệu không hợp lệ.' }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Dữ liệu không hợp lệ.' }, { status: 400 });
  try {
    await prisma.supportTicket.create({ data: {
      ticketCode: `FB-${randomUUID().slice(0, 12).toUpperCase()}`,
      issueSummary: redact(`${parsed.data.rating === 'up' ? 'Hữu ích' : 'Chưa hữu ích'} | Hỏi: ${parsed.data.question.slice(0, 300)} | Đáp: ${parsed.data.answer.slice(0, 400)}`),
      severity: 'LOW', status: 'OPEN', assignedTeam: 'CHATBOT_FEEDBACK',
    } });
    return NextResponse.json({ saved: true });
  } catch { return NextResponse.json({ error: 'Chưa lưu được đánh giá.' }, { status: 503 }); }
}
