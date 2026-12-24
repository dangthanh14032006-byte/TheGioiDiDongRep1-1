"""Fill the existing Đồ án 1 Word draft with measured, traceable results."""
import glob
import json
import statistics
from pathlib import Path
from docx import Document

ROOT = Path(__file__).resolve().parents[1]
base = ROOT / 'reports/bao-cao-do-an-1-kikimobile-ban-nhap.docx'
output = ROOT / 'reports/bao-cao-do-an-1-kikimobile-final-v2.docx'
doc = Document(base)
result = json.loads((ROOT / 'reports/exam-30-v3-final-after.json').read_text(encoding='utf-8'))
release = json.loads((ROOT / 'reports/exam-30-source-backed-f769a54.json').read_text(encoding='utf-8'))
rescore = json.loads((ROOT / 'reports/exam-30-v1-rescored-v3.json').read_text(encoding='utf-8'))
evidence = json.loads((ROOT / 'data/exam-evidence-v1.json').read_text(encoding='utf-8'))
first = release['runs'][0]
successful = [run for run in result['runs'] if sum(row['score'] for row in run) == 60]
good_times = [row['elapsedMs'] for run in successful for row in run]
good_times.sort()
median_ms = release['summary']['medianElapsedMs']
p95_ms = release['summary']['p95ElapsedMs']
baseline_score = rescore['summary'][0]['score']
variants = []
for name, label in [('v1-topk10', 'top K: 15 → 10'), ('v2-candidates8', 'Gemini: 12 → 8 ứng viên'),
                    ('v3-history4', 'lịch sử Gemini: 6 → 4'), ('v4-no-gemini', 'tắt Gemini')]:
    path = ROOT / f'reports/exam-30-{name}.json'
    if path.exists():
        item = json.loads(path.read_text(encoding='utf-8'))
        variants.append((label, item['summary']))

def replace_text(paragraph, value):
    if paragraph.runs:
        paragraph.runs[0].text = value
        for run in paragraph.runs[1:]:
            run.text = ''
    else:
        paragraph.add_run(value)

def para(index, value):
    replace_text(doc.paragraphs[index], value)

def cell(table, row, col, value):
    replace_text(doc.tables[table].cell(row, col).paragraphs[0], str(value))

