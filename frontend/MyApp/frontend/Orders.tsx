import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform, StatusBar, RefreshControl } from 'react-native';
import Background from './Background';
import { orderApi, Order } from './services/api';

interface Props {
  onBack: () => void;
}

const formatOrderTimeSlot = (order: Order) => {
  if (!order.time_slot) {
    return null;
  }

  const dateText = new Date(`${order.time_slot.date}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  return `${dateText} • ${order.time_slot.start_time.slice(0, 5)} - ${order.time_slot.end_time.slice(0, 5)}`;
};

export default function Orders({ onBack }: Props) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchOrders = async (options?: { silent?: boolean }) => {
    const silent = options?.silent ?? false;
    try {
      if (!silent) {
        setLoading(true);
      }
      const response = await orderApi.getMyOrders();
      if (response.data) {
        setOrders(response.data);
      }
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      if (!silent) {
        setLoading(false);
      }
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrders();

    const intervalId = setInterval(() => {
      fetchOrders({ silent: true });
    }, 5000);

    return () => clearInterval(intervalId);
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchOrders();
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

  const cancelOrder = async (orderId: number) => {
    try {
      const response = await orderApi.cancel(orderId);
      if (response.data) {
        // Update the order in the list
        setOrders(prev => prev.map(order => 
          order.id === orderId ? response.data! : order
        ));
      }
    } catch (error) {
      console.error('Error cancelling order:', error);
    }
  };

  const renderOrder = (order: Order) => (
    <View key={order.id} style={styles.orderCard}>
      <View style={styles.orderHeader}>
        <View>
          <Text style={styles.shopName}>{order.shop_name}</Text>
          <Text style={styles.orderTime}>
            {new Date(order.created_at).toLocaleString('en-US', {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })}
          </Text>
          {formatOrderTimeSlot(order) ? (
            <Text style={styles.paymentMethod}>Time slot: {formatOrderTimeSlot(order)}</Text>
          ) : null}
        </View>
        <View style={styles.tokenContainer}>
          <Text style={styles.tokenLabel}>Token</Text>
          <Text style={styles.tokenNumber}>{order.token_code}</Text>
        </View>
      </View>

      <View style={styles.orderItems}>
        {order.items.map((item, index) => (
          <Text key={index} style={styles.itemText}>
            {item.name} × {item.quantity}
          </Text>
        ))}
      </View>

      <View style={styles.orderFooter}>
        <View style={styles.orderInfo}>
          <Text style={styles.totalAmount}>₹{parseFloat(order.total_amount).toFixed(2)}</Text>
          <Text style={styles.paymentMethod}>
            {order.payment_method === 'cash' ? '💵 Cash' : '💳 Online'}
          </Text>
        </View>
        
        <View style={styles.statusContainer}>
          <Text style={[styles.statusText, { color: getStatusColor(order.status) }]}>
            {getStatusText(order.status)}
          </Text>
          {order.status === 'pending' && (
            <TouchableOpacity 
              style={styles.cancelButton}
              onPress={() => cancelOrder(order.id)}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );

  return (
    <Background>
      <View style={{ paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 16) + 12 : 16 }}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={onBack} style={styles.backButton} hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}>
            <Text style={styles.backIcon}>←</Text>
          </TouchableOpacity>
          <Text style={styles.titleCenter} pointerEvents="none">My Orders</Text>
          <View style={styles.headerRightPlaceholder} />
        </View>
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
            <Text style={styles.emptyText}>No orders found</Text>
            <Text style={styles.emptySubtext}>Your order history will appear here</Text>
          </View>
        ) : (
          <View style={styles.ordersList}>
            {orders.map(renderOrder)}
          </View>
        )}
      </ScrollView>
    </Background>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
  },
  headerRow: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 28,
    marginBottom: 0,
    position: 'relative'
  },
  backButton: {
    paddingHorizontal: 4,
    paddingVertical: 4,
    zIndex: 2
  },
  backIcon: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111'
  },
  titleCenter: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: 24,
    fontWeight: '900',
    color: '#111'
  },
  headerRightPlaceholder: {
    width: 36,
    height: 36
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
  ordersContainer: {
    paddingTop: 20,
    gap: 16,
  },
  orderCard: {
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e2e2',
    padding: 16,
    gap: 12,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tokenContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tokenLabel: {
    fontSize: 12,
    color: '#666',
    fontWeight: '600',
  },
  tokenValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111',
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  orderDetails: {
    gap: 4,
  },
  shopName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111',
  },
  orderTime: {
    fontSize: 12,
    color: '#666',
  },
  itemsContainer: {
    gap: 4,
  },
  itemsLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111',
    marginBottom: 4,
  },
  itemText: {
    fontSize: 14,
    color: '#555',
    lineHeight: 20,
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  totalContainer: {
    gap: 4,
  },
  totalLabel: {
    fontSize: 12,
    color: '#666',
  },
  totalAmount: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111',
  },
  cancelButton: {
    backgroundColor: '#F44336',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  // Add missing styles
  tokenNumber: {
    fontSize: 16,
    fontWeight: '800',
    color: '#007bff',
  },
  orderItems: {
    marginBottom: 12,
  },
  orderInfo: {
    flex: 1,
  },
  paymentMethod: {
    fontSize: 12,
    color: '#666',
  },
  statusContainer: {
    alignItems: 'flex-end',
  },
  ordersList: {
    paddingBottom: 20,
  },
});
