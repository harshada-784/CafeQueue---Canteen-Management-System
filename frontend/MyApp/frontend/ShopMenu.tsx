import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  Image, ScrollView, Platform, StatusBar, FlatList,
} from 'react-native';
import Background from './Background';
import { fetchMenuForShop, MenuItem } from './shopsStore';
import { addToCart, getCount, subscribe as subscribeCart } from './cartStore';
import ShopOffers from './ShopOffers';
import { useRealtimeUpdates, RealtimeUpdate } from './realtimeStore';

// ─── Types ───────────────────────────────────────────────────────────────────

interface EnhancedMenuItem extends MenuItem {
  isVeg: boolean;
  isBestseller: boolean;
  rating: number;
  prepTime: string;
  displayDescription: string;
}

interface Category {
  id: string;
  name: string;
  icon: string;
}

// ─── Static data ──────────────────────────────────────────────────────────────

const CATEGORIES: Category[] = [
  { id: '1', name: 'Burgers',   icon: '🍔' },
  { id: '2', name: 'Pizza',     icon: '🍕' },
  { id: '3', name: 'Beverages', icon: '🥤' },
  { id: '4', name: 'Desserts',  icon: '🍜' },
  { id: '5', name: 'Combos',    icon: '🥗' },
  { id: '6', name: 'Snacks',    icon: '🍿' },
];

// ─── Available Offers Banner ──────────────────────────────────────────────

const AvailableOffersBanner = ({ showOffers, onToggle }: { showOffers: boolean; onToggle: () => void }) => (
  <TouchableOpacity 
    style={styles.offersBannerContainer}
    onPress={onToggle}
  >
    <View style={styles.offersBannerHeader}>
      <Text style={styles.offersBannerIcon}>🎉</Text>
      <Text style={styles.offersBannerTitle}>Available Offers</Text>
    </View>
    <View style={styles.offersBannerStatus}>
      <Text style={styles.offersBannerStatusText}>Special discounts available</Text>
      <Text style={styles.offersBannerStatusSub}>Check out current promotions</Text>
    </View>
  </TouchableOpacity>
);

// ─── Props ────────────────────────────────────────────────────────────────────

