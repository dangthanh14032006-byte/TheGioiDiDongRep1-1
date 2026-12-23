// Public retailer offers only. No synthetic products, prices, reviews or stock.
// node scripts/collect-verified-vn-catalog.mjs --max-pages=300 --max-rows=100000
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const OUTPUT = resolve(process.argv.find((arg) => arg.startsWith('--output='))?.split('=')[1] || 'data/verified-vn-products-2024-2026.csv');
const MAX_ROWS = Math.min(100_000, Number(process.argv.find((arg) => arg.startsWith('--max-rows='))?.split('=')[1] || 100_000));
const MAX_PAGES = Math.min(10_000, Number(process.argv.find((arg) => arg.startsWith('--max-pages='))?.split('=')[1] || 300));
if (!Number.isInteger(MAX_ROWS) || MAX_ROWS < 1 || !Number.isInteger(MAX_PAGES) || MAX_PAGES < 1) throw new Error('Giới hạn trang hoặc dòng không hợp lệ.');

const origins = {
  apple: { country: 'Mỹ', url: 'https://investor.apple.com/faq/default.aspx' },
  samsung: { country: 'Hàn Quốc', url: 'https://images.samsung.com/is/content/samsung/assets/global/ir/docs/2025_4Q_Interim_Report.pdf' },
  xiaomi: { country: 'Trung Quốc', url: 'https://ir.mi.com/system/files-encrypted/nasdaq_kms/assets/2024/09/26/5-16-23/XIAOMI%202024%20INTERIM%20REPORT-ENG.pdf' },
  redmi: { country: 'Trung Quốc', url: 'https://www.mi.com/global/about/' },
  poco: { country: 'Trung Quốc', url: 'https://www.mi.com/global/about/' },
  dell: { country: 'Mỹ', url: 'https://www.dell.com/en-us/blog/authors/dell-technologies/' },
  asus: { country: 'Đài Loan', url: 'https://www.asus.com/event/Investor/about_profile' },
  sony: { country: 'Nhật Bản', url: 'https://www.sony.com/en/SonyInfo/CorporateInfo/data/' },
  anker: { country: 'Trung Quốc', url: 'https://www.anker.com/ca/about-us' },
  garmin: { country: 'Mỹ', url: 'https://www.garmin.com/en-US/blog/general/garmin-chosen-for-made-in-kansas-program/' },
  lenovo: { country: 'Trung Quốc/Mỹ', url: 'https://www.lenovo.com/hk/en/about/locations/' },
  huawei: { country: 'Trung Quốc', url: 'https://www.huawei.com/en/media-center/company-facts' },
  oppo: { country: 'Trung Quốc', url: 'https://www.oppo.com/content/dam/oppo_com/common/mkt/footer/2024-OPPO-Sustainability-Report-EN.pdf' },
  acer: { country: 'Đài Loan', url: 'https://www.acer.com/corporate/en/investor-relations' },
  hp: { country: 'Mỹ', url: 'https://www.hp.com/us-en/contact-hp/office-locations.html' },
  ugreen: { country: 'Trung Quốc', url: 'https://www.ugreen.com/en-gb/pages/impressum' },
  logitech: { country: 'Thụy Sĩ', url: 'https://www.logitech.com/content/dam/logitech/en/sustainability/pdf/resources/fy24-gri-content-index-for-web.pdf' },
};

