import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from '../../components/GlobalComponents';

type ActiveTab = 'menu' | 'orders' | 'profile' | 'timeslot' | 'analytics';

interface FooterNavigationProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  showEditOptions?: boolean;
  setShowEditOptions?: (show: boolean) => void;
}

export default function FooterNavigation({
  activeTab,
  setActiveTab,
  showEditOptions = false,
  setShowEditOptions,
}: FooterNavigationProps) {
  return (
    <View style={styles.floatingFooter}>
      {/* Edit Options overlay – shown when caller requests edit mode */}
      {showEditOptions && setShowEditOptions && (
        <View style={styles.editOptionsRow}>
          <TouchableOpacity style={styles.editOptionBtn} onPress={() => setShowEditOptions(false)}>
            <Text style={styles.editOptionText}>✕</Text>
          </TouchableOpacity>
          <Text style={styles.editOptionsLabel}>Edit Mode</Text>
        </View>
      )}

      {/* Main Navigation */}
      <View style={styles.footerItemsRow}>
        <TouchableOpacity
          style={[styles.footerItem, activeTab === 'menu' && styles.footerItemActive]}
          onPress={() => setActiveTab('menu')}
        >
          <Text style={[styles.footerIcon, activeTab === 'menu' && styles.footerIconActive]}>📋</Text>
          <Text style={[styles.footerLabel, activeTab === 'menu' && styles.footerLabelActive]}>Menu</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.footerItem, activeTab === 'orders' && styles.footerItemActive]}
          onPress={() => setActiveTab('orders')}
        >
          <Text style={[styles.footerIcon, activeTab === 'orders' && styles.footerIconActive]}>📦</Text>
          <Text style={[styles.footerLabel, activeTab === 'orders' && styles.footerLabelActive]}>Orders</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.footerItem, activeTab === 'analytics' && styles.footerItemActive]}
          onPress={() => setActiveTab('analytics')}
        >
          <Text style={[styles.footerIcon, activeTab === 'analytics' && styles.footerIconActive]}>📊</Text>
          <Text style={[styles.footerLabel, activeTab === 'analytics' && styles.footerLabelActive]}>Analytics</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.footerItem, activeTab === 'profile' && styles.footerItemActive]}
          onPress={() => setActiveTab('profile')}
        >
          <Text style={[styles.footerIcon, activeTab === 'profile' && styles.footerIconActive]}>👤</Text>
          <Text style={[styles.footerLabel, activeTab === 'profile' && styles.footerLabelActive]}>Profile</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.footerItem, activeTab === 'timeslot' && styles.footerItemActive]}
          onPress={() => setActiveTab('timeslot')}
        >
          <Text style={[styles.footerIcon, activeTab === 'timeslot' && styles.footerIconActive]}>⏰</Text>
          <Text style={[styles.footerLabel, activeTab === 'timeslot' && styles.footerLabelActive]}>Timeslot</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  floatingFooter: {
    position: 'absolute',
    bottom: 70,
    left: 20,
    right: 20,
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 5,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 5 },
    elevation: 10,
    zIndex: 50,
    alignItems: 'center',
  },
  editOptionsRow: {
    position: 'absolute',
    top: -40,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  editOptionBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editOptionText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  editOptionsLabel: {
    color: '#666',
    fontSize: 14,
    fontWeight: '500',
  },
  footerItemsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
  },
  footerItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 0,
    paddingHorizontal: 4,
    paddingVertical: 6,
    borderRadius: 12,
  },
  footerItemActive: {
    backgroundColor: 'rgba(255,152,0,0.15)',
  },
  footerIcon: {
    fontSize: 18,
    color: '#666',
  },
  footerIconActive: {
    color: '#c09800',
  },
  footerLabel: {
    fontSize: 11,
    color: '#666',
    marginTop: 3,
    fontWeight: '500',
    textAlign: 'center',
  },
  footerLabelActive: {
    color: '#c09800',
    fontWeight: '700',
  },
});