interface Props {
  shopName: string;
  shopId: number;
  onBack: () => void;
  onOpenCart: () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ShopMenu({ shopName, shopId, onBack, onOpenCart }: Props) {
  const [search, setSearch] = useState('');
  const [cartCount, setCartCount] = useState(getCount());
  const [warn, setWarn] = useState(false);
  const [warnTimer, setWarnTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const [sortBy, setSortBy] = useState<'rating' | 'price'>('rating');
  const [showOffers, setShowOffers] = useState(false);

  // Backend menu items
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch menu from backend on mount
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchMenuForShop(shopId).then(({ items: fetched, error: err }) => {
      if (cancelled) return;
      if (err) setError(err);
      else setItems(fetched);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [shopId]);

  // Cart subscription
  useEffect(() => {
    const unsub = subscribeCart(() => setCartCount(getCount()));
    return unsub;
  }, []);

  // Cleanup warn timer
  useEffect(() => {
    return () => { if (warnTimer) clearTimeout(warnTimer); };
  }, [warnTimer]);

  // Real-time updates for menu items
  useRealtimeUpdates((update: RealtimeUpdate) => {
    if (update.type === 'menu_item_created' || 
        update.type === 'menu_item_updated' || 
        update.type === 'menu_item_deleted') {
      // Refresh menu items when there's an update
      fetchMenuForShop(shopId).then(({ items: fetched, error: err }) => {
        if (err) setError(err);
        else setItems(fetched);
      });
    }
  });

  // Filter + sort + enhance items
  const displayItems = useMemo<EnhancedMenuItem[]>(() => {
    let list = items.filter(i =>
      i.name.toLowerCase().includes(search.trim().toLowerCase())
    );

    list = list.sort((a, b) => {
      if (sortBy === 'price') return a.price - b.price;
      if (sortBy === 'rating') return (b.average_rating ?? 0) - (a.average_rating ?? 0);
      return 0;
    });

    return list.map((item, index) => ({
      ...item,
      isVeg: item.dietary_info === 'veg',
      isBestseller: index < 3,
      rating: item.average_rating ?? parseFloat((Math.random() * 2 + 3).toFixed(1)),
      prepTime: item.preparation_time_minutes
        ? `${item.preparation_time_minutes} min`
        : `${15 + Math.floor(Math.random() * 20)} min`,
      displayDescription:
        item.description ?? `Delicious ${item.name} made with fresh ingredients`,
    }));
  }, [items, search, sortBy]);

  const handleAdd = (item: EnhancedMenuItem) => {
  const ok = addToCart(shopName, shopId, item.id, item.name, Number(item.price), item.imageUri);
    if (!ok) {
      if (warnTimer) clearTimeout(warnTimer);
      setWarn(true);
      const t = setTimeout(() => setWarn(false), 2500);
      setWarnTimer(t);
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <Background>
      {/* ── Header ── */}
      <View style={{ paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 16) + 56 : 56 }}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}
            hitSlop={{ top: 14, right: 14, bottom: 14, left: 14 }}>
            <Text style={styles.backIcon}>←</Text>
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.shopName}>{shopName}</Text>
            <View style={styles.shopMeta}>
              <Text style={styles.metaText}>⭐ {(Math.random() * 1 + 4).toFixed(1)}</Text>
              <Text style={styles.metaText}>🚚 {20 + Math.floor(Math.random() * 10)} min</Text>
            </View>
          </View>

          <TouchableOpacity onPress={onOpenCart} style={styles.cartBtn}
            hitSlop={{ top: 14, right: 14, bottom: 14, left: 14 }}>
            <Text style={styles.cartIcon}>🛒</Text>
            {!!cartCount && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{cartCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={{ flex: 1 }}>
        {/* ── Search ── */}
        <View style={styles.searchContainer}>
          <View style={styles.searchInputWrapper}>
            <Text style={styles.searchIcon}>🔍</Text>
            <TextInput
              placeholder="Search for dishes..."
              placeholderTextColor="#999"
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
            />
          </View>
        </View>

        {/* ── Sort Options ── */}
        <View style={styles.sortContainer}>
          <Text style={styles.sortLabel}>Sort by:</Text>
          <View style={styles.sortOptions}>
            {[
              { key: 'rating', label: 'Rating', icon: '⭐' },
              { key: 'price',  label: 'Price',  icon: '💰' },
            ].map(opt => (
              <TouchableOpacity
                key={opt.key}
                style={[styles.sortOption, sortBy === opt.key && styles.selectedSort]}
                onPress={() => setSortBy(opt.key as 'rating' | 'price')}>
                <Text style={styles.sortOptionText}>{opt.icon} {opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ── Available Offers Banner ── */}
        <AvailableOffersBanner 
          showOffers={showOffers} 
          onToggle={() => setShowOffers(!showOffers)} 
        />

        {/* ── Shop Offers ── */}
        {showOffers && <ShopOffers shopId={shopId} />}

        {/* ── Menu Grid ── */}
        <View style={styles.menuContainer}>
          {loading ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>⏳</Text>
              <Text style={styles.emptyText}>Loading menu…</Text>
            </View>
          ) : error ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>⚠️</Text>
              <Text style={styles.emptyText}>Couldn't load menu</Text>
              <Text style={styles.emptySubtext}>{error}</Text>
            </View>
          ) : displayItems.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>🍽</Text>
              <Text style={styles.emptyText}>No items found</Text>
              <Text style={styles.emptySubtext}>Try searching for something else</Text>
            </View>
          ) : (
            <FlatList
              data={displayItems}
              keyExtractor={item => item.id.toString()}
              numColumns={2}
              columnWrapperStyle={styles.row}
              scrollEnabled={false}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.menuCard} activeOpacity={0.9}>
                  {/* Image - only show if provided */}
                  {item.imageUri && (
                    <Image
                      source={{ uri: item.imageUri }}
                      style={styles.menuItemImage}
                    />
                  )}

                  {/* Veg / non-veg dot */}
                  <View style={[styles.vegBadge, item.isVeg ? styles.vegGreen : styles.vegRed]}>
                    <Text style={styles.vegDot}>{item.isVeg ? '🟢' : '🔴'}</Text>
                  </View>

                  {/* Bestseller ribbon */}
                  {item.isBestseller && (
                    <View style={styles.bestsellerBadge}>
                      <Text style={styles.bestsellerText}>⭐ Bestseller</Text>
                    </View>
                  )}

                  {/* Details */}
                  <View style={styles.itemDetails}>
                    <Text style={styles.itemName} numberOfLines={2}>{item.name}</Text>
                    <Text style={styles.itemDescription} numberOfLines={2}>
                      {item.displayDescription}
                    </Text>
                    <View style={styles.itemMeta}>
                      <Text style={styles.metaSmall}>⭐ {item.rating.toFixed(1)}</Text>
                    </View>
                  </View>

                  {/* Price + Add */}
                  <View style={styles.itemFooter}>
                    <Text style={styles.itemPrice}>₹{item.price}</Text>
                    <TouchableOpacity style={styles.addButton} onPress={() => handleAdd(item)}>
                      <Text style={styles.addButtonText}>ADD</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              )}
              contentContainerStyle={styles.menuList}
            />
          )}
        </View>
      </ScrollView>

      {/* ── Warn toast ── */}
      {warn && (
        <View style={styles.toastWrap} pointerEvents="none">
          <View style={styles.toast}>
            <Text style={styles.toastIcon}>⚠️</Text>
            <Text style={styles.toastText}>Only add items from the same shop</Text>
          </View>
        </View>
      )}
    </Background>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // Header
  headerRow: {
    height: 60, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 16,
    backgroundColor: '#fff',
    shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
  backButton: {
    paddingHorizontal: 8, paddingVertical: 8,
    backgroundColor: '#f8f9fa', borderRadius: 20,
  },
  backIcon: { fontSize: 20, fontWeight: '700', color: '#111' },
  headerCenter: { flex: 1, alignItems: 'center' },
  shopName: { fontSize: 20, fontWeight: '900', color: '#111', marginBottom: 2 },
  shopMeta: { flexDirection: 'row', gap: 12 },
  metaText: { fontSize: 12, fontWeight: '600', color: '#666' },
  cartBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: '#28a745', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  cartIcon: { fontSize: 20, color: '#fff' },
  badge: {
    position: 'absolute', top: -6, right: -6,
    backgroundColor: '#ff4444', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2,
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },

  // Search
  searchContainer: {
    backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 12,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  searchInputWrapper: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#f8f9fa', borderRadius: 12,
    paddingHorizontal: 16, borderWidth: 1, borderColor: '#e9ecef',
  },
  searchIcon: { fontSize: 16, marginRight: 12, color: '#666' },
  searchInput: { flex: 1, fontSize: 16, color: '#111', paddingVertical: 12 },

  // Categories
  categoriesContainer: {
    backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
  },
  categoriesList: { gap: 8 },
  categoryChip: {
    backgroundColor: '#f8f9fa', paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1, borderColor: '#e9ecef',
  },
  selectedCategory: { backgroundColor: '#28a745', borderColor: '#28a745' },
  categoryText: { fontSize: 14, fontWeight: '600', color: '#111' },

  // Sort
  sortContainer: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
  },
  sortLabel: { fontSize: 14, fontWeight: '600', color: '#666' },
  sortOptions: { flexDirection: 'row', gap: 8 },
  sortOption: {
    backgroundColor: '#f8f9fa', paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 16, borderWidth: 1, borderColor: '#e9ecef',
  },
  selectedSort: { backgroundColor: '#28a745', borderColor: '#28a745' },
  sortOptionText: { fontSize: 12, fontWeight: '600', color: '#111' },

  // Offers banner
  offersBannerContainer: {
    backgroundColor: '#fff', borderRadius: 12, padding: 16,
    marginHorizontal: 16, marginVertical: 8,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 }, elevation: 2,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  offersBannerHeader: { flexDirection: 'row', alignItems: 'center' },
  offersBannerIcon: { fontSize: 20, marginRight: 8 },
  offersBannerTitle: { fontSize: 15, fontWeight: '700', color: '#111' },
  offersBannerStatus: { alignItems: 'flex-end' },
  offersBannerStatusText: { fontSize: 13, fontWeight: '700', color: '#10B981' },
  offersBannerStatusSub: { fontSize: 11, color: '#666', marginTop: 2 },

  // Menu Grid
  menuContainer: { backgroundColor: '#f8f9fa', padding: 16 },
  menuList: { gap: 12 },
  row: { justifyContent: 'space-between' },
  menuCard: {
    backgroundColor: '#fff', borderRadius: 16, width: '48%', marginBottom: 12,
    shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 }, elevation: 3, overflow: 'hidden',
  },
  menuItemImage: {
    width: '100%', height: 120,
    borderTopLeftRadius: 16, borderTopRightRadius: 16,
    backgroundColor: '#f5f5f5',
  },
  vegBadge: {
    position: 'absolute', top: 8, left: 8,
    width: 20, height: 20, borderRadius: 10,
    justifyContent: 'center', alignItems: 'center',
  },
  vegGreen: { backgroundColor: '#28a745', borderWidth: 2, borderColor: '#fff' },
  vegRed:   { backgroundColor: '#dc3545', borderWidth: 2, borderColor: '#fff' },
  vegDot: { fontSize: 10 },
  bestsellerBadge: {
    position: 'absolute', top: 8, right: 8,
    backgroundColor: '#ff9800', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8,
  },
  bestsellerText: { fontSize: 10, fontWeight: '700', color: '#fff' },
  itemDetails: { padding: 12, flex: 1 },
  itemName: { fontSize: 14, fontWeight: '800', color: '#111', marginBottom: 4, lineHeight: 18 },
  itemDescription: { fontSize: 11, color: '#666', marginBottom: 6, lineHeight: 15 },
  itemMeta: { flexDirection: 'row', gap: 10 },
  metaSmall: { fontSize: 11, fontWeight: '600', color: '#555' },
  itemFooter: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: 12, borderTopWidth: 1, borderTopColor: '#f0f0f0',
  },
  itemPrice: { fontSize: 16, fontWeight: '900', color: '#111' },
  addButton: {
    backgroundColor: '#28a745', paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: 20, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 }, elevation: 3,
  },
  addButtonText: { color: '#fff', fontSize: 12, fontWeight: '700' },

  // Empty / loading state
  emptyState: {
    flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 60,
  },
  emptyIcon: { fontSize: 52, marginBottom: 14 },
  emptyText: { fontSize: 18, fontWeight: '800', color: '#111', marginBottom: 6 },
  emptySubtext: { fontSize: 13, color: '#666', textAlign: 'center' },

  // Toast
  toastWrap: {
    position: 'absolute', left: 16, right: 16, bottom: 40,
    alignItems: 'center', justifyContent: 'center',
  },
  toast: {
    backgroundColor: 'rgba(0,0,0,0.82)', borderRadius: 12,
    paddingVertical: 12, paddingHorizontal: 20,
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  toastIcon: { fontSize: 16 },
  toastText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
