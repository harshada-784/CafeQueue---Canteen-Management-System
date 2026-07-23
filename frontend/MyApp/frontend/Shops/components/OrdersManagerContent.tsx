import React from 'react';
import { View, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { Text } from '../../components/GlobalComponents';
import { Order } from '../../services/api';

type OrdersTab = 'incoming' | 'ready' | 'picked' | 'paid' | 'previous';

interface OrdersManagerContentProps {
  ordersTab: OrdersTab;
  setOrdersTab: (tab: OrdersTab) => void;
  allOrders: Order[];
  selectedTimeSlotFilter: string;
  setSelectedTimeSlotFilter: (value: string) => void;
  onRefreshOrders: () => void;
  onUpdateOrderStatus: (
    orderId: number,
    data: { status?: Order['status']; is_paid?: boolean; is_picked?: boolean; cancellation_reason?: string }
  ) => void;
}

export default function OrdersManagerContent({
  ordersTab,
  setOrdersTab,
  allOrders,
  selectedTimeSlotFilter,
  setSelectedTimeSlotFilter,
  onRefreshOrders,
  onUpdateOrderStatus,
}: OrdersManagerContentProps) {
  const incomingOrders = allOrders.filter(order => ['pending', 'preparing'].includes(order.status));
  const readyOrders = allOrders.filter(order => order.status === 'ready_to_pick');
  const pickedOrders = allOrders.filter(order => order.status === 'picked');
  const paidOrders = allOrders.filter(order => order.status === 'paid');
  const cancelledOrders = allOrders.filter(order => order.status === 'cancelled');

  const statusColorMap: Record<Order['status'], string> = {
    pending: '#FFA500',
    preparing: '#2196F3',
    ready_to_pick: '#4CAF50',
    picked: '#9C27B0',
    paid: '#607D8B',
    cancelled: '#F44336',
  };

  const getVisibleOrders = () => {
    const matchesTimeSlot = (order: Order) => {
      if (selectedTimeSlotFilter === 'all') {
        return true;
      }
      if (selectedTimeSlotFilter === 'none') {
        return !order.time_slot;
      }
      return String(order.time_slot?.id ?? '') === selectedTimeSlotFilter;
    };

    switch (ordersTab) {
      case 'incoming':
        return incomingOrders.filter(matchesTimeSlot);
      case 'ready':
        return readyOrders.filter(matchesTimeSlot);
      case 'picked':
        return pickedOrders.filter(matchesTimeSlot);
      case 'paid':
        return paidOrders.filter(matchesTimeSlot);
      case 'previous':
        return cancelledOrders.filter(matchesTimeSlot);
    }
  };

  const timeSlotOptions = Array.from(
    new Map(
      allOrders
        .filter(order => order.time_slot)
        .map(order => {
          const slot = order.time_slot!;
          const dateText = new Date(`${slot.date}T00:00:00`).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
          });
          return [slot.id, `${dateText} • ${slot.start_time.slice(0, 5)} - ${slot.end_time.slice(0, 5)}`];
        })
    ).entries()
  );

  const formatOrderSlot = (order: Order) => {
    if (!order.time_slot) {
      return 'Flexible pickup';
    }

    const dateText = new Date(`${order.time_slot.date}T00:00:00`).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
    return `${dateText} • ${order.time_slot.start_time.slice(0, 5)} - ${order.time_slot.end_time.slice(0, 5)}`;
  };

  const getEmptyState = () => {
    switch (ordersTab) {
      case 'incoming':
        return ['No active orders', 'Pending and processing orders will appear here'];
      case 'ready':
        return ['No ready orders', 'Orders marked ready will appear here'];
      case 'picked':
        return ['No picked orders', 'Picked COD orders will appear here'];
      case 'paid':
        return ['No paid orders', 'Paid orders will appear here'];
      case 'previous':
        return ['No previous orders', 'Cancelled orders will appear here'];
    }
  };

  const renderActions = (order: Order) => {
    if (order.status === 'pending') {
      if (order.payment_method === 'online') {
        return (
          <TouchableOpacity
            style={[styles.actionButton, styles.acceptButton]}
            onPress={() => onUpdateOrderStatus(order.id, { status: 'preparing' })}
          >
            <Text style={styles.actionButtonText}>Accept Order</Text>
          </TouchableOpacity>
        );
      }
      return (
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.actionButton, styles.cancelButton]}
            onPress={() => onUpdateOrderStatus(order.id, { status: 'cancelled', cancellation_reason: 'Cancelled by shop owner' })}
          >
            <Text style={styles.actionButtonText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, styles.acceptButton]}
            onPress={() => onUpdateOrderStatus(order.id, { status: 'preparing' })}
          >
            <Text style={styles.actionButtonText}>Accept Order</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (order.status === 'preparing') {
      return (
        <TouchableOpacity
          style={[styles.actionButton, styles.readyButton]}
          onPress={() => onUpdateOrderStatus(order.id, { status: 'ready_to_pick' })}
        >
          <Text style={styles.actionButtonText}>Mark Ready</Text>
        </TouchableOpacity>
      );
    }

    if (order.status === 'ready_to_pick') {
      return (
        <TouchableOpacity
          style={[styles.actionButton, styles.pickedButton]}
          onPress={() => onUpdateOrderStatus(order.id, { status: 'picked', is_picked: true })}
        >
          <Text style={styles.actionButtonText}>Mark Picked</Text>
        </TouchableOpacity>
      );
    }

    if (order.status === 'picked') {
      return (
        <TouchableOpacity
          style={[styles.actionButton, styles.paidButton]}
          onPress={() => onUpdateOrderStatus(order.id, { status: 'paid', is_paid: true })}
        >
          <Text style={styles.actionButtonText}>Mark Paid</Text>
        </TouchableOpacity>
      );
    }

    return null;
  };

  return (
    <>
      <View style={styles.ordersTabs}>
        <TouchableOpacity style={[styles.orderTab, ordersTab === 'incoming' && styles.orderTabActive]} onPress={() => setOrdersTab('incoming')}>
          <Text style={[styles.orderTabText, ordersTab === 'incoming' && styles.orderTabTextActive]}>Processing ({incomingOrders.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.orderTab, ordersTab === 'ready' && styles.orderTabActive]} onPress={() => setOrdersTab('ready')}>
          <Text style={[styles.orderTabText, ordersTab === 'ready' && styles.orderTabTextActive]}>Ready ({readyOrders.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.orderTab, ordersTab === 'picked' && styles.orderTabActive]} onPress={() => setOrdersTab('picked')}>
          <Text style={[styles.orderTabText, ordersTab === 'picked' && styles.orderTabTextActive]}>Picked ({pickedOrders.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.orderTab, ordersTab === 'paid' && styles.orderTabActive]} onPress={() => setOrdersTab('paid')}>
          <Text style={[styles.orderTabText, ordersTab === 'paid' && styles.orderTabTextActive]}>Paid ({paidOrders.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.orderTab, ordersTab === 'previous' && styles.orderTabActive]} onPress={() => setOrdersTab('previous')}>
          <Text style={[styles.orderTabText, ordersTab === 'previous' && styles.orderTabTextActive]}>Previous ({cancelledOrders.length})</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.ordersScroll} contentContainerStyle={styles.ordersContent} showsVerticalScrollIndicator>
        <TouchableOpacity style={[styles.actionButton, styles.refreshButton]} onPress={onRefreshOrders}>
          <Text style={styles.actionButtonText}>Refresh Orders</Text>
        </TouchableOpacity>

        <View style={styles.filterCard}>
          <Text style={styles.filterLabel}>Filter by time slot</Text>
          <View style={styles.pickerShell}>
            <Picker selectedValue={selectedTimeSlotFilter} onValueChange={value => setSelectedTimeSlotFilter(String(value))}>
              <Picker.Item label="All orders" value="all" />
              <Picker.Item label="Without time slot" value="none" />
              {timeSlotOptions.map(([id, label]) => (
                <Picker.Item key={id} label={label} value={String(id)} />
              ))}
            </Picker>
          </View>
        </View>

        {getVisibleOrders().length > 0 ? (
          getVisibleOrders().map(order => (
            <View key={order.id} style={styles.orderCard}>
              <View style={styles.orderHeader}>
                <View>
                  <Text style={styles.orderCustomer}>{order.student_name}</Text>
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
                <View style={[styles.statusBadge, { backgroundColor: statusColorMap[order.status] }]}>
                  <Text style={styles.statusText}>{order.status.replace(/_/g, ' ')}</Text>
                </View>
              </View>

              <View style={styles.orderItems}>
                {order.items.map((item, index) => (
                  <View key={index} style={styles.orderItemRow}>
                    <Text style={styles.orderItemName}>{item.name}</Text>
                    <Text style={styles.orderItemQty}>x{item.quantity}</Text>
                    <Text style={styles.orderItemPrice}>Rs {(parseFloat(item.price) * item.quantity).toFixed(2)}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.orderFooter}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.orderTotal}>Total: Rs {parseFloat(order.total_amount).toFixed(2)}</Text>
                  <Text style={styles.orderMethod}>{order.payment_method === 'cash' ? 'Cash' : 'Online'}</Text>
                  <Text style={styles.orderMethod}>Time slot: {formatOrderSlot(order)}</Text>
                  {order.payment_method === 'online' && order.settlement_status ? (
                    <Text style={styles.orderMethod}>
                      Settlement: {order.settlement_status.replace(/_/g, ' ')}
                      {order.settlement_recipient_upi ? ` -> ${order.settlement_recipient_upi}` : ''}
                    </Text>
                  ) : null}
                  {order.settlement_reference ? (
                    <Text style={styles.orderMethod}>Settlement ref: {order.settlement_reference}</Text>
                  ) : null}
                </View>
              </View>

              {renderActions(order)}
            </View>
          ))
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>{getEmptyState()[0]}</Text>
            <Text style={styles.emptySubtext}>{getEmptyState()[1]}</Text>
          </View>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  ordersTabs: {
    flexDirection: 'row',
    marginBottom: 15,
    backgroundColor: '#c09a7e',
    borderRadius: 10,
    padding: 4,
    gap: 2,
  },
  orderTab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 20,
  },
  orderTabActive: {
    backgroundColor: '#412920',
  },
  orderTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  orderTabTextActive: {
    color: '#fff',
  },
  ordersScroll: {
    flex: 1,
  },
  ordersContent: {
    gap: 12,
    paddingBottom: 100,
  },
  filterCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  filterLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#333',
    marginBottom: 8,
  },
  pickerShell: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    overflow: 'hidden',
  },
  orderCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  orderCustomer: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111',
  },
  orderId: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  orderTime: {
    fontSize: 12,
    color: '#888',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff',
  },
  orderItems: {
    marginBottom: 12,
  },
  orderItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
    gap: 8,
  },
  orderItemName: {
    flex: 1,
    fontSize: 14,
    color: '#333',
  },
  orderItemQty: {
    fontSize: 13,
    color: '#666',
  },
  orderItemPrice: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    marginTop: 8,
  },
  orderTotal: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111',
  },
  orderMethod: {
    fontSize: 12,
    color: '#666',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  actionButton: {
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  acceptButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
  },
  readyButton: {
    backgroundColor: '#2196F3',
  },
  pickedButton: {
    backgroundColor: '#9C27B0',
  },
  paidButton: {
    backgroundColor: '#607D8B',
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#F44336',
  },
  refreshButton: {
    backgroundColor: '#8a6a58',
  },
  actionButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  emptySubtext: {
    fontSize: 13,
    color: '#999',
    marginTop: 4,
  },
});
