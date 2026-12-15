import selection from '@/data/website-catalog-1000.json';

export const WEBSITE_CATALOG_ITEMS = selection.items;
export const WEBSITE_CATALOG_IDS = new Set(selection.items.map((item) => item.id));

export function isListedOnWebsite(id: string) {
  return WEBSITE_CATALOG_IDS.has(id);
}