para(18, 'Mục tiêu: tư vấn đúng mẫu và ngân sách, giữ ngữ cảnh khi hỏi tiếp, chỉ báo giá và số lượng từ Supabase, nói rõ dữ liệu đồ án. Bộ kiểm thử cố định gồm 30 câu và thang tự động 0–2 điểm/câu. Rà soát sơ bộ của trợ lý được tách khỏi phiếu hai người chấm độc lập; chưa có điểm chấm độc lập. Phép thử token ghi nhận mức dùng thực tế; chưa chứng minh được mục tiêu giảm 30% so với cấu hình gốc.')
para(20, 'Phạm vi là website KikiMobile và cơ sở dữ liệu Supabase. 100.000 sản phẩm đều thuộc dữ liệu đồ án; giá, số lượng và IMEI không chứng minh hàng vật lý. Không fine-tune Gemini. Tài liệu hãng chỉ dùng cho đúng mẫu có nguồn, không suy ra nơi lắp ráp từ quốc gia thương hiệu.')
para(23, 'Kiểm toán Supabase ghi nhận 100.000 Product, 102.001 ProductVariant và 16.002 IMEI. Các nhóm gồm 98.984 kiki-100k, 1.000 tgdd-prod và 16 mẫu khác. Cả 100.000 là dữ liệu đồ án; schema Product chưa có cột sourceUrl. Sau kiểm toán, 6 mẫu dùng thi được gắn metadata trang hãng trong specs. Nhóm đã đóng băng 30 câu kèm ID nguồn, và snapshot gồm 7 Product, 5 ProductVariant cùng 7 ReferenceProduct có URL hãng.')
para(27, 'Nguồn ngoài: 7 ReferenceProduct có URL trang hãng và 189 dòng chào giá bán lẻ trong CSV thu thập riêng; giá ngoài không được bot nhận là giá KikiMobile. 33 ExternalOffer đang ở Supabase là bảng tham khảo khác. Hồ sơ data/exam-product-source-audit.csv đối chiếu riêng 7 Product dùng thi. URL cũ của Galaxy A55 chuyển hướng nên đã thay bằng Samsung Newsroom; pin/sạc Redmi và camera/IP67 A55 có nguồn hãng gắn vào specs của đúng Product.')
para(29, 'Dữ liệu sản phẩm được tạo/nhập bằng script rồi lưu ở Supabase. File data/exam-30-v3.json khóa 10 câu dễ, 10 trung bình và 10 câu hỏi nối tiếp; data/exam-evidence-v1.json lưu ID, bản ghi, thời điểm cập nhật, URL nguồn khi có và SHA-256 của tập câu hỏi. Dữ liệu đồ án được tách khỏi thông số tham khảo có URL hãng.')
para(31, 'CSDL có 5 danh mục, 21 hãng (18 hãng có sản phẩm), 102.001 biến thể, 15.201 IMEI IN_STOCK và 801 SOLD. Website hiển thị 1.000 mẫu; chatbot có thể tra các bản ghi ngoài danh mục. Có 6 chi nhánh, 3 khuyến mãi miền và 100 đánh giá. Bảng Order và InstallmentRequest hiện trống; stockQuantity là số mô phỏng.')
para(34, 'Đã sửa 15.869 tên lặp tiền tố thương hiệu bằng script idempotent; kiểm tra sau cập nhật còn 0 tên cùng dạng. ID và slug giữ nguyên. Bản sao giá trị trước/sau nằm trong reports/brand-prefix-backup-2026-12-22T19-58-19-489Z.json.gz.')
para(35, '100.000 Product chưa có cột sourceUrl riêng. Chỉ 1.016 mẫu có đủ pin, màn hình, RAM và chip. Với 7 Product dùng thi, đã lưu metadata nguồn hãng trong specs của 6 mẫu: 5 nguồn khớp model hoặc dung lượng, 1 nguồn Dell ở mức họ máy và cấu hình tùy chọn. Hai Product Redmi Note 13 Pro và Galaxy A55 còn có chứng cứ theo nhu cầu trong examRecommendationEvidence. Tên pin Anker chưa khớp mã hãng nên chưa gắn URL. Giá/tồn kho vẫn là số liệu đồ án; nơi lắp ráp từng mẫu chưa có nguồn xác minh.')
para(39, 'Năm danh mục đã gắn Category/Brand trong Supabase. Tập chấm có 30 câu: 10 dễ, 10 trung bình và 10 câu nối tiếp trong cùng phiên. Câu chấm lưu ý định mong đợi, chuỗi bắt buộc, điều cấm, ID nguồn và giới hạn giá khi hỏi mẫu rẻ hơn. Có mẫu review cho hai người chấm độc lập.')
para(42, 'Không chia train/validation theo nghĩa fine-tune. Dữ liệu xây chỉ mục là 100.000 Product đồ án và các bảng liên quan; 300 tình huống cũ là tập phát triển để tìm lỗi; 30 câu v3 là tập đánh giá đóng băng. Bản v1/v2 của rubric và log gốc được lưu để thấy mọi sửa đổi tiêu chí.')
para(52, 'Cấu hình gốc: tối đa 8 tin lịch sử từ trình duyệt, tối đa 15 ứng viên tư vấn sau truy xuất, tối đa 12 ứng viên và 6 lượt gần nhất gửi Gemini; thường trả 3 mẫu. Máy chủ đo thời gian truy xuất, thời gian tổng và usageMetadata token của Gemini trên mọi nhánh trả lời. Các lỗi Gemini có fallback; lỗi Supabase phải được báo rõ, không tự dựng giá.')
para(53, 'Thử nghiệm một yếu tố trên cùng bộ 30 câu: v0 mặc định; v1 giảm top K 15→10; v2 giảm ứng viên Gemini 12→8; v3 giảm lịch sử Gemini 6→4; v4 tắt Gemini. Các biến thể chạy từ cùng bản build và cùng Supabase. Chấm tự động bằng intent, chuỗi nguồn, điều cấm và ngưỡng giá; đây chưa phải hai điểm chấm độc lập của con người.')
para(55, 'Giao diện chat tích hợp trong website chính. Bản mã mới đọc chứng cứ hãng theo đúng Product từ Supabase, nêu giới hạn của mAh/MP/IP và hỏi lại khi “máy Trung Quốc” mơ hồ. Lượt chạy 30 câu đạt 30/30 HTTP 200, 60/60 điểm tự động, 30/30 intent. Bốn câu mục tiêu đều qua kiểm thử trên Vercel. Rà soát nội dung sơ bộ của trợ lý tăng từ 56/60 lên 60/60 trên đúng 30 câu, chưa phải hai điểm chấm độc lập. Một lượt lặp trước đó gặp sự cố Supabase.')
para(63, 'So sánh câu trả lời lưu từ bản trước sửa và bản hiện tại bằng cùng rubric v3, không gọi lại API cho baseline. Bản trước đạt %d/60 điểm tự động; bản sau đạt 60/60 ở lượt đầu. Đây là cải tiến nhiều lỗi trong một lần sửa; các thử nghiệm v1–v4 bên dưới mới thay một yếu tố riêng. Điểm tự động đo sự khớp tiêu chí cố định, không tương đương độ chính xác tư vấn ngoài 30 câu.' % baseline_score)
para(67, 'Bản sau sửa đúng hai mẫu trong câu so sánh iPhone 15/S24 Ultra và kết luận rõ dung lượng pin danh định cùng chênh lệch giá. Khi khách hỏi A55 bản 256GB, bot tìm dòng tương ứng nhưng không khẳng định tồn kho vật lý. Câu hỏi mẫu rẻ hơn không còn đề xuất chính dòng A55 đang xem. Sự cố truy xuất ở lượt lặp trước được giữ trong log; tỷ lệ HTTP 200 không phản ánh chất lượng câu trả lời khi fallback.')
para(70, 'Bảng phương pháp phân biệt RAG có cấu trúc, quy tắc dự phòng, prompt thuần và fine-tune. Chỉ các phương pháp đã chạy cùng testset mới có điểm; không gán điểm cho prompt thuần hoặc fine-tune chưa triển khai. Giá và tồn kho chỉ lấy từ Supabase.')
para(73, 'Dự án chạy một model Gemini qua API và fallback quy tắc. Fallback không phải LLM thứ hai. Chưa có phép thử model ngôn ngữ thứ hai trên cùng testset; mục này được ghi là chưa thực hiện.')
para(76, 'Pipeline kết hợp regex, PostgreSQL full-text/trigram, Prisma và Gemini chọn ứng viên; câu trả lời giá/số lượng do máy chủ ghép từ dữ liệu. Bốn biến thể một yếu tố giúp đo tác động số ứng viên, lịch sử và việc dùng Gemini. Hiện chưa có pgvector hoặc fine-tune.')
para(77, '4.5. Đề xuất cải tiến riêng')
para(78, 'Hướng cải tiến có kiểm chứng: bổ sung nguồn hãng/chính sách khớp mã sản phẩm, gắn source_url và ngày lấy cho các bản ghi dùng thi, rồi thử tìm kiếm hybrid trên cùng tập câu hỏi. Không thay nguồn ngoài thành giá bán KikiMobile.')
para(80, 'Thí nghiệm đo được 60/60 điểm tự động, thời gian và token trên một lượt chạy bản mã mới. Rà soát sơ bộ của trợ lý tăng từ 56/60 lên 60/60 sau khi M11 có nguồn Xiaomi về pin/sạc, M12 có nguồn Samsung về OIS, M13 hỏi rõ quốc gia thương hiệu hay nơi lắp ráp, M16 có nguồn Samsung về IP67 và giới hạn sử dụng. Chưa có hai người chấm độc lập, chưa kiểm tra hết 100.000 Product; không suy rộng điểm tập 30 câu.')
para(85, 'Đã triển khai chatbot trên website, truy xuất Supabase, nhớ ngữ cảnh theo phiên và phân loại 21 ý định. Đã sửa 15.869 tên hãng lặp, đóng băng 30 câu và snapshot nguồn. Bản mã hiện tại đạt 60/60 điểm tự động cục bộ; bốn câu tư vấn có chứng cứ/giới hạn phù hợp trên Vercel; rà soát nội dung sơ bộ đạt 60/60. Một lượt lặp trước đó mất truy xuất; kết quả hai người chấm độc lập còn chờ.')
para(87, '100.000 sản phẩm là dữ liệu đồ án; 0 Product có URL nguồn riêng, nhiều tổ hợp phiên bản/giá mô phỏng chưa hợp lý. Chỉ 1.016 mẫu có đủ bốn trường thông số phổ biến; chưa có nguồn nơi lắp ráp cho từng máy; chưa có đơn hàng và điều kiện trả góp được xác nhận. Lượt thử thứ ba cho thấy rủi ro kết nối Supabase.')
para(89, 'Hai người chấm độc lập điền điểm 0–2 và ghi căn cứ nguồn vào file CSV; đối soát các câu bất đồng. Mở rộng kiểm chứng thông số ra ngoài hai Product vừa bổ sung, đặc biệt nơi lắp ráp và thời lượng pin thực tế. Kiểm tra giá/phiên bản bất thường, tải và kết nối Supabase; sau đó cân nhắc tìm kiếm hybrid trên cùng tập câu hỏi.')
para(97, 'Mã nguồn: https://github.com/dangthanh14032006-byte/TheGioiDiDongRep1-1. Website: https://kikimobile.vercel.app/. Phụ lục dữ liệu: data/exam-30-v3.json, data/exam-evidence-v1.json, data/exam-product-source-audit.csv, data/exam-recommendation-evidence.json; log: reports/exam-30-source-backed-f769a54.json; kiểm thử website: reports/exam-advice-source-backed-production.json; rà soát sơ bộ: reports/exam-30-assistant-review-v2.csv; phiếu hai người chấm độc lập: reports/exam-30-review-2-graders.csv. Không kèm DATABASE_URL hay GEMINI_API_KEY.')

