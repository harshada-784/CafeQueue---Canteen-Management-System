import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, Image, ImageBackground, TouchableOpacity, ScrollView } from 'react-native';
import { Text, TextInput } from '../components/GlobalComponents';
import Background from '../Background';
import DeleteAccountModal from '../components/DeleteAccountModal';
import { getShopsForCollege, Shop } from '../shopsStore';
import Login from '../Login';
import Signup from '../Signup';
import ShopMenu from '../ShopMenu';
import CartScreen from './CartScreen';
import PaymentScreen from './PaymentScreen';
import OrderConfirmed from './OrderConfirmed';
import CustomerAnalytics from './CustomerAnalytics';
import Orders from '../Orders';
import ECanteenCard from '../ECanteenCard';
import { getCount, subscribe as subscribeCart } from '../cartStore';
import { useRealtimeUpdates, RealtimeUpdate } from '../realtimeStore';
import { Order } from '../services/api';

interface Props {
  userName: string;
  collegeName: string;
  isGuestMode?: boolean;
  onSwitchToGuestMode?: () => void;
  onSwitchToNormalMode?: () => void;
}

const getShopStatusText = (shop: Shop) => {
  const now = new Date();
  const currentTime = now.getHours() * 60 + now.getMinutes();

  if (!shop.opens_at || !shop.closes_at) {
    return null;
  }

  const [openHour, openMin] = shop.opens_at.split(':').map(Number);
  const [closeHour, closeMin] = shop.closes_at.split(':').map(Number);
  const openTime = openHour * 60 + openMin;
  const closeTime = closeHour * 60 + closeMin;

  if (currentTime >= openTime && currentTime <= closeTime) {
    return { text: 'Open Now', color: '#4CAF50' };
  }
  return { text: 'Closed', color: '#FF5252' };
};

const isShopOpen = (shop: Shop) => {
  const now = new Date();
  const currentTime = now.getHours() * 60 + now.getMinutes();

  if (!shop.opens_at || !shop.closes_at) {
    return true;
  }

  const [openHour, openMin] = shop.opens_at.split(':').map(Number);
  const [closeHour, closeMin] = shop.closes_at.split(':').map(Number);
  const openTime = openHour * 60 + openMin;
  const closeTime = closeHour * 60 + closeMin;

  return currentTime >= openTime && currentTime <= closeTime;
};

