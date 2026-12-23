"""Create a traceable preliminary content review of the fixed exam log.

This is one assistant review, not either of the two independent human grades.
"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'reports/exam-30-v3-project-final.json'
OUTPUT = ROOT / 'reports/exam-30-assistant-review.csv'

# 2: direct, grounded and suitably qualified; 1: partly useful but missing
# a material explanation; 0: contradictory or unsupported.
PARTIAL = {
    'M11': 'Dung lượng 5.000 mAh hỗ trợ gợi ý nhưng chưa đủ bằng chứng về thời lượng pin thực tế.',
    'M12': 'Chỉ nêu độ phân giải camera; chưa có dữ liệu chống rung, cảm biến hoặc chất lượng ảnh để khẳng định chụp đẹp.',
    'M13': 'Đã nói rõ lọc theo thương hiệu, nhưng câu "máy Trung Quốc" còn mơ hồ giữa nguồn gốc hãng và nơi lắp ráp.',
    'M16': 'Có chuẩn IP67 trong dữ liệu nhưng chưa giải thích giới hạn kháng nước và điều kiện sử dụng.',
}

log = json.loads(SOURCE.read_text(encoding='utf-8'))
rows = []
for item in log['runs'][0]:
    reply = item['reply']
    grade = 1 if item['id'] in PARTIAL else 2
    note = PARTIAL.get(item['id'], 'Trả lời đúng trọng tâm theo dữ liệu đồ án và nêu giới hạn khi cần.')
    if item['id'] == 'H27' and '256GB' not in reply:
        grade, note = 0, 'Không tìm được phiên bản 256GB trong lượt trả lời.'
    if item['id'] == 'H28' and 'Samsung Galaxy A55' in reply:
        grade, note = 0, 'Đề xuất cùng dòng A55 làm lựa chọn rẻ hơn, gây mâu thuẫn.'
    if item['id'] == 'M15' and 'dung lượng pin danh định' not in reply:
        grade, note = 1, 'Đã liệt kê số liệu nhưng chưa kết luận pin và giá theo tiêu chí khách hỏi.'
    rows.append({
        'id': item['id'], 'mức độ': item['level'], 'câu hỏi': item['question'],
        'ý định': item['intent'], 'điểm tự động 0-2': item['score'],
        'điểm rà soát sơ bộ 0-2': grade, 'nhận xét': note,
        'ID nguồn': '; '.join(item['sourceIds']), 'câu trả lời': reply,
    })

with OUTPUT.open('w', encoding='utf-8-sig', newline='') as stream:
    writer = csv.DictWriter(stream, fieldnames=list(rows[0].keys()))
    writer.writeheader()
    writer.writerows(rows)

print(f'{OUTPUT}: {sum(row["điểm rà soát sơ bộ 0-2"] for row in rows)}/60, {len(rows)} câu; cần hai người chấm độc lập')
