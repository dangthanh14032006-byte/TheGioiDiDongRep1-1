type BrandOrigin = { country: string; source: string };

// These sources describe the company or brand, not the assembly site of an individual unit.
const BRAND_ORIGINS: Record<string, BrandOrigin> = {
  apple: { country: 'Mỹ', source: 'https://www.apple.com/contact/' },
  samsung: { country: 'Hàn Quốc', source: 'https://news.samsung.com/global/terms' },
  xiaomi: { country: 'Trung Quốc', source: 'https://www.mi.com/global/about/agreement/' },
  oppo: { country: 'Trung Quốc', source: 'https://www.oppo.com/content/dam/oppo_com/common/mkt/footer/2024-OPPO-Sustainability-Report-EN.pdf' },
  vivo: { country: 'Trung Quốc', source: 'https://www.vivo.com/ke/en/about-vivo/news/vivo-boao-forum-ai-imaging' },
  realme: { country: 'Trung Quốc', source: 'https://www.realme.com/eu/legal/legal-notice' },
  huawei: { country: 'Trung Quốc', source: 'https://www.huawei.com/en/media-center/company-facts' },
  honor: { country: 'Trung Quốc', source: 'https://www.honor.com/global/privacy/privacy-policy.html' },
  oneplus: { country: 'Trung Quốc', source: 'https://www.oneplus.com/global/eudataact' },
  lenovo: { country: 'Trung Quốc và Mỹ', source: 'https://news.lenovo.com/january-bloomberg-article/' },
  hp: { country: 'Mỹ', source: 'https://www.hp.com/us-en/contact-hp/office-locations.html' },
  dell: { country: 'Mỹ', source: 'https://www.dell.com/en-us/shop/lp/contact-us' },
  asus: { country: 'Đài Loan', source: 'https://www.asus.com/EVENT/Investor/about_profile' },
  acer: { country: 'Đài Loan', source: 'https://www.acer.com/sustainability/uploads/files/shares/sustainability-report/2024_Acer_Sustainability_Report.pdf' },
};

export function brandOrigin(brandName: string): BrandOrigin | undefined {
  return BRAND_ORIGINS[brandName.toLowerCase().trim()];
}

export function verifiedManufacturingOrigin(specs: unknown): { country: string; source: string } | undefined {
  if (!specs || typeof specs !== 'object' || Array.isArray(specs)) return undefined;
  const fields = specs as Record<string, unknown>;
  const country = fields.manufacturingCountry;
  const source = fields.manufacturingSourceUrl;
  if (typeof country !== 'string' || !country.trim() || typeof source !== 'string'
    || !/^https:\/\//i.test(source)) return undefined;
  return { country: country.trim(), source };
}