const seeds = [
  ['CellphoneS', 'dien-thoai', 'https://cellphones.com.vn/mobile.html'],
  ['CellphoneS', 'laptop', 'https://cellphones.com.vn/laptop.html'],
  ['CellphoneS', 'tablet', 'https://cellphones.com.vn/tablet.html'],
  ['CellphoneS', 'smartwatch', 'https://cellphones.com.vn/do-choi-cong-nghe.html'],
  ['CellphoneS', 'phu-kien', 'https://cellphones.com.vn/phu-kien.html'],
  ['Thế Giới Di Động', 'dien-thoai', 'https://www.thegioididong.com/dtdd'],
  ['Thế Giới Di Động', 'laptop', 'https://www.thegioididong.com/laptop'],
  ['Thế Giới Di Động', 'tablet', 'https://www.thegioididong.com/may-tinh-bang'],
  ['Thế Giới Di Động', 'smartwatch', 'https://www.thegioididong.com/dong-ho-thong-minh'],
  ['Thế Giới Di Động', 'phu-kien', 'https://www.thegioididong.com/phu-kien'],
  ['FPT Shop', 'dien-thoai', 'https://fptshop.com.vn/dien-thoai'],
  ['FPT Shop', 'laptop', 'https://fptshop.com.vn/may-tinh-xach-tay'],
  ['FPT Shop', 'tablet', 'https://fptshop.com.vn/may-tinh-bang'],
  ['FPT Shop', 'smartwatch', 'https://fptshop.com.vn/dong-ho-thong-minh'],
  ['FPT Shop', 'phu-kien', 'https://fptshop.com.vn/phu-kien'],
  ['GearVN', 'laptop', 'https://gearvn.com/collections/laptop-asus'],
];
const directProducts = [
  ['Thế Giới Di Động', 'dien-thoai', 'https://www.thegioididong.com/dtdd/iphone-16'],
  ['Thế Giới Di Động', 'laptop', 'https://www.thegioididong.com/laptop/hp-240r-g10-core-5-120u-c3ru7at'],
  ['Thế Giới Di Động', 'tablet', 'https://www.thegioididong.com/may-tinh-bang/ipad-11-wifi-128gb'],
  ['Thế Giới Di Động', 'smartwatch', 'https://www.thegioididong.com/dong-ho-thong-minh/huawei-watch-5-46mm'],
  ['Thế Giới Di Động', 'phu-kien', 'https://www.thegioididong.com/tai-nghe/airpods-5'],
  ['Thế Giới Di Động', 'phu-kien', 'https://www.thegioididong.com/tai-nghe/tai-nghe-bluetooth-chup-tai-sony-wh1000xm6'],
  ['CellphoneS', 'tablet', 'https://cellphones.com.vn/may-tinh-bang-samsung-galaxy-tab-s10-plus-wifi.html'],
  ['CellphoneS', 'smartwatch', 'https://cellphones.com.vn/do-choi-cong-nghe/dong-ho-thong-minh-garmin-venu-2s.html'],
  ['CellphoneS', 'phu-kien', 'https://cellphones.com.vn/tai-nghe-chup-tai-sony-wh-1000xm5.html'],
  ['FPT Shop', 'dien-thoai', 'https://fptshop.com.vn/dien-thoai/iphone-17-pro-max-256gb?sku=00921801'],
  ['GearVN', 'laptop', 'https://gearvn.com/products/laptop-asus-expertbook-p1403cva-c3u08-50w'],
];

const fields = ['id', 'category', 'product_name', 'brand', 'brand_origin_country', 'brand_origin_source_url', 'manufacturing_country', 'price_vnd', 'seller', 'seller_region', 'sku', 'condition', 'price_valid_until', 'observed_at_vn', 'product_source_url', 'evidence_type'];
const todayVN = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
if (todayVN < '2024-01-01' || todayVN > '2026-12-31') throw new Error('Tệp chỉ nhận quan sát trong giai đoạn 2024–2026.');

const hostBySeller = { CellphoneS: 'cellphones.com.vn', 'Thế Giới Di Động': 'www.thegioididong.com', 'FPT Shop': 'fptshop.com.vn', GearVN: 'gearvn.com' };
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const clean = (value) => String(value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const hash = (value) => createHash('sha256').update(value).digest('hex').slice(0, 20);
const csv = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;

async function fetchHtml(url) {
  const response = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; CatalogResearch/1.0)', accept: 'text/html' }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const type = response.headers.get('content-type') || '';
  if (!type.includes('text/html')) throw new Error(`Không phải HTML: ${type}`);
  return response.text();
}

function sameRetailer(url, seller) {
  try { return new URL(url).hostname === hostBySeller[seller]; } catch { return false; }
}

function normalUrl(href, base, seller) {
  try {
    const url = new URL(href.replaceAll('&amp;', '&'), base);
    if (url.protocol !== 'https:' || !sameRetailer(url.href, seller)) return null;
    for (const key of [...url.searchParams.keys()]) if (!['sku', 'code', 'product_id'].includes(key)) url.searchParams.delete(key);
    url.hash = '';
    return url.href;
  } catch { return null; }
}