cell(0, 1, 3, '15.869 tên đã sửa; còn 0 tên lặp đúng mẫu kiểm tra')
cell(0, 2, 3, '0 URL Product; không suy ra nguồn từ tên hãng')
for col, value in enumerate(['Chuẩn hóa tập chấm', '300 tình huống phát triển', '30 câu khóa', '10 dễ, 10 trung bình, 10 hỏi tiếp; có ID nguồn']):
    cell(0, 3, col, value)
for row, values in enumerate([
    ['Nguồn', 'Dữ liệu đồ án', '100.000 Product', 'Tìm kiếm và trả lời có nhãn'],
    ['Validation', 'Tập phát triển', '300 tình huống', 'Tìm lỗi; không dùng làm điểm thi cuối'],
    ['Test khóa', '10/10/10 câu', '30', 'Giữ nguyên câu hỏi; rubric v3 lưu riêng'],
], start=1):
    for col, value in enumerate(values): cell(2, row, col, value)

examples = {row['id']: row for row in first}
for row_num, case_id in [(1, 'M12'), (2, 'H27'), (3, 'M14')]:
    item = examples[case_id]
    cell(4, row_num, 1, item['question'])
    cell(4, row_num, 2, item['reply'][:170].replace('\n', ' '))
    cell(4, row_num, 3, f"{item['score']}/2 tự động")
