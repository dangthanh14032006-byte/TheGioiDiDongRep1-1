# Gói dữ liệu raw/ và clean/ — KikiMobile Chatbot

Đóng gói theo chuẩn đồ án kết thúc môn ngày 2026-12-25.

## Cấu trúc thư mục
- `data/raw/verified-vn-products-2024-2026.csv`: 189 dòng giá công khai CellphoneS & TGDĐ (quan sát 15/12/2026, chưa nạp Supabase).
- `data/raw/exam-product-source-audit.csv`: 7 bản ghi đối chiếu nguồn hãng cho bộ kiểm thử 30 câu.
- `data/raw/exam-evidence-v1.json`: ảnh chụp dữ liệu Supabase đối chiếu bộ `exam-30-v3` (SHA-256: `4ff31abbf6ea59cc455cae40a8aa76570e934172367a0f4b8c3c624b7977fce2`).
- `data/raw/brand-prefix-before-sample.json`: 10 mẫu trước khi bỏ tiền tố hãng lặp (tổng 15869 dòng đã làm sạch trong backup).
- `data/clean/verified-retailer-records.csv` / `.jsonl`: 189 dòng đã chuẩn hóa schema `id, title, source_url, topic, year, updated_at`.
- `data/clean/manufacturer-specs-records.jsonl`: 7 dòng đối chiếu hãng (6/7 có URL nguồn chính hãng).
- `data/clean/brand-prefix-after-sample.json`: 10 cặp trước/sau làm sạch tiền tố hãng lặp (`slug` giữ nguyên).
- `data/clean/dataset-stats.json`: thống kê định lượng toàn bộ dữ liệu.

## Lưu ý trung thực
- Tập 100.000 sản phẩm trên Supabase gắn cờ `isProjectData=true` (dữ liệu đồ án), không có URL nguồn riêng từng dòng.
- 189 dòng CSV là giá bán lẻ công khai tham khảo, **không phải** giá bán KikiMobile.
- Cột `manufacturing_country` để trống toàn bộ 189 dòng do nguồn không công bố nơi lắp ráp; không suy ra từ quốc gia thương hiệu.