function candidateLinks(html, base, seller, category) {
  const paths = { 'dien-thoai': /\/dtdd\/|\/dien-thoai\/|iphone|galaxy|redmi|oppo|xiaomi|poco/i,
    laptop: /\/laptop\/|\/may-tinh-xach-tay\/|laptop|macbook|thinkpad|vivobook|inspiron/i,
    tablet: /\/may-tinh-bang\/|\/tablet\/|ipad|galaxy-tab|matepad/i,
    smartwatch: /dong-ho|smartwatch|watch|mi-band|forerunner|fenix/i,
    'phu-kien': /phu-kien|sac|tai-nghe|chuot|ban-phim|cap|pin-du-phong|airpods|sony-wh/i };
  const hrefs = [...html.matchAll(/\bhref\s*=\s*["']([^"']+)["']/gi)].map((match) => match[1]);
  const urls = hrefs.map((href) => normalUrl(href, base, seller)).filter(Boolean)
    .filter((url) => paths[category].test(new URL(url).pathname) && url !== base);
  return [...new Set(urls)].slice(0, 70);
}

function ldObjects(html) {
  const blocks = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const found = [];
  const walk = (item) => {
    if (!item || typeof item !== 'object') return;
    if (Array.isArray(item)) return item.forEach(walk);
    if (item['@graph']) walk(item['@graph']);
    if (['Product', 'ProductGroup'].includes(item['@type'])) found.push(item);
  };
  for (const block of blocks) { try { walk(JSON.parse(block[1])); } catch { /* Malformed evidence is excluded. */ } }
  return found;
}

function brandName(product, parent) {
  const brand = product.brand || parent?.brand;
  return clean(typeof brand === 'string' ? brand : brand?.name).replace(/^iPhone \(Apple\)$/i, 'Apple');
}

function originFor(brand) {
  const key = /\(apple\)/i.test(brand) ? 'apple' : brand.toLowerCase().replace(/[^a-z]/g, '');
  return origins[key] || Object.entries(origins).find(([name]) => key.startsWith(name))?.[1] || null;
}

function plausibleCategory(category, name) {
  const value = name.toLowerCase();
  if (category === 'dien-thoai') return /iphone|điện thoại|galaxy (?:s|a|z|m)|redmi|poco|oppo|vivo|realme|xiaomi|honor|pixel|nokia|motorola/.test(value);
  if (category === 'laptop') return /laptop|macbook|thinkpad|vivobook|zenbook|inspiron|latitude|xps|ideapad|legion|surface laptop/.test(value);
  if (category === 'tablet') return /ipad|máy tính bảng|galaxy tab|matepad|redmi pad|xiaomi pad|oppo pad|honor pad/.test(value);
  if (category === 'smartwatch') return /đồng hồ|watch|band|forerunner|fenix|venu|amazfit/.test(value);
  return /tai nghe|sạc|cáp|chuột|bàn phím|pin dự phòng|ổ cứng|thẻ nhớ|ốp lưng|airpods|headphone|earbuds|speaker|loa|webcam/.test(value);
}

function countryOfManufacture(product) {
  const origin = product.countryOfOrigin;
  return clean(typeof origin === 'string' ? origin : origin?.name);
}

