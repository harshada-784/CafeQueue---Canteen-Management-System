import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform, StatusBar, RefreshControl } from 'react-native';
import Background from '../Background';
import { orderApi, Order } from '../services/api';

interface Props {
  onBack: () => void;
}

function CanteenOrders({ onBack }: Props) {
  const [activeTab, setActiveTab] = useState<'pending' | 'preparing' | 'ready_to_pick' | 'picked' | 'paid'>('pending');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const response = await orderApi.getOwnerOrders(activeTab);
      if (response.data) {
        setOrders(response.data);
      }
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [activeTab]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchOrders();
  };

  const updateOrderStatus = async (orderId: number, status: string, additionalData?: any) => {
    try {
      const response = await orderApi.updateStatus(orderId, { 
        status, 
        ...additionalData 
      });
      if (response.data) {
        // Update the order in the list
        setOrders(prev => prev.map(order => 
          order.id === orderId ? response.data! : order
        ));
      }
    } catch (error) {
      console.error('Error updating order status:', error);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return '#FFA500'; // Orange
      case 'preparing': return '#007BFF'; // Blue
      case 'ready_to_pick': return '#28A745'; // Green
      case 'picked': return '#6C757D'; // Gray
      case 'paid': return '#28A745'; // Green
      case 'cancelled': return '#DC3545'; // Red
      default: return '#6C757D';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending': return 'Pending';
      case 'preparing': return 'Preparing';
      case 'ready_to_pick': return 'Ready to Pick';
      case 'picked': return 'Picked';
      case 'paid': return 'Paid';
      case 'cancelled': return 'Cancelled';
      default: return status;
    }
  };

  const getNextStatusButton = (order: Order) => {
    switch (order.status) {
      case 'pending':
        return (
          <TouchableOpacity 
            style={[styles.actionButton, styles.acceptButton]}
            onPress={() => updateOrderStatus(order.id, 'preparing')}
          >
            <Text style={styles.actionButtonText}>Accept Order</Text>
          </TouchableOpacity>
        );
      case 'preparing':
        return (
          <TouchableOpacity 
            style={[styles.actionButton, styles.readyButton]}
            onPress={() => updateOrderStatus(order.id, 'ready_to_pick')}
          >
            <Text style={styles.actionButtonText}>Mark Ready</Text>
          </TouchableOpacity>
        );
      case 'ready_to_pick':
        return (
          <TouchableOpacity 
            style={[styles.actionButton, styles.pickButton]}
            onPress={() => updateOrderStatus(order.id, 'picked')}
          >
            <Text style={styles.actionButtonText}>Mark Picked</Text>
          </TouchableOpacity>
        );
      case 'picked':
        if (order.payment_method === 'cash') {
          return (
            <TouchableOpacity 
              style={[styles.actionButton, styles.paidButton]}
              onPress={() => updateOrderStatus(order.id, 'paid', { is_paid: true })}
            >
              <Text style={styles.actionButtonText}>Mark Paid</Text>
            </TouchableOpacity>
          );
        }
        return null;
      default:
        return null;
    }
  };

  const renderOrderCard = (order: Order) => (
    <View key={order.id} style={styles.orderCard}>
      <View style={styles.orderHeader}>
        <View style={styles.orderInfo}>
          <Text style={styles.customerName}>{order.student_name}</Text>
          <Text style={styles.orderId}>Order #{order.id}</Text>
          <Text style={styles.orderTime}>
            {new Date(order.created_at).toLocaleString('en-US', {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })}
          </Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(order.status) }]}>
          <Text style={styles.statusText}>{getStatusText(order.status)}</Text>
        </View>
      </View>

      <View style={styles.itemsContainer}>
        {order.items.map((item, index) => (
          <View key={index} style={styles.itemRow}>
            <Text style={styles.itemName}>{item.name}</Text>
            <Text style={styles.itemQuantity}>×{item.quantity}</Text>
            <Text style={styles.itemPrice}>₹{(parseFloat(item.price) * item.quantity).toFixed(2)}</Text>
          </View>
        ))}
      </View>

      <View style={styles.orderFooter}>
        <View style={styles.totalContainer}>
          <Text style={styles.totalLabel}>Total Amount</Text>
          <Text style={styles.totalAmount}>₹{parseFloat(order.total_amount).toFixed(2)}</Text>
          <Text style={styles.paymentMethod}>
            {order.payment_method === 'cash' ? '💵 Cash' : '💳 Online'}
          </Text>
        </View>
        {getNextStatusButton(order)}
      </View>
    </View>
  );

  const renderTabButton = (tab: typeof activeTab, title: string) => (
    <TouchableOpacity
      key={tab}
      style={[styles.tabButton, activeTab === tab && styles.activeTabButton]}
      onPress={() => setActiveTab(tab)}
    >
      <Text style={[styles.tabButtonText, activeTab === tab && styles.activeTabButtonText]}>
        {title}
      </Text>
    </TouchableOpacity>
  );

  return (
    <Background>
      <View style={{ paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 16) + 12 : 16 }}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={onBack} style={styles.backButton} hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}>
            <Text style={styles.backIcon}>←</Text>
          </TouchableOpacity>
          <Text style={styles.titleCenter} pointerEvents="none">Manage Orders</Text>
          <View style={styles.headerRightPlaceholder} />
        </View>
      </View>

      <View style={styles.tabsContainer}>
        {renderTabButton('pending', 'Pending')}
        {renderTabButton('preparing', 'Preparing')}
        {renderTabButton('ready_to_pick', 'Ready')}
        {renderTabButton('picked', 'Picked')}
        {renderTabButton('paid', 'Paid')}
      </View>

      <ScrollView 
        style={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading orders...</Text>
          </View>
        ) : orders.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No {activeTab} orders</Text>
            <Text style={styles.emptySubtext}>Orders will appear here when customers place them</Text>
          </View>
        ) : (
          <View style={styles.ordersList}>
            {orders.map(renderOrderCard)}
          </View>
        )}
      </ScrollView>
    </Background>
  );
}

