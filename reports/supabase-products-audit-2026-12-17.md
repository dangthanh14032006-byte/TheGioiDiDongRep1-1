# Rà soát sản phẩm trong Supabase — 17/12/2026

Nguồn: truy vấn trực tiếp các bảng `Product`, `ProductVariant`, `Category`, `Brand`, `InventoryIMEI`. Số liệu chi tiết lưu trong `supabase-products-audit-2026-12-17.json`.

## Đã cập nhật trong Supabase

- Gắn `specs.isProjectData = true` và `specs.dataStatus = "Dữ liệu đồ án"` cho 1.000 sản phẩm sinh bởi `prisma/seed-20k.js` và 16 mẫu từ `src/data/mock-data.ts`.
- Cả **100.000/100.000** sản phẩm hiện có nhãn dữ liệu đồ án và chuỗi nguồn tạo dữ liệu trong `specs.source`.
- Bỏ mô tả khẳng định 1.000 bản ghi sinh tự động là hàng chính hãng từ Thế Giới Di Động và bỏ ưu đãi “Trả góp 0% - 1 đổi 1 30 ngày” do script tự gán.
- Không thay đổi giá, IMEI, SKU, danh mục, thương hiệu hoặc trạng thái đang hoạt động.

## Thống kê

| Chỉ tiêu | Kết quả |
|---|---:|
| Sản phẩm đang hoạt động | 100.000/100.000 |
| Điện thoại | 21.114 |
| Laptop | 19.835 |
| Smartwatch | 19.714 |
| Phụ kiện | 19.695 |
| Tablet | 19.642 |
| Biến thể có giá dương | 102.001/102.001 |
| Giá thấp nhất – cao nhất | 590.000–48.490.000đ |
| Sản phẩm có màn hình, pin, RAM và chip/CPU trong `specs` | 1.016 |
| Sản phẩm có thông số camera trong `specs` | 16 |
| Sản phẩm có trường sạc, cảm biến nhịp tim, kháng nước riêng trong `specs` | 0 |
| Sản phẩm có cặp nước sản xuất và URL nguồn xác minh | 0 |
| Tên lặp tiền tố hãng, ví dụ “OPPO OPPO” | 15.869 |

## Tồn kho và nguồn gốc

`ProductVariant.stockQuantity` cộng lại là **2.899.108**, nhưng bảng IMEI chỉ có **15.201** mã `IN_STOCK`. Trong đó 15.200 IMEI thuộc nhóm 1.000 sản phẩm sinh tự động; nhóm 98.984 sản phẩm còn lại có số lượng mô phỏng nhưng không có IMEI. Vì vậy số lượng trong biến thể chưa thể được diễn đạt như hàng vật lý sẵn bán tại chi nhánh.

98.984 sản phẩm có trường `specs.origin` được sinh theo quốc gia thương hiệu. Trường này không chứng minh nơi sản xuất/lắp ráp của từng mẫu hoặc lô hàng. **Không sản phẩm nào** có `manufacturingCountry` kèm `manufacturingSourceUrl`; không sản phẩm nào có URL nguồn riêng trong `specs.sourceUrl`.

## Việc nên xử lý tiếp

1. Làm sạch 15.869 tên lặp hãng; rà lại tên, dung lượng và giá của các mẫu sinh tự động trước khi cho bot ưu tiên gợi ý.
2. Thêm thông số có nguồn cho video, sạc, cảm biến nhịp tim, khả năng kháng nước và công suất loa theo đúng mẫu.
3. Nếu muốn trả lời nơi lắp ráp, lưu `manufacturingCountry` và URL nguồn kiểm chứng theo mẫu hoặc lô. Nếu không có, bot nên nói chưa xác minh.
4. Tách rõ số lượng mô phỏng và IMEI kho trong câu trả lời của chatbot.
