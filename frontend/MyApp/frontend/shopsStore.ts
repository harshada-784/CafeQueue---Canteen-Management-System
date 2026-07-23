// Shop and Menu data store - now uses backend API
import { shopApi, menuApi, Shop as ApiShop, MenuItem as ApiMenuItem } from './services/api';

export type Shop = {
  id: number;
  name: string;
  minPrice: number;
  imageUri?: string;
  description?: string;
  code?: string;
  is_active?: boolean;
  is_holiday_mode?: boolean;
  opens_at?: string;
  closes_at?: string;
};

export type MenuItem = {
  id: number;
  name: string;
  price: number;
  imageUri?: string;
  description?: string;
  dietary_info?: 'veg' | 'non_veg';
  preparation_time_minutes?: number;
  average_rating?: number;
};

// Convert API shop to local Shop type
function mapApiShop(apiShop: ApiShop): Shop {
  return {
    id: apiShop.id,
    name: apiShop.name,
    minPrice: apiShop.min_price || 0,
    imageUri: undefined, // API doesn't have image yet
    description: apiShop.description,
    code: apiShop.code,
    is_active: apiShop.is_active,
    is_holiday_mode: apiShop.is_holiday_mode,
    opens_at: apiShop.opens_at,
    closes_at: apiShop.closes_at,
  };
}

// Convert API menu item to local MenuItem type
function mapApiMenuItem(apiItem: ApiMenuItem): MenuItem {
  return {
    id: apiItem.id,
    name: apiItem.name,
    price: parseFloat(apiItem.price),
    imageUri: apiItem.image_url,
    description: apiItem.description,
    dietary_info: apiItem.dietary_info,
    preparation_time_minutes: apiItem.preparation_time_minutes,
    average_rating: apiItem.average_rating,
  };
}

// Fetch shops for current user's college
export async function fetchShopsForCollege(): Promise<{ shops: Shop[]; error?: string }> {
  const response = await shopApi.getForCollege();
  
  if (response.error) {
    return { shops: [], error: response.error };
  }
  
  const shops = (response.data || []).map(s => mapApiShop(s));
  return { shops };
}

// Fetch shop menu by shop ID
export async function fetchMenuForShop(shopId: number): Promise<{ items: MenuItem[]; error?: string }> {
  const response = await menuApi.getShopMenu({ shop_id: shopId });
  
  if (response.error) {
    return { items: [], error: response.error };
  }
  
  const items = (response.data || []).map(mapApiMenuItem);
  return { items };
}

// Fetch owner's shop
export async function fetchMyShop(): Promise<{ shop?: Shop; error?: string }> {
  const response = await shopApi.getMyShop();
  
  if (response.error) {
    return { error: response.error };
  }
  
  if (response.data) {
    return { shop: mapApiShop(response.data) };
  }
  
  return {};
}

// Fetch owner's menu items
export async function fetchMyMenuItems(): Promise<{ items: MenuItem[]; error?: string }> {
  const response = await menuApi.getMyItems();
  
  if (response.error) {
    return { items: [], error: response.error };
  }
  
  const items = (response.data || []).map(mapApiMenuItem);
  return { items };
}

// Legacy functions for backward compatibility (will be removed)
const sampleShopsByCollege: Record<string, Shop[]> = {
  'Bharati Vidyapeeth': [
    { id: 1, name: 'Bharti Cafe', minPrice: 20, imageUri: 'https://images.unsplash.com/photo-1544025162-d76694265947?q=80&w=1200&auto=format&fit=crop' },
    { id: 2, name: 'Dosa Cafeteria', minPrice: 69, imageUri: 'https://images.unsplash.com/photo-1593253787226-567eda4ad32d?q=80&w=1200&auto=format&fit=crop' },
    { id: 3, name: 'Milkshake Centre', minPrice: 49, imageUri: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?q=80&w=1200&auto=format&fit=crop' },
  ],
};

// Get shops for college from backend API
export async function getShopsForCollege(): Promise<Shop[]> {
  try {
    const response = await shopApi.getForCollege();
    if (response.data) {
      // Filter for active shops only and map to local Shop type
      return response.data
        .filter(shop => shop.is_active !== false) // Only show active shops
        .map(apiShop => mapApiShop(apiShop));
    }
    return [];
  } catch (error) {
    console.error('Error fetching shops for college:', error);
    return [];
  }
}

// Legacy function for backward compatibility - now async
export function getShopsForCollegeSync(collegeName: string): Shop[] {
  // Return sample data for backward compatibility
  let list = sampleShopsByCollege[collegeName];
  if (!list) {
    const target = (collegeName || '').trim().toLowerCase();
    const matchKey = Object.keys(sampleShopsByCollege).find(k => {
      const key = k.toLowerCase();
      return key.includes(target) || target.includes(key);
    });
    if (matchKey) list = sampleShopsByCollege[matchKey];
  }
  if (!list) list = sampleShopsByCollege['Bharati Vidyapeeth'];
  if (!list) return [];
  return list.map(s => ({ ...s }));
}

const menusByShop: Record<string, MenuItem[]> = {
  'Bharti Cafe': [
    { id: 101, name: 'Vadapav', price: 20, imageUri: 'https://images.unsplash.com/photo-1617692855027-f8fe2e139fca?q=80&w=1200&auto=format&fit=crop' },
    { id: 102, name: 'Grilled Cheese Mayo Sandwich', price: 50, imageUri: 'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?q=80&w=1200&auto=format&fit=crop' },
    { id: 103, name: 'Coffee', price: 20, imageUri: 'https://images.unsplash.com/photo-1509043759401-136742328bb3?q=80&w=1200&auto=format&fit=crop' },
    { id: 104, name: 'Veg Aloo Tikki Burger', price: 79, imageUri: 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?q=80&w=1200&auto=format&fit=crop' },
  ],
};

export function getMenuForShop(shopName: string): MenuItem[] {
  const exact = menusByShop[shopName];
  if (exact) return exact.map(m => ({ ...m }));
  const target = (shopName || '').trim().toLowerCase();
  const key = Object.keys(menusByShop).find(k => {
    const low = k.toLowerCase();
    return low.includes(target) || target.includes(low);
  });
  if (!key) return [];
  return menusByShop[key].map(m => ({ ...m }));
}

export function registerShop(collegeName: string, shop: Omit<Shop, 'id'>) {
  const arr = sampleShopsByCollege[collegeName] || (sampleShopsByCollege[collegeName] = []);
  const nextId = Object.values(sampleShopsByCollege).flat().reduce((m, s) => Math.max(m, s.id), 0) + 1;
  arr.push({ id: nextId, ...shop } as Shop);
}
