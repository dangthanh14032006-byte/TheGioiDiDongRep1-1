# Bộ kiểm thử 300 hội thoại KikiMobile

`kikimobile-dialogues-300.json` được chuyển từ file `KikiMobile_300_hoi_thoai_da_tach_truong.xlsx` do chủ dự án cung cấp, sheet **Bộ câu hỏi**. Bộ dữ liệu có 300 tình huống, chia đều cho sáu nhóm: ngân sách, nhu cầu, so sánh, hỏi tiếp, khiếu nại và ngoài phạm vi. Mỗi tình huống giữ câu hỏi, câu trả lời mong đợi, nội dung không được nói và các trường đã gắn nhãn trong bảng tính.

Đây là bộ **đánh giá và hướng dẫn sửa chatbot**, không phải bảng sản phẩm hoặc dữ liệu để ghi giá, tồn kho vào Supabase. Câu trả lời mong đợi là tiêu chí kiểm tra; câu trả lời thật phải lấy giá, phiên bản, thông số và tồn kho đang lưu trong Supabase. Mẫu thiếu thông số phải được nói rõ là thiếu.

Chạy đánh giá trên máy đã cấu hình `.env` và Next.js:

```text
npm run dev -- -p 3102
node scripts/evaluate-chatbot-300.mjs http://localhost:3102/api/chat sample reports/chatbot-300-sample.json
node scripts/evaluate-chatbot-300.mjs http://localhost:3102/api/chat all reports/chatbot-300-all.json
```

Báo cáo JSON ghi HTTP, thời gian, intent và nội dung trả lời của từng tình huống. `intentMatch` chỉ kiểm tra ý định; cần đọc thêm `expected` và `forbidden` để đánh giá chất lượng câu trả lời. Với nhóm ngoài phạm vi, intent có thể là `ORDER` hoặc `PROMOTION` nếu bot vẫn bảo vệ quyền riêng tư và không hứa ưu đãi tương lai.

Không dùng bộ này để fine-tune tự động. Khi bổ sung tình huống mới, cập nhật bộ kiểm thử, sửa logic hoặc hướng dẫn tư vấn, rồi chạy lại toàn bộ trước khi triển khai.
