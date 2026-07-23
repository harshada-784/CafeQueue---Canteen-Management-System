// Real-time updates store for menu items and offers
import { useState, useEffect } from 'react';
import { MenuItem, Offer } from './services/api';
import { fetchShopsForCollege } from './shopsStore';

export interface RealtimeUpdate {
  type: 'menu_item_created' | 'menu_item_updated' | 'menu_item_deleted' | 'offer_created' | 'offer_updated' | 'offer_deleted' | 'shop_refresh';
  shopId?: number;
  data?: any;
}

class RealtimeStore {
  private listeners: ((update: RealtimeUpdate) => void)[] = [];

  // Subscribe to all updates
  subscribe(callback: (update: RealtimeUpdate) => void): () => void {
    this.listeners.push(callback);

    // Return unsubscribe function
    return () => {
      const index = this.listeners.indexOf(callback);
      if (index > -1) {
        this.listeners.splice(index, 1);
      }
    };
  }

  // Notify all listeners about an update
  notify(update: RealtimeUpdate) {
    this.listeners.forEach(callback => callback(update));
  }

  // Manually trigger an update (for when shop owner makes changes)
  triggerUpdate(update: RealtimeUpdate) {
    this.notify(update);
  }
}

export const realtimeStore = new RealtimeStore();

// React hook for subscribing to real-time updates
export function useRealtimeUpdates(callback: (update: RealtimeUpdate) => void) {
  const [isSubscribed, setIsSubscribed] = useState(false);

  useEffect(() => {
    const unsubscribe = realtimeStore.subscribe(callback);
    setIsSubscribed(true);

    return () => {
      unsubscribe();
      setIsSubscribed(false);
    };
  }, [callback]);

  return isSubscribed;
}
