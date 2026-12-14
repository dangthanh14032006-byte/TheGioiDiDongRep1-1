export type CartItem = {
  slug: string;
  name: string;
  variant: string;
  image: string;
  price: number;
  quantity: number;
};

const KEY = 'kiki_cart_items';

export function readCart(): CartItem[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(value)) return [];
    return value.filter((item) => item && typeof item.slug === 'string' && typeof item.name === 'string'
      && typeof item.variant === 'string' && typeof item.price === 'number' && item.price > 0
      && Number.isInteger(item.quantity) && item.quantity > 0).slice(0, 20);
  } catch { return []; }
}

export function saveCart(items: CartItem[]) {
  localStorage.setItem(KEY, JSON.stringify(items.slice(0, 20)));
  window.dispatchEvent(new Event('kiki-cart-updated'));
}

export function addToCart(item: Omit<CartItem, 'quantity'>) {
  const current = readCart();
  const existing = current.find((entry) => entry.slug === item.slug && entry.variant === item.variant);
  if (existing) existing.quantity = Math.min(existing.quantity + 1, 99);
  else current.push({ ...item, quantity: 1 });
  saveCart(current);
}
