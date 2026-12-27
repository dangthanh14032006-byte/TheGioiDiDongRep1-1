# Kiểm tra website và chatbot KikiMobile

Ngày kiểm tra: 2026-12-27. Môi trường: `https://kikimobile.vercel.app` và bản build local.

## Kết quả

| Hạng mục | Kết quả |
|---|---|
| Build Next.js, kiểm tra TypeScript | Đạt |
| Trang chủ, danh mục, chi tiết sản phẩm, giỏ hàng, tra cứu, trả góp, đăng nhập, kho sản phẩm, đăng nhập quản trị | HTTP 200 |
| Kết nối Supabase | `/api/db-status`: `connected: true` |
| Danh mục website | 5 nhóm được lấy từ API; 200 sản phẩm mỗi nhóm, 24 sản phẩm/trang |
| Danh mục AI điện thoại | API báo 21.114 bản ghi, 20 sản phẩm/trang ở truy vấn kiểm tra |
| Bộ 30 câu hỏi đồ án | 30/30 HTTP 200; 30/30 đúng intent; 60/60 điểm tự động khi gửi cách nhau 2,6 giây |
| Hội thoại nhiều lượt | 12/12 kịch bản; 39/39 lượt đạt tiêu chí tự động |
| Hồi quy cục bộ sau sửa | 7/7 tình huống đạt |
| Link sản phẩm được chatbot đưa ra | Hai link lấy mẫu mở HTTP 200 |

Chi tiết: [30 câu](current-website-exam-30-paced.md), [hội thoại nhiều lượt](current-website-multiturn-paced.md).

## Lỗi đã sửa

1. Bài test gửi 30 câu liên tiếp đụng giới hạn 25 yêu cầu/phút của API, làm 5 câu cuối trả HTTP 429. Thêm nhịp gửi tùy chọn qua `CHAT_TEST_DELAY_MS`; giới hạn API vẫn được giữ.
2. Câu hỏi tồn kho theo màu có thể chọn sai màu từ các sản phẩm tạo hàng loạt. Tìm kiếm tên sản phẩm nay ưu tiên màu được hỏi; “Xanh lá” và “Xanh dương” được phân biệt.
3. Câu “còn mấy máy?” đôi khi bị phân loại `GENERAL`. Bổ sung nhận diện `INVENTORY`.
4. Số lượng tạo cho đồ án từng hiện như tồn kho thật. Câu trả lời nay ghi rõ “tồn kho mô phỏng cho đồ án”.
5. Hai kỳ vọng trong bộ hồi quy đã cũ sau khi nguồn thông số và câu chữ chatbot thay đổi; cập nhật theo phản hồi hiện tại.

## Giới hạn còn lại

- Điểm tự động kiểm tra intent và các điều kiện định trước, chưa thay thế đánh giá thủ công về chất lượng tư vấn.
- Danh mục tạo hàng loạt có một số tổ hợp tên máy, màu, dung lượng thiếu tự nhiên; cần rà soát dữ liệu trước khi xem là dữ liệu thị trường đã xác minh.
- Gemini có thể trả lỗi giới hạn/quá tải; bot có nhánh dự phòng, nhưng chất lượng ngôn ngữ của nhánh này cần đánh giá riêng.
- Công cụ trình duyệt trong phiên kiểm tra không gắn được tab, nên chưa kiểm chứng trực quan bố cục, thao tác giỏ hàng, thanh toán và màn quản trị. Kết quả HTTP 200 chỉ xác nhận tuyến trang/API phản hồi.
