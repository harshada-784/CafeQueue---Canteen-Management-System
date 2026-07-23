import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import Background from '../Background';
import Login from '../Login';
import CanteenAdminAddItem from './canteen_admin_add_item';
import CanteenAdminEditItem from './canteen_admin_edit_item';
import { MenuItem, menuApi, orderApi, Order } from '../services/api';
import DeleteAccountModal from '../components/DeleteAccountModal';
import Header from './components/Header';
import MenuContent from './components/MenuContent';
import OrdersManagerContent from './components/OrdersManagerContent';
import AnalyticsContent from './components/AnalyticsContent';
import ProfileContent from './components/ProfileContent';
import TimeslotManagement from './components/TimeslotManagement';
import FooterNavigation from './components/FooterNavigation';
import { shopApi } from '../services/api';

type Props = {
  userName?: string;
  currentUsername?: string;
};

type ActiveTab = 'menu' | 'orders' | 'profile' | 'timeslot' | 'analytics';

export default function CanteenAdminHP({ userName = 'User', currentUsername = '' }: Props) {
  console.log('⚠️ DEBUG: CanteenAdminHP component MOUNTED! This is the SHOP OWNER component!');
  console.log('⚠️ DEBUG: This component calls /shops/me/ API!');
  console.log('⚠️ DEBUG: Props received:', { userName, currentUsername });
  console.log('⚠️ DEBUG: Current time:', new Date().toISOString());
  
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [logout, setLogout] = useState(false);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('menu');
  const [showAddItem, setShowAddItem] = useState(false);
  const [showEditItem, setShowEditItem] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [displayName, setDisplayName] = useState(userName);

  // Menu state
  const [items, setItems] = useState<MenuItem[]>([]);
  const [menuSearch, setMenuSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Fetch menu items
  useEffect(() => {
    fetchMenuItems();
  }, []);

  const fetchMenuItems = async () => {
    try {
      setLoading(true);
      const response = await menuApi.getMyItems();
      if (response.data) {
        setItems(response.data);
      }
    } catch (error) {
      console.error('Error fetching menu items:', error);
    } finally {
      setLoading(false);
    }
  };

  // Menu item operations
  const setAvailable = async (itemId: number, isAvailable: boolean) => {
    try {
      const response = await menuApi.update(itemId, { is_active: isAvailable });
      if (response.data) {
        setItems(items.map(item => 
          item.id === itemId ? response.data! : item
        ));
      }
    } catch (error) {
      console.error('Error updating availability:', error);
    }
  };

  const deleteItem = async (itemId: number) => {
    try {
      const response = await menuApi.delete(itemId);
      if (!response.error) {
        setItems(items.filter(item => item.id !== itemId));
      }
    } catch (error) {
      console.error('Error deleting item:', error);
    }
  };

  // Orders state
  const [ordersTab, setOrdersTab] = useState<'incoming' | 'ready' | 'picked' | 'paid' | 'previous'>('incoming');
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [selectedTimeSlotFilter, setSelectedTimeSlotFilter] = useState('all');

  // Fetch orders
  const fetchOrders = async () => {
    try {
      setOrdersLoading(true);
      console.log('Fetching orders from API...');
      const response = await orderApi.getOwnerOrders();
      console.log('API response:', response);
      if (response.data) {
        console.log('Setting orders:', response.data);
        setAllOrders(response.data);
      } else {
        console.log('No orders data received');
        setAllOrders([]);
      }
    } catch (error) {
      console.error('Error fetching orders:', error);
      setAllOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  };

  // Fetch shop name on component mount
  useEffect(() => {
    const fetchShopName = async () => {
      try {
        const response = await shopApi.getMyShop();
        if (response.data && response.data.name) {
          setDisplayName(response.data.name);
        }
      } catch (error) {
        console.error('Error fetching shop name:', error);
        // Keep default displayName if fetch fails
      }
    };

    fetchShopName();
    fetchOrders(); // Also fetch orders on mount
  }, []);

  useEffect(() => {
    if (activeTab !== 'orders') {
      return;
    }

    fetchOrders();
    const intervalId = setInterval(fetchOrders, 15000);
    return () => clearInterval(intervalId);
  }, [activeTab]);

  const updateOrderStatus = async (
    orderId: number,
    data: { status?: Order['status']; is_paid?: boolean; is_picked?: boolean; cancellation_reason?: string }
  ) => {
    try {
      const response = await orderApi.updateStatus(orderId, data);
      if (response.data) {
        setAllOrders(prevOrders => prevOrders.map(order => (
          order.id === orderId ? response.data! : order
        )));
      }
    } catch (error) {
      console.error('Error updating order status:', error);
    }
  };

  const handleAccountDeleted = () => {
    setShowDeleteAccountModal(false);
    setLogout(true);
  };

  if (logout) return <Login />;

  if (showAddItem) {
    return <CanteenAdminAddItem onDone={() => { setShowAddItem(false); fetchMenuItems(); }} onBack={() => setShowAddItem(false)} />;
  }
  if (showEditItem && editId != null) {
    return <CanteenAdminEditItem itemId={editId} onDone={() => { setShowEditItem(false); fetchMenuItems(); }} onBack={() => setShowEditItem(false)} />;
  }

  return (
    <Background theme="modern">
      <View style={styles.container}>
        {/* Header - Static */}
        <Header
          displayName={displayName}
          showProfileMenu={showProfileMenu}
          setShowProfileMenu={setShowProfileMenu}
          setLogout={setLogout}
          setShowDeleteAccountModal={setShowDeleteAccountModal}
        />

        {/* Scrollable Content */}
        <ScrollView style={styles.scrollableContent} showsVerticalScrollIndicator={false}>
          {activeTab === 'menu' && (
            <MenuContent
              items={items}
              menuSearch={menuSearch}
              setMenuSearch={setMenuSearch}
              setShowAddItem={setShowAddItem}
              setEditId={setEditId}
              setShowEditItem={setShowEditItem}
              setAvailable={setAvailable}
              deleteItem={deleteItem}
              refreshItems={fetchMenuItems}
            />
          )}

          {activeTab === 'orders' && (
            <OrdersManagerContent
              ordersTab={ordersTab}
              setOrdersTab={setOrdersTab}
              allOrders={allOrders}
              selectedTimeSlotFilter={selectedTimeSlotFilter}
              setSelectedTimeSlotFilter={setSelectedTimeSlotFilter}
              onRefreshOrders={fetchOrders}
              onUpdateOrderStatus={updateOrderStatus}
            />
          )}

          {activeTab === 'analytics' && <AnalyticsContent />}

          {activeTab === 'profile' && (
            <ProfileContent
              setShowDeleteAccountModal={setShowDeleteAccountModal}
            />
          )}

          {activeTab === 'timeslot' && (
            <TimeslotManagement shopName={displayName} />
          )}
        </ScrollView>

        {/* Footer Navigation - Static */}
        <FooterNavigation
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />
      </View>

      {/* Delete Account Modal */}
      <DeleteAccountModal
        visible={showDeleteAccountModal}
        userName={displayName}
        userType="Shop Owner"
        onClose={() => setShowDeleteAccountModal(false)}
        onSuccess={handleAccountDeleted}
      />
    </Background>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollableContent: {
    flex: 1,
    paddingHorizontal: 20,
  },
});
