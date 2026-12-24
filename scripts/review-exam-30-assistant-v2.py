"""Update the preliminary assistant review against the source-backed exam run.

This reuses the prior 26 content judgments and revisits the four changed replies.
It is not an independent human grading pass.
"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
prior_path = ROOT / 'reports/exam-30-assistant-review.csv'
log_path = ROOT / 'reports/exam-30-source-backed-f769a54.json'
output = ROOT / 'reports/exam-30-assistant-review-v2.csv'

with prior_path.open(encoding='utf-8-sig', newline='') as stream:
    prior = {row['id']: row for row in csv.DictReader(stream)}
log = json.loads(log_path.read_text(encoding='utf-8'))

revised = {
    'M11': (['Xiaomi công bố', 'thời lượng dùng thực tế', 'www.mi.com'],
            'Có thông số pin/sạc từ Xiaomi; nói rõ chưa đo thời lượng thực tế và giá là dữ liệu đồ án.'),
    'M12': (['Samsung công bố', 'OIS', 'ảnh chụp thử', 'news.samsung.com'],
            'Có bằng chứng OIS từ Samsung cho đúng dòng; không đồng nhất số MP với chất lượng ảnh thực tế.'),
    'M13': (['thương hiệu Trung Quốc', 'nơi lắp ráp', 'Anh/Chị muốn lọc'],
            'Giải thích cách hiểu theo quốc gia thương hiệu và hỏi lại trước khi khẳng định nơi lắp ráp.'),
    'M16': (['Samsung công bố', 'IP67', 'điều kiện thử nghiệm', 'theo thời gian', 'news.samsung.com'],
            'Có nguồn Samsung về IP67 và điều kiện thử; không cam kết an toàn trong mọi tình huống.'),
}

rows = []
for item in log['runs'][0]:
    row = prior[item['id']].copy()
    row['câu trả lời'] = item['reply']
    row['điểm tự động 0-2'] = str(item['score'])
    if item['id'] in revised:
        required, note = revised[item['id']]
        passed = all(value in item['reply'] for value in required)
        row['điểm rà soát sơ bộ 0-2'] = '2' if passed else '1'
        row['nhận xét'] = note if passed else f'Cần kiểm tra lại: thiếu {", ".join(value for value in required if value not in item["reply"])}.'
    rows.append(row)

with output.open('w', encoding='utf-8-sig', newline='') as stream:
    writer = csv.DictWriter(stream, fieldnames=list(rows[0].keys()))
    writer.writeheader()
    writer.writerows(rows)

score = sum(int(row['điểm rà soát sơ bộ 0-2']) for row in rows)
print(f'{output}: {score}/60; rà soát sơ bộ của trợ lý, chưa có hai người chấm độc lập')
