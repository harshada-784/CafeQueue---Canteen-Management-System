// Simple in-memory cart store
export type CartItem = {
  shopId: number;
  shopName: string;
  itemId: number;
  name: string;
  price: number;
  qty: number;
  imageUri?: string;
};

export type CartState = {
  items: CartItem[];
  total: number;
  count: number;
  hasApplicableOffer: boolean;
};

let cart: CartItem[] = [];
let currentOffers: any[] = [];
const listeners = new Set<() => void>();

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify() {
  listeners.forEach(l => l());
}

export function getCart(): CartItem[] {
  return cart.map(c => ({ ...c }));
}

export function getCartState(): CartState {
  const items = getCart();
  const total = items.reduce((sum, c) => sum + c.qty * c.price, 0);
  const count = items.reduce((n, c) => n + c.qty, 0);
  const hasApplicableOffer = checkOfferApplicability(items, total);
  
  return { items, total, count, hasApplicableOffer };
}

export function getCount(): number {
  return cart.reduce((n, c) => n + c.qty, 0);
}

export function getTotal(): number {
  return cart.reduce((sum, c) => sum + c.qty * c.price, 0);
}

export function setCurrentOffers(offers: any[]) {
  currentOffers = offers;
  notify();
}

export function getCurrentOffers(): any[] {
  return currentOffers;
}

function checkOfferApplicability(items: CartItem[], total: number): boolean {
  if (!currentOffers || currentOffers.length === 0) return false;
  
  return currentOffers.some((offer: any) => {
    // Check minimum order amount
    if (offer.min_order_amount && total < parseFloat(offer.min_order_amount)) {
      return false;
    }
    
    // Check if offer applies to any item in cart
    if (offer.applicable_items && offer.applicable_items.length > 0) {
      const hasApplicableItem = items.some(item => 
        offer.applicable_items.includes(item.itemId)
      );
      if (!hasApplicableItem) return false;
    }
    
    return true;
  });
}

export function clearCart() {
  cart = [];
  currentOffers = [];
  notify();
}

export function addToCart(shopName: string, shopId: number, itemId: number, name: string, price: number, imageUri?: string): boolean {
  const existingShop = cart[0]?.shopName;
  if (existingShop && existingShop !== shopName) {
    console.warn('You can only add items from one shop at a time.');
    return false;
  }
  const idx = cart.findIndex(c => c.shopName === shopName && c.itemId === itemId);
  if (idx >= 0) {
    cart[idx] = { ...cart[idx], qty: cart[idx].qty + 1, shopId };
  } else {
    cart = [...cart, { shopId, shopName, itemId, name, price, qty: 1, imageUri }];
  }
  notify();
  return true;
}

export function inc(itemId: number, shopName: string) {
  const idx = cart.findIndex(c => c.shopName === shopName && c.itemId === itemId);
  if (idx >= 0) {
    cart[idx] = { ...cart[idx], qty: cart[idx].qty + 1 };
    notify();
  }
}

export function dec(itemId: number, shopName: string) {
  const idx = cart.findIndex(c => c.shopName === shopName && c.itemId === itemId);
  if (idx >= 0) {
    const nextQty = cart[idx].qty - 1;
    if (nextQty <= 0) cart = cart.filter((_, i) => i !== idx);
    else cart[idx] = { ...cart[idx], qty: nextQty };
    notify();
  }
}