function rowsFromPage(html, pageUrl, seller, category) {
  const rows = [];
  for (const parent of ldObjects(html)) {
    const products = parent['@type'] === 'ProductGroup' ? (Array.isArray(parent.hasVariant) ? parent.hasVariant : []) : [parent];
    for (const product of products) {
      const name = clean(product.name);
      const brand = brandName(product, parent);
      const offer = Array.isArray(product.offers) ? product.offers[0] : product.offers;
      const price = Number(offer?.price);
      if (!name || !brand || !plausibleCategory(category, name) || !Number.isInteger(price) || price <= 0 || price > 50_000_000
        || offer?.priceCurrency !== 'VND' || (offer?.priceValidUntil && offer.priceValidUntil < todayVN)) continue;
      const sourceUrl = normalUrl(offer.url || pageUrl, pageUrl, seller);
      if (!sourceUrl) continue;
      const origin = originFor(brand);
      const sku = clean(product.sku || product.mpn);
      const condition = String(offer.itemCondition || '').split('/').at(-1);
      const row = {
        id: hash(`${seller}|${sku || sourceUrl}|${name}`), category, product_name: name, brand,
        brand_origin_country: origin?.country || '', brand_origin_source_url: origin?.url || '',
        manufacturing_country: countryOfManufacture(product), price_vnd: price, seller,
        seller_region: /Xem giá tại Hồ Chí Minh/.test(html) ? 'Hồ Chí Minh' : '', sku,
        condition: condition || '', price_valid_until: offer.priceValidUntil || '',
        observed_at_vn: todayVN, product_source_url: sourceUrl, evidence_type: 'schema.org/Product Offer',
      };
      rows.push(row);
    }
  }
  return rows;
}

async function main() {
  const candidatesBySeed = [];
  const skipped = [];
  if (!process.argv.includes('--direct-only')) {
    for (const [seller, category, url] of seeds) {
      try {
        const html = await fetchHtml(url);
        const links = candidateLinks(html, url, seller, category);
        candidatesBySeed.push(links.map((link) => [seller, category, link]));
        console.log(`Danh mục ${seller}/${category}: ${links.length} liên kết`);
      } catch (error) { skipped.push(`${url}: ${error.message}`); }
      await sleep(150);
    }
  }
  const candidates = [];
  const longest = Math.max(0, ...candidatesBySeed.map((list) => list.length));
  for (let index = 0; index < longest; index++) for (const list of candidatesBySeed) if (list[index]) candidates.push(list[index]);
  const queue = [...directProducts, ...candidates];
  const seenPages = new Set();
  const unique = queue.filter(([seller, , url]) => {
    const key = `${seller}|${url}`;
    if (seenPages.has(key)) return false;
    seenPages.add(key);
    return true;
  }).slice(0, MAX_PAGES);
  const rows = new Map();
  let visited = 0;
  for (let index = 0; index < unique.length && rows.size < MAX_ROWS; index += 8) {
    await Promise.all(unique.slice(index, index + 8).map(async ([seller, category, url]) => {
      try {
        const html = await fetchHtml(url);
        for (const row of rowsFromPage(html, url, seller, category)) if (rows.size < MAX_ROWS) rows.set(row.id, row);
      } catch (error) { skipped.push(`${url}: ${error.message}`); }
      visited++;
    }));
    if (index % 40 === 0) console.log(`Đã kiểm tra ${visited}/${unique.length} trang; ${rows.size} dòng có giá và nguồn.`);
    await sleep(250);
  }
  const sorted = [...rows.values()].sort((a, b) => a.category.localeCompare(b.category) || a.brand.localeCompare(b.brand) || a.product_name.localeCompare(b.product_name) || a.seller.localeCompare(b.seller));
  await mkdir(dirname(OUTPUT), { recursive: true });
  await writeFile(OUTPUT, `\uFEFF${fields.join(',')}\n${sorted.map((row) => fields.map((field) => csv(row[field])).join(',')).join('\n')}\n`, 'utf8');
  await writeFile(OUTPUT.replace(/\.csv$/, '.summary.json'), JSON.stringify({ observedAtVietnam: todayVN, rows: sorted.length,
    byCategory: Object.fromEntries([...new Set(sorted.map((row) => row.category))].map((category) => [category, sorted.filter((row) => row.category === category).length])),
    sellers: [...new Set(sorted.map((row) => row.seller))], checkedPages: visited, excludedOrFailedPages: skipped.length,
    notes: ['Giá niêm yết của nhà bán lẻ, không phải giá KikiMobile.', 'Quốc gia thương hiệu là trụ sở hãng, không suy ra nơi lắp ráp.', 'Ô trống nghĩa là nguồn chưa xác minh.'] }, null, 2), 'utf8');
  console.log(JSON.stringify({ file: OUTPUT, rows: sorted.length, checkedPages: visited, failedPages: skipped.length }));
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
