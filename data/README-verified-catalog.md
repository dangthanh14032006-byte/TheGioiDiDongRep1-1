# Danh mục giá công khai có nguồn (2024–2026)

Tệp chính: `verified-vn-products-2024-2026.csv`. Tệp thống kê: `verified-vn-products-2024-2026.summary.json`.

Ngày quan sát: **15/12/2026** tại Việt Nam. Hiện có **189 dòng báo giá** ở năm nhóm: điện thoại, laptop, tablet, smartwatch và phụ kiện. Đây là giá công khai từ **CellphoneS** và **Thế Giới Di Động**, không phải giá bán của KikiMobile. Trình thu thập cũng kiểm tra FPT Shop nhưng không đưa các giá có hạn hiệu lực đã qua ngày quan sát vào CSV.

## Tiêu chuẩn giữ một dòng

- Tên và giá VND phải xuất hiện trong `schema.org/Product` hoặc `ProductGroup` + `Offer` trên trang nhà bán lẻ.
- Giá phải lớn hơn 0 và không quá 50.000.000 đồng; giá có `priceValidUntil` trước ngày quan sát bị loại.
- Mỗi dòng có URL sản phẩm, nhà bán lẻ, ngày quan sát và mã SKU nếu trang cung cấp. Cùng mẫu ở hai nhà bán lẻ là hai báo giá riêng.
- `brand_origin_country` là quốc gia trụ sở/pháp nhân thương hiệu, có URL của hãng ở `brand_origin_source_url`. Nó **không** chứng minh sản phẩm được lắp ráp tại quốc gia đó.
- `manufacturing_country` chỉ được điền khi trang sản phẩm công bố cụ thể. Hiện cả 189 dòng đều trống ở cột này. Có 17 dòng chưa đủ nguồn xác minh quốc gia thương hiệu.
- Giá 0 đồng thường không phải một báo giá bán hợp lệ nên không được tạo thành sản phẩm giả để lấp phân khúc. Giá thấp nhất có nguồn trong tệp hiện là 39.000 đồng.

## Phạm vi thời gian và quy mô

CSV hiện chỉ có ảnh chụp giá từ **2026**, không có giá lịch sử 2024–2025 được xác minh. Tên tệp biểu thị khoảng thời gian được phép thu thập, không ngụ ý đủ cả ba năm. Muốn bổ sung giá quá khứ cần trang lưu trữ hoặc bản xuất có thời điểm và URL chứng minh.

Script `../scripts/collect-verified-vn-catalog.mjs` chặn ở **100.000 dòng** và cho đặt giới hạn bằng `--max-rows=100000`. Số dòng thực tế tùy trang công khai còn truy cập được và có báo giá hợp lệ; chạy lại không bảo đảm đạt 100.000. Ví dụ:

```powershell
node scripts/collect-verified-vn-catalog.mjs --max-pages=300 --max-rows=100000 --output=data/verified-vn-products-new.csv
```

File này chưa được nhập vào Supabase. Trước khi dùng cho chatbot, cần ánh xạ sản phẩm theo SKU/phiên bản, giữ nhãn **giá nhà bán lẻ tham khảo**, và không gọi giá này là giá KikiMobile.
