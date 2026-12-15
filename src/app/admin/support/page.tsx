import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function SupportPage() {
  let tickets: { ticketCode: string; status: string; assignedTeam: string; createdAt: Date }[] = [];
  let unavailable = false;
  try {
    tickets = await prisma.supportTicket.findMany({ orderBy: { createdAt: 'desc' }, take: 100,
      select: { ticketCode: true, status: true, assignedTeam: true, createdAt: true } });
  } catch { unavailable = true; }
  return <div className="space-y-4">
    <div><h1 className="text-xl font-black">Phiếu hỗ trợ và chất lượng chatbot</h1>
      <p className="text-sm text-gray-600">Mã phiếu, trạng thái và loại yêu cầu được ghi trong database.</p></div>
    <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">Trang quản trị hiện dùng đăng nhập thử nghiệm. Thông tin liên hệ và nội dung khiếu nại được giữ trong database, chưa hiển thị tại đây cho đến khi có xác thực quản trị phía máy chủ.</p>
    {unavailable ? <p className="text-sm text-red-700">Chưa tải được phiếu hỗ trợ.</p> : <div className="overflow-x-auto rounded-xl border bg-white">
      <table className="min-w-full text-left text-sm"><thead className="bg-gray-100"><tr><th className="p-3">Mã phiếu</th><th className="p-3">Loại</th><th className="p-3">Trạng thái</th><th className="p-3">Thời gian</th></tr></thead>
        <tbody>{tickets.map((ticket) => <tr key={ticket.ticketCode} className="border-t"><td className="p-3 font-semibold">{ticket.ticketCode}</td><td className="p-3">{ticket.assignedTeam === 'CHATBOT_GAP' ? 'Câu chưa trả lời được' : ticket.assignedTeam === 'CHATBOT_FEEDBACK' ? 'Đánh giá câu trả lời' : 'Khiếu nại / cần nhân viên'}</td><td className="p-3">{ticket.status}</td><td className="p-3">{ticket.createdAt.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</td></tr>)}</tbody>
      </table>{!tickets.length && <p className="p-4 text-sm text-gray-500">Chưa có phiếu nào.</p>}
    </div>}
  </div>;
}
