# Đánh giá chatbot KikiMobile theo 300 hội thoại

Nguồn: `KikiMobile_300_hoi_thoai_da_tach_truong.xlsx` do chủ dự án cung cấp. Kiểm thử trên `/api/chat` với dữ liệu Supabase hiện tại. Đây là đánh giá hội thoại, không phải fine-tune trọng số Gemini.

| Nhóm | Số câu | HTTP 200 ở lượt toàn bộ | Intent khớp ở lượt toàn bộ |
| --- | ---: | ---: | ---: |
| Ngân sách | 50 | 50 | 50 |
| Nhu cầu | 50 | 50 | 50 |
| So sánh | 50 | 50 | 48 |
| Hỏi tiếp | 50 | 48 | 45 |
| Khiếu nại | 50 | 50 | 47 |
| Ngoài phạm vi | 50 | 50 | 44 |
| **Tổng** | **300** | **298** | **284** |

Hai câu hỏi tiếp bị quá thời gian trong lượt toàn bộ là `HT13` và `HT19`; cả hai trả HTTP 200 khi chạy lại riêng. Các trường hợp nhận diện sai còn lại được sửa theo nhóm: tên hai máy có nhiều từ (`SS16`, `SS34`), đổi hãng (`HT05`, `HT25`, `HT40`), khiếu nại (`KN26`, `KN31`, `KN46`), bảo vệ dữ liệu nội bộ và nội dung ngoài phạm vi (`NP20`, `NP23`, `NP25`, `NP30`, `NP32`, `NP46`). Sau sửa, 18 tình huống trọng điểm chạy trên bản build production cục bộ đều trả HTTP 200 và đúng intent.

Các thay đổi chính:

- Nhận diện nhu cầu kèm ngân sách là tư vấn; tách truy vấn từng tên máy khi so sánh để tránh truy vấn rộng vào danh mục lớn.
- Giữ ngân sách và nhu cầu khi khách hỏi “rẻ hơn chút”; loại hãng vừa giới thiệu khi khách muốn đổi hãng.
- Nhận diện lỗi thanh toán, hộp/seal, nóng máy và chuyển nhân viên; không hứa hoàn tiền trước khi kiểm tra.
- Trả lời gọn và đúng phạm vi cho câu ngoài ngành, mạo danh admin, giá nhập, thông tin thẻ và câu hỏi về chatbot.

**Giới hạn còn lại:** Điểm intent không chứng minh câu trả lời tư vấn đã đúng mọi thông số. Nhiều sản phẩm trong Supabase là dữ liệu đồ án, thiếu thông số hoặc có giá/phiên bản chưa hợp lý; bot chỉ có thể nêu rõ dữ liệu thiếu. Lượt toàn bộ chưa được chạy lại sau mọi bản vá, nên không suy ra tỷ lệ đạt 300/300 từ 18 câu hồi quy. Cần rà chất lượng danh mục và chạy lại toàn bộ trong môi trường triển khai để đo độ trễ thực tế.

Chi tiết từng câu: `chatbot-300-all-after.json`; kết quả hồi quy: `chatbot-300-regressions.json` và `chatbot-300-production-check.json`.