cell(5, 1, 1, '60/60 tự động; 60/60 rà soát sơ bộ')
cell(5, 1, 2, 'Một lượt bản mã cuối; chưa có hai điểm chấm độc lập')
cell(5, 2, 1, 'Chưa tính')
cell(5, 2, 2, 'Intent 30/30 ở lượt đầu; thiếu ma trận lớp để báo F1')
cell(5, 4, 1, f'Trung vị {median_ms} ms; p95 {p95_ms} ms')
cell(5, 4, 2, 'Bản mã cuối: một lượt 30 câu; một lượt lặp trước đó lỗi truy xuất')
cell(5, 5, 1, '30/30 HTTP 200; 30/30 intent ở lượt đầu')
cell(5, 5, 2, 'HTTP 200 không chứng minh câu trả lời đúng')
cell(6, 1, 1, f'{baseline_score}/60')
cell(6, 1, 2, '60/60')
cell(6, 1, 3, f'+{60-baseline_score} điểm tự động')
cell(6, 2, 1, 'Xem log baseline')
cell(6, 2, 2, '20/20')
cell(6, 2, 3, 'Baseline được chấm lại cùng rubric v3')
cell(6, 3, 1, 'Chưa có usage toàn nhánh')
cell(6, 3, 2, f"{release['summary']['reportedInputTokens'] + release['summary']['reportedOutputTokens']} token bản cuối")
cell(6, 3, 3, 'Token do Gemini API báo; baseline thiếu telemetry')
cell(6, 4, 1, 'Chưa có ba lượt đo')
cell(6, 4, 2, f'Trung vị {median_ms} ms')
cell(6, 4, 3, 'Không kết luận nhanh hơn vì baseline thiếu phép đo tương đương')
cell(7, 1, 0, 'So sánh iPhone 15 và Samsung Galaxy S24 Ultra')
cell(7, 1, 1, 'Lấy nhầm Galaxy S24 64GB, thiếu dữ liệu pin')
cell(7, 1, 2, 'Đúng S24 Ultra 5G; pin 5.000 mAh, giá đồ án 28.990.000đ')
cell(7, 2, 0, 'Cho thêm mẫu Samsung rẻ hơn cùng tầm giá')
cell(7, 2, 1, 'Mất ngân sách hoặc đưa dòng Z Fold/Flip giá mô phỏng bất thường')
cell(7, 2, 2, 'Giữ trần 7.911.000đ và ưu tiên dòng phổ thông; vẫn là dữ liệu đồ án')
cell(8, 2, 1, '60/60 tự động ở lượt đầu')
cell(8, 2, 3, f'{median_ms} ms (2 lượt đủ dữ liệu)')
cell(9, 1, 2, '60/60 tự động ở lượt đầu')
cell(9, 1, 4, f'{median_ms} ms (2 lượt đủ dữ liệu)')
cell(9, 1, 5, f"{release['summary']['reportedInputTokens']} token vào, {release['summary']['reportedOutputTokens']} token ra ở bản cuối")

if variants:
    table = doc.add_table(rows=1, cols=4)
    table.style = doc.tables[6].style
    for col, value in enumerate(['Biến thể một yếu tố', 'Điểm / 60', 'Token vào + ra', 'Trung vị (ms)']): table.cell(0, col).text = value
    for label, summary in variants:
        row = table.add_row().cells
        values = [label, f"{summary['automaticScore']}/{summary['maximumScore']}",
                  str(summary['reportedInputTokens'] + summary['reportedOutputTokens']), str(summary['medianElapsedMs'])]
        for col, value in enumerate(values): row[col].text = value
    doc.paragraphs[69]._p.addprevious(table._tbl)
    para(68, 'Bốn biến thể một yếu tố được ghi trong bảng dưới. Mỗi biến thể mới chạy một lượt 30 câu; số đo thời gian cần lặp thêm nếu dùng để kết luận chênh lệch nhỏ.')

redundant_heading = doc.paragraphs[82]._element
redundant_heading.getparent().remove(redundant_heading)
doc.save(output)
print(output)
