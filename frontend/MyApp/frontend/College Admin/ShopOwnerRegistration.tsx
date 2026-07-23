import React, { useState } from 'react';
import { View, TextInput, TouchableOpacity, Alert, ScrollView, Modal } from 'react-native';
import { Text as GlobalText } from '../components/GlobalComponents';
import { shopManagementStyles as styles } from '../../css style/ShopManagement.styles';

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
  visible: boolean;
  onClose: () => void;
  onAddOwner: (owner: Omit<ShopOwner, 'id' | 'eCanteenId' | 'registrationDate'>) => Promise<void>;
}

export default function ShopOwnerRegistration({ visible, onClose, onAddOwner }: Props) {
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [registeredOwner, setRegisteredOwner] = useState<ShopOwner | null>(null);

  const generateECanteenId = (): string => {
    // Generate E-Canteen ID format: E-CANTEEN-XXXX (4 random digits)
    const randomDigits = Math.floor(1000 + Math.random() * 9000);
    return `E-CANTEEN-${randomDigits}`;
  };

  const handleRegisterOwner = async () => {
    if (!shopName.trim() || !ownerName.trim() || !mobileNumber.trim()) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }

    // Validate mobile number with country code
    const cleanedNumber = mobileNumber.replace(/\s/g, ''); // Remove spaces
    if (!cleanedNumber.startsWith('+') || cleanedNumber.length < 12) {
      Alert.alert('Error', 'Please enter a valid mobile number with country code (e.g., +919876543210)');
      return;
    }

    setIsRegistering(true);

    try {
      await onAddOwner({
        shopName: shopName.trim(),
        ownerName: ownerName.trim(),
        ownerMobileNumber: cleanedNumber, // Send cleaned number with country code
        isActive: true,
      });
      
      // Clear form after successful registration
      setShopName('');
      setOwnerName('');
      setMobileNumber('');
      setIsRegistering(false);
      
      Alert.alert('Success', 'Shop owner registered successfully!');
    } catch (error) {
      setIsRegistering(false);
      // Error is handled in the parent component
    }
  };

  const handleClose = () => {
    setShopName('');
    setOwnerName('');
    setMobileNumber('');
    setRegisteredOwner(null);
    onClose();
  };

  const copyToClipboard = () => {
    if (registeredOwner?.eCanteenId) {
      Alert.alert('Copied', `E-Canteen ID ${registeredOwner.eCanteenId} copied to clipboard`);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.formContainer}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 50 }}
        >
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={handleClose} style={styles.backButton}>
              <GlobalText style={styles.backIcon}>←</GlobalText>
            </TouchableOpacity>
            <View style={styles.headerRightPlaceholder} />
          </View>

          <GlobalText style={styles.formTitle}>
            Register Shop Owner
          </GlobalText>

          {!registeredOwner ? (
            <>
              <View style={styles.profileSection}>
                <TextInput
                  style={styles.input}
                  placeholder="Shop Name *"
                  value={shopName}
                  onChangeText={setShopName}
                  placeholderTextColor="#999"
                  editable={!isRegistering}
                />

                <TextInput
                  style={styles.input}
                  placeholder="Owner Name *"
                  value={ownerName}
                  onChangeText={setOwnerName}
                  placeholderTextColor="#999"
                  editable={!isRegistering}
                />

                <TextInput
                  style={styles.input}
                  placeholder="Owner Mobile Number with Country Code (e.g., +919876543210)"
                  value={mobileNumber}
                  onChangeText={(text) => {
                    // Allow +, digits, and spaces
                    const cleanedText = text.replace(/[^0-9+\s]/g, '');
                    setMobileNumber(cleanedText);
                  }}
                  keyboardType="phone-pad"
                  maxLength={15} // +91 + 10 digits = 13, plus some buffer
                  placeholderTextColor="#999"
                  editable={!isRegistering}
                />

                <TouchableOpacity
                  style={[
                    styles.button,
                    (!shopName.trim() || !ownerName.trim() || !mobileNumber.trim() || !mobileNumber.startsWith('+') || mobileNumber.replace(/\s/g, '').length < 12 || isRegistering) && { opacity: 0.6, backgroundColor: '#ccc' },
                  ]}
                  onPress={handleRegisterOwner}
                  disabled={!shopName.trim() || !ownerName.trim() || !mobileNumber.trim() || !mobileNumber.startsWith('+') || mobileNumber.replace(/\s/g, '').length < 12 || isRegistering}
                >
                  <GlobalText style={styles.buttonText}>
                    {isRegistering ? 'Registering...' : 'Register Owner'}
                  </GlobalText>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <>
              <View style={[styles.profileSection, { backgroundColor: '#f0f9f7', padding: 20, borderRadius: 10 }]}>
                <GlobalText style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 16, color: '#333' }}>
                  ✓ Owner Registered Successfully
                </GlobalText>

                <View style={{ marginBottom: 16 }}>
                  <GlobalText style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>
                    Shop Name
                  </GlobalText>
                  <GlobalText style={{ fontSize: 16, fontWeight: '600', color: '#333' }}>
                    {registeredOwner.shopName}
                  </GlobalText>
                </View>

                <View style={{ marginBottom: 16 }}>
                  <GlobalText style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>
                    Owner Name
                  </GlobalText>
                  <GlobalText style={{ fontSize: 16, fontWeight: '600', color: '#333' }}>
                    {registeredOwner.ownerName}
                  </GlobalText>
                </View>

                <View style={{ marginBottom: 16 }}>
                  <GlobalText style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>
                    Mobile Number
                  </GlobalText>
                  <GlobalText style={{ fontSize: 16, fontWeight: '600', color: '#333' }}>
                    {registeredOwner.ownerMobileNumber}
                  </GlobalText>
                </View>

                <View style={{ marginBottom: 20, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: '#ddd' }}>
                  <GlobalText style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>
                    E-Canteen ID (Share with Shop Owner)
                  </GlobalText>
                  <TouchableOpacity
                    style={{
                      backgroundColor: '#fff',
                      padding: 12,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: '#27ae60',
                      borderStyle: 'dashed',
                      alignItems: 'center',
                      marginBottom: 8,
                    }}
                    onPress={copyToClipboard}
                  >
                    <GlobalText style={{ fontSize: 18, fontWeight: 'bold', color: '#27ae60' }}>
                      {registeredOwner.eCanteenId}
                    </GlobalText>
                  </TouchableOpacity>
                  <GlobalText style={{ fontSize: 11, color: '#999', fontStyle: 'italic' }}>
                    Tap to copy • Share this ID with the shop owner during signup
                  </GlobalText>
                </View>

                <GlobalText style={{ fontSize: 11, color: '#666', marginBottom: 16 }}>
                  The shop owner will use this E-Canteen ID during signup along with their mobile number to complete registration.
                </GlobalText>

                <TouchableOpacity
                  style={styles.button}
                  onPress={handleClose}
                >
                  <GlobalText style={styles.buttonText}>Done</GlobalText>
                </TouchableOpacity>
              </View>
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}
