import React, { useState } from 'react';
import { View, TouchableOpacity, Alert } from 'react-native';
import { Text as GlobalText } from '../components/GlobalComponents';
import { shopManagementStyles as styles } from '../../css style/ShopManagement.styles';
import ShopOwnerRegistration from './ShopOwnerRegistration';
import { authApi } from '../services/api';

interface Shop {
  id: string;
  name: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  shopId: string;
  isActive: boolean;
  establishedDate: string;
  category: string;
}

interface ShopOwner {
  id: string;
  shopName: string;
  ownerName: string;
  ownerMobileNumber: string;
  eCanteenId: string;
  registrationDate: string;
  isActive: boolean;
}

interface Props {
  shops: Shop[];
  onBack: () => void;
  onAddShop: (shop: Omit<Shop, 'id' | 'shopId'>) => void;
  onEditShop: (shop: Shop) => void;
  onDeleteShop: (shopId: string) => void;
  onToggleShopStatus: (shopId: string) => void;
}

export default function ShopManagement({ shops, onBack, onAddShop, onEditShop, onDeleteShop, onToggleShopStatus }: Props) {
  const [shopOwnerRegistrationVisible, setShopOwnerRegistrationVisible] = useState(false);
  const [registeredOwners, setRegisteredOwners] = useState<ShopOwner[]>([]);

  const handleAddShopOwner = async (ownerData: any) => {
    try {
      const result = await authApi.adminCreateShopOwner({
        owner_name: ownerData.ownerName,
        shop_name: ownerData.shopName,
        phone: ownerData.ownerMobileNumber,
      });

      if (result.data) {
        const createdOwner = result.data;
        // Add shop to the shops list using the parent callback
        const newShop: Omit<Shop, 'id' | 'shopId'> = {
          name: createdOwner.shop.name,
          ownerName: createdOwner.shop_owner.name,
          phone: createdOwner.shop_owner.phone,
          email: '', // Shop owner doesn't have email initially
          address: '', // Can be added later
          isActive: true,
          establishedDate: new Date().toISOString().split('T')[0],
          category: '', // Can be added later
        };
        
        onAddShop(newShop);
        
        Alert.alert(
          'Success',
          `Shop owner created successfully!\n\nE-Canteen ID: ${createdOwner.e_canteen_id}\nUsername: ${createdOwner.shop_owner.username}\n\nThe shop owner will use this E-Canteen ID during signup to set their password.`,
          [
            { text: 'OK', onPress: () => {
              // Add to local state for display
              const newOwner: ShopOwner = {
                id: Date.now().toString(),
                shopName: createdOwner.shop.name,
                ownerName: createdOwner.shop_owner.name,
                ownerMobileNumber: createdOwner.shop_owner.phone,
                eCanteenId: createdOwner.e_canteen_id,
                registrationDate: new Date().toISOString().split('T')[0],
                isActive: true,
              };
              setRegisteredOwners([...registeredOwners, newOwner]);
            }}
          ]
        );
      } else {
        Alert.alert('Error', result.error || 'Failed to create shop owner');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to create shop owner. Please try again.');
    }
  };

  const handleEditShop = (shop: Shop) => {
    onEditShop(shop);
  };

  return (
    <View style={styles.formContainer}>
      <GlobalText style={styles.formTitle}>Shop Management</GlobalText>

      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
        <TouchableOpacity 
          style={[styles.addButton, { flex: 1, backgroundColor: '#27ae60' }]} 
          onPress={() => setShopOwnerRegistrationVisible(true)}
        >
          <GlobalText style={styles.addButtonText}>+ Register Owner</GlobalText>
        </TouchableOpacity>
      </View>

      <ShopOwnerRegistration
        visible={shopOwnerRegistrationVisible}
        onClose={() => setShopOwnerRegistrationVisible(false)}
        onAddOwner={handleAddShopOwner}
      />

      <View style={styles.profileSection}>
        <View style={styles.sectionHeader}>
          <GlobalText style={styles.sectionTitle}>Current Shops</GlobalText>
          <GlobalText style={styles.sectionCount}>Total: {shops.length}</GlobalText>
        </View>

        {shops.length === 0 ? (
          <View style={styles.emptyState}>
            <GlobalText style={styles.emptyText}>No shops added yet</GlobalText>
          </View>
        ) : (
          <View style={styles.shopList}>
            {shops.map((shop) => (
              <View key={shop.id} style={styles.shopItem}>
                <View style={styles.shopHeader}>
                  <View style={styles.shopHeaderText}>
                    <GlobalText style={styles.shopName}>{shop.name}</GlobalText>
                    <GlobalText style={styles.shopSubtext}>Owner: {shop.ownerName || 'Not assigned'}</GlobalText>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      shop.isActive ? styles.statusActive : styles.statusInactive,
                    ]}
                  >
                    <GlobalText style={styles.statusBadgeText}>
                      {shop.isActive ? 'Active' : 'Inactive'}
                    </GlobalText>
                  </View>
                </View>

                <View style={styles.detailsGrid}>
                  <View style={styles.detailRow}>
                    <GlobalText style={styles.detailLabel}>Phone</GlobalText>
                    <GlobalText style={styles.detailValue}>{shop.phone || 'Not provided'}</GlobalText>
                  </View>

                  {shop.email ? (
                    <View style={styles.detailRow}>
                      <GlobalText style={styles.detailLabel}>Email</GlobalText>
                      <GlobalText style={styles.detailValue}>{shop.email}</GlobalText>
                    </View>
                  ) : null}

                  {shop.address ? (
                    <View style={styles.detailRow}>
                      <GlobalText style={styles.detailLabel}>Address</GlobalText>
                      <GlobalText style={styles.detailValue}>{shop.address}</GlobalText>
                    </View>
                  ) : null}

                  {shop.category ? (
                    <View style={styles.detailRow}>
                      <GlobalText style={styles.detailLabel}>Category</GlobalText>
                      <GlobalText style={styles.detailValue}>{shop.category}</GlobalText>
                    </View>
                  ) : null}

                  <View style={styles.detailRow}>
                    <GlobalText style={styles.detailLabel}>Shop ID</GlobalText>
                    <GlobalText style={styles.shopId}>{shop.shopId}</GlobalText>
                  </View>

                  {shop.establishedDate ? (
                    <View style={styles.detailRow}>
                      <GlobalText style={styles.detailLabel}>Created</GlobalText>
                      <GlobalText style={styles.detailValue}>{shop.establishedDate}</GlobalText>
                    </View>
                  ) : null}
                </View>

                <View style={styles.shopActions}>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.viewButton]}
                    onPress={() => handleEditShop(shop)}
                  >
                    <GlobalText style={styles.actionButtonText}>View</GlobalText>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.actionButton,
                      shop.isActive ? styles.deactivateButton : styles.activateButton,
                    ]}
                    onPress={() => onToggleShopStatus(shop.id)}
                  >
                    <GlobalText style={styles.actionButtonText}>
                      {shop.isActive ? 'Deactivate' : 'Activate'}
                    </GlobalText>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionButton, styles.deleteButton]}
                    onPress={() => onDeleteShop(shop.id)}
                  >
                    <GlobalText style={styles.actionButtonText}>Delete</GlobalText>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}