export default CanteenOrders;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  headerRow: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 28,
    marginBottom: 0,
    position: 'relative',
  },
  backButton: {
    paddingHorizontal: 4,
    paddingVertical: 4,
    zIndex: 2,
  },
  backIcon: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111',
  },
  titleCenter: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: 24,
    fontWeight: '900',
    color: '#111',
  },
  headerRightPlaceholder: {
    width: 36,
    height: 36,
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.94)',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 12,
    padding: 4,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 8,
    alignItems: 'center',
  },
  activeTabButton: {
    backgroundColor: '#007bff',
  },
  tabButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
  },
  activeTabButtonText: {
    color: '#fff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  loadingText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
  },
  ordersList: {
    paddingBottom: 20,
  },
  orderCard: {
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  orderInfo: {
    flex: 1,
  },
  customerName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111',
    marginBottom: 4,
  },
  orderId: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
  },
  orderTime: {
    fontSize: 12,
    color: '#666',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
  },
  itemsContainer: {
    marginBottom: 12,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  itemName: {
    flex: 1,
    fontSize: 14,
    color: '#333',
  },
  itemQuantity: {
    fontSize: 14,
    color: '#666',
    marginHorizontal: 12,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111',
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  totalContainer: {
    flex: 1,
  },
  totalLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
  },
  totalAmount: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111',
    marginBottom: 2,
  },
  paymentMethod: {
    fontSize: 12,
    color: '#666',
  },
  actionButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    minWidth: 80,
    alignItems: 'center',
  },
  acceptButton: {
    backgroundColor: '#007bff',
  },
  readyButton: {
    backgroundColor: '#28a745',
  },
  pickButton: {
    backgroundColor: '#17a2b8',
  },
  paidButton: {
    backgroundColor: '#6c757d',
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
});
