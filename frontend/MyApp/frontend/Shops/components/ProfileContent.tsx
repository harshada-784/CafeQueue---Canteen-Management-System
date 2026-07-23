import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import { Text, TextInput } from '../../components/GlobalComponents';
import { Shop, shopApi } from '../../services/api';

interface ProfileContentProps {
  setShowDeleteAccountModal?: (show: boolean) => void;
}

interface ShopData {
  shop_name: string;
  e_canteen_id: string;
  owner_name: string;
  phone: string;
  payout_email: string;
  payout_beneficiary_name: string;
  payout_account_number: string;
  payout_ifsc_code: string;
  payout_pan: string;
  shop_owner_upi_id: string;
  payment_setup_mode?: 'route' | 'demo_upi';
  masked_payout_account_number: string;
  supports_online_payment: boolean;
  razorpay_account_status?: string;
  razorpay_product_status?: string;
  razorpay_sync_error?: string;
}

function mapShopToState(shop: Shop): ShopData {
  return {
    shop_name: shop.name || '',
    e_canteen_id: shop.code || '',
    owner_name: shop.owner_display_name || '',
    phone: shop.owner_phone || '',
    payout_email: shop.payout_email || '',
    payout_beneficiary_name: shop.payout_beneficiary_name || '',
    payout_account_number: '',
    payout_ifsc_code: shop.payout_ifsc_code || '',
    payout_pan: shop.payout_pan || '',
    shop_owner_upi_id: shop.shop_owner_upi_id || '',
    payment_setup_mode: shop.payment_setup_mode,
    masked_payout_account_number: shop.masked_payout_account_number || '',
    supports_online_payment: Boolean(shop.supports_online_payment),
    razorpay_account_status: shop.razorpay_account_status,
    razorpay_product_status: shop.razorpay_product_status,
    razorpay_sync_error: shop.razorpay_sync_error,
  };
}

export default function ProfileContent({ setShowDeleteAccountModal }: ProfileContentProps) {
  const [shopData, setShopData] = useState<ShopData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<ShopData>>({});

  const fetchShopData = async () => {
    try {
      setLoading(true);
      const response = await shopApi.getMyShop();
      if (response.data) {
        const mapped = mapShopToState(response.data);
        setShopData(mapped);
        setFormData(mapped);
      } else {
        Alert.alert('Error', response.error || 'Unable to load shop data');
      }
    } catch (error) {
      console.error('Error fetching shop data:', error);
      Alert.alert('Error', 'Unable to load shop data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchShopData();
  }, []);

  const updateField = (field: keyof ShopData, value: string) => {
    setFormData(current => ({ ...current, [field]: value }));
  };

  const isDemoUpiMode = true;

  const handleSave = async () => {
    if (!shopData) {
      return;
    }

    if (!formData.shop_owner_upi_id?.trim()) {
      Alert.alert('Missing details', 'Please enter the shop owner UPI ID.');
      return;
    }

    setIsSaving(true);
    const response = await shopApi.updateMyShop({
      shop_owner_upi_id: formData.shop_owner_upi_id?.trim().toLowerCase(),
    });
    setIsSaving(false);

    if (response.data) {
      const mapped = mapShopToState(response.data);
      setShopData(mapped);
      setFormData(mapped);
      Alert.alert(
        mapped.supports_online_payment ? 'Online payments ready' : 'Saved',
        mapped.supports_online_payment
          ? 'UPI details saved successfully.'
          : 'UPI details saved.',
      );
      return;
    }

    Alert.alert('Error', response.error || 'Failed to save bank details');
  };

  if (loading) {
    return (
      <View style={styles.centerState}>
        <Text style={styles.mutedText}>Loading profile...</Text>
      </View>
    );
  }

  if (!shopData) {
    return (
      <View style={styles.centerState}>
        <Text style={styles.errorText}>Unable to load shop data</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.profileScroll} contentContainerStyle={styles.profileContent}>
      <Text style={styles.profileTitle}>Shop Profile</Text>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Shop Information</Text>
        <View style={styles.infoRow}><Text style={styles.infoLabel}>Shop Name</Text><Text style={styles.infoValue}>{shopData.shop_name}</Text></View>
        <View style={styles.infoRow}><Text style={styles.infoLabel}>E-Canteen ID</Text><Text style={styles.infoValue}>{shopData.e_canteen_id}</Text></View>
        <View style={styles.infoRow}><Text style={styles.infoLabel}>Owner Name</Text><Text style={styles.infoValue}>{shopData.owner_name}</Text></View>
        <View style={styles.infoRow}><Text style={styles.infoLabel}>Phone</Text><Text style={styles.infoValue}>{shopData.phone}</Text></View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Online Payments</Text>

        <View style={styles.statusBanner}>
          <Text style={styles.statusTitle}>{shopData.supports_online_payment ? 'Online payments enabled' : 'Online payments pending setup'}</Text>
          <Text style={styles.statusText}>Shop owner UPI: {shopData.shop_owner_upi_id || 'Not added yet'}</Text>
        </View>

        <TextInput
          style={styles.input}
          placeholder="Shop owner UPI ID"
          placeholderTextColor="#8a8a8a"
          value={formData.shop_owner_upi_id || ''}
          onChangeText={value => updateField('shop_owner_upi_id', value)}
          autoCapitalize="none"
        />

        <TouchableOpacity style={[styles.primaryButton, isSaving && styles.buttonDisabled]} onPress={handleSave} disabled={isSaving}>
          <Text style={styles.primaryButtonText}>{isSaving ? 'Saving...' : 'Save UPI ID'}</Text>
        </TouchableOpacity>
      </View>

      {setShowDeleteAccountModal && (
        <TouchableOpacity style={styles.deleteButton} onPress={() => setShowDeleteAccountModal(true)}>
          <Text style={styles.deleteButtonText}>Delete Account</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  profileScroll: { flex: 1 },
  profileContent: { paddingBottom: 100 },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  mutedText: { fontSize: 16, color: '#666' },
  errorText: { fontSize: 16, color: '#d32f2f' },
  profileTitle: { fontSize: 26, fontWeight: '800', color: '#111', marginVertical: 10 },
  card: { backgroundColor: '#f8f9fa', padding: 16, borderRadius: 14, marginBottom: 18, gap: 10 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#222' },
  helperText: { fontSize: 13, lineHeight: 19, color: '#666', marginBottom: 4 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  infoLabel: { fontSize: 14, color: '#666', fontWeight: '500', flex: 1 },
  infoValue: { fontSize: 14, color: '#222', fontWeight: '600', flex: 1.4, textAlign: 'right' },
  statusBanner: { backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#e1e6eb', gap: 4 },
  statusTitle: { fontSize: 15, fontWeight: '700', color: '#111' },
  statusText: { fontSize: 13, color: '#5f6b76' },
  syncError: { fontSize: 13, color: '#d32f2f', marginTop: 6 },
  input: { borderWidth: 1, borderColor: '#d7dde3', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, fontSize: 14, backgroundColor: '#fff', color: '#111' },
  primaryButton: { backgroundColor: '#1976d2', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 6 },
  buttonDisabled: { opacity: 0.6 },
  primaryButtonText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  deleteButton: { backgroundColor: '#dc3545', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 12 },
  deleteButtonText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
