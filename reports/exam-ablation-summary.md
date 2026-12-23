# Thử nghiệm một yếu tố trên 30 câu

Bộ câu hỏi: exam-30-v3. Mỗi biến thể dùng cùng câu hỏi và rubric. v1 giảm top K 15→10; v2 giảm ứng viên Gemini 12→8; v3 giảm lịch sử Gemini 6→4; v4 tắt Gemini. Mỗi biến thể thay đúng một tham số so với v0.

| Cấu hình | Điểm / 60 | Token vào + ra | Trung vị ms | Ghi chú |
|---|---:|---:|---:|---|
| Bản trước sửa | 50/60 | Chưa đủ telemetry | Không so sánh | Chấm lại câu trả lời cũ bằng rubric v3 |
| v0 hiện tại | 60/60 | 4673 | 3008 | 2/3 lần đạt; lần 3 lỗi Supabase |
| v1-topk10 | 60/60 | 4196 | 1015 | Một lần chạy |
| v2-candidates8 | 60/60 | 4973 | 971 | Một lần chạy |
| v3-history4 | 60/60 | 4921 | 1088 | Một lần chạy |
| v4-no-gemini | 60/60 | 0 | 1053 | Một lần chạy |

- v0: lượt 1 và 2 đạt 60/60; lượt 3 trả fallback do Supabase không truy xuất được (vẫn HTTP 200). Lượt 3 không được tính là đạt.
- Điểm 0–2 là chấm chuỗi/intent/giá tự động, chưa có hai người chấm tay.
- v4 không dùng Gemini vẫn đạt 60/60. Bộ câu hỏi này chưa chứng minh lợi ích tăng độ đúng của Gemini.
- Số đo thời gian và token giữa các biến thể chỉ có một lần chạy; không kết luận chênh lệch nhỏ. Không quy đổi ra tiền vì chưa xác nhận đơn giá áp dụng cho model/tài khoản.
- Dữ liệu giá và số lượng trong Supabase là dữ liệu đồ án. 0 Product có URL nguồn riêng; không suy rộng kết quả cho giá thị trường thực.