const formatOrderTimeSlot = (order: Order | null) => {
  if (!order?.time_slot) {
    return null;
  }

  const dateText = new Date(`${order.time_slot.date}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  return `${dateText} • ${order.time_slot.start_time.slice(0, 5)} - ${order.time_slot.end_time.slice(0, 5)}`;
};

export default function UserHome({
  userName,
  collegeName,
  isGuestMode = false,
  onSwitchToGuestMode,
  onSwitchToNormalMode,
}: Props) {
  const [search, setSearch] = useState('');
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const filtered = shops.filter(s => s.name.toLowerCase().includes(search.trim().toLowerCase()));
  const [showSidebar, setShowSidebar] = useState(false);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [doLogout, setDoLogout] = useState(false);
  const [showStudentSignup, setShowStudentSignup] = useState(false);
  const [view, setView] = useState<'home' | 'shop' | 'cart' | 'payment' | 'order_confirmed' | 'orders' | 'ecanteen_card' | 'analytics'>('home');
  const [activeShop, setActiveShop] = useState<Shop | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [pendingAmount, setPendingAmount] = useState<number>(0);
  const [activeShopName, setActiveShopName] = useState<string | null>(null);
  const [cartCount, setCartCount] = useState(getCount());
  const isGuest = isGuestMode;

  useEffect(() => {
    const fetchShops = async () => {
      try {
        setLoading(true);
        const shopsData = await getShopsForCollege();
        setShops(shopsData);
      } catch (error) {
        console.error('Error fetching shops:', error);
        setShops([]);
      } finally {
        setLoading(false);
      }
    };

    fetchShops();
  }, [collegeName]);

  useRealtimeUpdates((update: RealtimeUpdate) => {
    if (update.type === 'menu_item_created' || update.type === 'menu_item_updated' || update.type === 'menu_item_deleted') {
      const fetchShops = async () => {
        try {
          const shopsData = await getShopsForCollege();
          setShops(shopsData);
        } catch (error) {
          console.error('Error refreshing shops:', error);
        }
      };
      fetchShops();
    }
  });

  useEffect(() => {
    const unsub = subscribeCart(() => setCartCount(getCount()));
    return unsub;
  }, []);

  const handleAccountDeleted = () => {
    setShowDeleteAccountModal(false);
    setDoLogout(true);
  };

  if (doLogout) return <Login />;

  if (showStudentSignup) return <Signup isGuestMode={false} />;

  if (view === 'shop' && activeShop) {
    return (
      <ShopMenu
        shopName={activeShop.name}
        shopId={activeShop.id}
        onBack={() => setView('home')}
        onOpenCart={() => setView('cart')}
      />
    );
  }
  if (view === 'cart') {
    return (
      <CartScreen
        onBack={() => setView('home')}
        onProceed={(order) => {
          setPendingAmount(Number.parseFloat(order.total_amount));
          setConfirmedOrder(order);
          setView('order_confirmed');
        }}
      />
    );
  }
  if (view === 'order_confirmed') {
    return (
      <OrderConfirmed
        amount={pendingAmount}
        tokenCode={confirmedOrder?.token_code}
        shopName={confirmedOrder?.shop_name ?? activeShop?.name}
        status={confirmedOrder?.status}
        timeSlotLabel={formatOrderTimeSlot(confirmedOrder)}
        onBackHome={() => {
          setConfirmedOrder(null);
          setView('home');
        }}
      />
    );
  }
  if (view === 'orders') {
    return <Orders onBack={() => setView('home')} />;
  }
  if (view === 'ecanteen_card') {
    return (
      <ECanteenCard
        onBack={() => setView('home')}
        userName={userName}
        collegeName={collegeName}
      />
    );
  }
  if (view === 'analytics') {
    return <CustomerAnalytics onBack={() => setView('home')} />;
  }

  const hasModeSwitch = (!isGuest && !!onSwitchToGuestMode) || (isGuest && !!onSwitchToNormalMode);

  return (
    <Background>
      {showSidebar && (
        <>
          <TouchableOpacity
            style={styles.sidebarBackdrop}
            activeOpacity={1}
            onPress={() => setShowSidebar(false)}
          />
          <View style={styles.sidebar}>
            <View style={styles.userInfo}>
              <Text style={styles.username}>{userName}</Text>
              <Text style={styles.userRole}>{isGuest ? 'Guest' : 'Student'}</Text>
            </View>

            <TouchableOpacity style={styles.sidebarItem} onPress={() => { setShowSidebar(false); setView('cart'); }}>
              <Text style={styles.sidebarItemText}>My Cart</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.sidebarItem} onPress={() => { setShowSidebar(false); setView('orders'); }}>
              <Text style={styles.sidebarItemText}>My Orders</Text>
            </TouchableOpacity>

            {!isGuest && (
              <TouchableOpacity style={styles.sidebarItem} onPress={() => { setShowSidebar(false); setView('analytics'); }}>
                <Text style={styles.sidebarItemText}>My Analytics</Text>
              </TouchableOpacity>
            )}

            {!isGuest && onSwitchToGuestMode && (
              <TouchableOpacity style={[styles.sidebarItem, { borderTopWidth: 1, borderTopColor: '#f0f0f0' }]} onPress={() => { setShowSidebar(false); onSwitchToGuestMode(); }}>
                <Text style={[styles.sidebarItemText, { color: '#1976d2' }]}>Browse in Guest Mode</Text>
              </TouchableOpacity>
            )}

            {isGuest && onSwitchToNormalMode && (
              <TouchableOpacity style={[styles.sidebarItem, { borderTopWidth: 1, borderTopColor: '#f0f0f0' }]} onPress={() => { setShowSidebar(false); onSwitchToNormalMode(); }}>
                <Text style={[styles.sidebarItemText, { color: '#1976d2' }]}>Use Student/Staff Login</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={[styles.sidebarItem, { borderTopWidth: hasModeSwitch ? 0 : 1, borderTopColor: '#f0f0f0' }]} onPress={() => { setShowSidebar(false); setShowDeleteAccountModal(true); }}>
              <Text style={[styles.sidebarItemText, { color: '#d32f2f' }]}>Delete Account</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.sidebarItem} onPress={() => { setShowSidebar(false); setDoLogout(true); }}>
              <Text style={styles.sidebarItemText}>Logout</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.hamburgerBtn} onPress={() => setShowSidebar(true)}>
            <View style={styles.hamburgerLine} />
            <View style={styles.hamburgerLine} />
            <View style={styles.hamburgerLine} />
          </TouchableOpacity>

          <View style={styles.headerGreeting}>
            <Text style={styles.greeting}>Hello!!</Text>
            <Text style={styles.userName}>{userName}</Text>
          </View>

          <TouchableOpacity style={styles.cartBtn} onPress={() => setView('cart')}>
            <Text style={styles.cartIcon}>Cart</Text>
            {!!cartCount && (
              <View style={styles.badge}><Text style={styles.badgeText}>{cartCount}</Text></View>
            )}
          </TouchableOpacity>
        </View>

        <TextInput
          placeholder="Search..."
          placeholderTextColor="#666"
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
        />

        <ImageBackground
          source={require('../assets/food_home_user.png')}
          style={styles.banner}
          imageStyle={styles.bannerImage}
          resizeMode="cover"
        >
          <Text style={styles.bannerTitle}>Faster food on your Campus Way!</Text>
        </ImageBackground>

        <Text style={styles.welcomeText}>Welcome to {collegeName}!</Text>

        <View style={styles.titleRow}>
          <Text style={styles.sectionTitle}>Available Shops</Text>
        </View>

        <View style={{ gap: 12, marginBottom: 24 }}>
          {loading ? (
            <View style={{ padding: 20, alignItems: 'center' }}>
              <Text style={{ color: '#666' }}>Loading available shops...</Text>
            </View>
          ) : (
            <>
              {filtered.map(shop => {
                const shopStatus = getShopStatusText(shop);
                const isOpen = isShopOpen(shop);

                return (
                  <TouchableOpacity
                    key={shop.id}
                    style={[styles.card, !isOpen && styles.closedCard]}
                    activeOpacity={isOpen ? 0.9 : 1}
                    onPress={() => {
                      if (isOpen) {
                        setActiveShop(shop);
                        setView('shop');
                      }
                    }}
                    disabled={!isOpen}
                  >
                    {!!shop.imageUri?.trim() && (
                      <Image source={{ uri: shop.imageUri }} style={styles.shopImage} />
                    )}
                    <View style={styles.cardContent}>
                      <View>
                        <Text style={styles.shopName}>{shop.name}</Text>
                        <Text style={styles.shopMeta}>Items start from Rs. {shop.minPrice}</Text>
                        {shopStatus ? (
                          <Text style={[styles.shopStatus, { color: shopStatus.color }]}>
                            {shopStatus.text}
                          </Text>
                        ) : null}
                      </View>
                      <View style={styles.cardRight}>
                        <TouchableOpacity style={styles.wishlistBtn} onPress={() => {}}>
                          <Text style={styles.wishlistIcon}>+</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
              {filtered.length === 0 && !loading && (
                <Text style={{ color: '#555' }}>No available shops found in your college.</Text>
              )}
            </>
          )}
        </View>
      </ScrollView>

      <DeleteAccountModal
        visible={showDeleteAccountModal}
        userName={userName}
        userType="Student/Staff"
        onClose={() => setShowDeleteAccountModal(false)}
        onSuccess={handleAccountDeleted}
      />
    </Background>
  );
}

const styles = StyleSheet.create({
  container: { paddingTop: 40, paddingHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  hamburgerBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#e3e3e3' },
  hamburgerLine: { width: 16, height: 2, backgroundColor: '#111', marginVertical: 1 },
  headerGreeting: { flex: 1, marginLeft: 12 },
  sidebarBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    zIndex: 2000,
  },
  sidebar: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    width: 280,
    backgroundColor: 'white',
    zIndex: 3000,
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 2, height: 0 },
    paddingTop: 50,
  },
  userInfo: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5e5',
  },
  username: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111',
    marginBottom: 4,
  },
  userRole: {
    fontSize: 14,
    color: '#666',
    fontWeight: '600',
  },
  sidebarItem: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  sidebarItemText: {
    fontSize: 16,
    color: '#111',
    fontWeight: '600',
  },
  greeting: { fontSize: 12, color: '#666' },
  userName: { fontSize: 16, fontWeight: '800', color: '#111' },
  cartBtn: { width: 50, height: 36, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#e3e3e3' },
  cartIcon: { fontSize: 12, fontWeight: '700' },
  searchInput: { height: 42, borderRadius: 10, paddingHorizontal: 14, backgroundColor: 'rgba(255,255,255,0.92)', borderWidth: 1, borderColor: '#e3e3e3', marginBottom: 12 },
  banner: { position: 'relative', borderRadius: 22, overflow: 'hidden', paddingHorizontal: 20, paddingVertical: 20, marginBottom: 0, backgroundColor: 'transparent', height: 180, justifyContent: 'center', width: '92%', alignSelf: 'center' },
  bannerTitle: { fontWeight: '900', color: '#fff', fontSize: 22, lineHeight: 28, maxWidth: '76%', textShadowColor: 'rgba(0,0,0,0.25)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  bannerImage: { width: '100%', height: '100%', borderRadius: 22 },
  bannerBgImg: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, width: '100%', height: '100%' },
  welcomeText: { fontSize: 16, fontWeight: '700', marginVertical: 8, color: '#111' },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', marginBottom: 8 },
  sectionTitle: { fontSize: 20, fontWeight: '900', color: '#111' },
  seeAll: { color: '#16A34A', fontWeight: '700' },
  card: { backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 12, borderWidth: 1, borderColor: '#e2e2e2' },
  closedCard: { opacity: 0.6, backgroundColor: 'rgba(240,240,240,0.94)' },
  shopImage: { width: '100%', height: 140, borderTopLeftRadius: 12, borderTopRightRadius: 12, backgroundColor: '#f2f2f2' },
  cardContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12 },
  cardRight: { alignItems: 'flex-end' },
  shopName: { fontSize: 16, fontWeight: '800', color: '#111' },
  shopMeta: { fontSize: 12, color: '#666', marginTop: 2 },
  shopStatus: { fontSize: 12, fontWeight: '600', marginTop: 4 },
  wishlistBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#e3e3e3' },
  wishlistIcon: { fontSize: 18, color: '#666' },
  badge: { position: 'absolute', top: -4, right: -6, backgroundColor: '#16A34A', borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1 },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
});




