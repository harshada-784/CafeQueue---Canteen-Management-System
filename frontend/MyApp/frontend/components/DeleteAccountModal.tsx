import React, { useState } from 'react';
import { View, TouchableOpacity, Alert, Modal, ActivityIndicator } from 'react-native';
import { Text, TextInput } from '../components/GlobalComponents';
import { styles } from '../../css style/Login.styles';
import { authApi } from '../services/api';

interface DeleteAccountModalProps {
  visible: boolean;
  userName: string;
  userType: string;
  onClose: () => void;
  onSuccess: () => void;
}

export default function DeleteAccountModal({ visible, userName, userType, onClose, onSuccess }: DeleteAccountModalProps) {
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState<'confirm' | 'verify'>('confirm');

  const handleConfirmDelete = () => {
    const requiredConfirmText = `DELETE ${userName}`;
    if (confirmText.toUpperCase() !== requiredConfirmText.toUpperCase()) {
      setError(`Please type "${requiredConfirmText}" to confirm`);
      return;
    }
    setError('');
    setStep('verify');
  };

  const handleVerifyPassword = async () => {
    if (!password.trim()) {
      setError('Please enter your password');
      return;
    }

    setIsDeleting(true);
    setError('');

    try {
      // Call API to delete account
      const result = await authApi.deleteAccount();

      if (result.error) {
        setError(result.error);
        setIsDeleting(false);
      } else {
        Alert.alert(
          'Account Deleted',
          'Your account has been successfully deleted. You will be logged out now.',
          [
            {
              text: 'OK',
              onPress: () => {
                setPassword('');
                setConfirmText('');
                setStep('confirm');
                onSuccess();
              },
            },
          ]
        );
      }
    } catch (err) {
      setError('An error occurred. Please try again.');
      setIsDeleting(false);
    }
  };

  const handleClose = () => {
    setPassword('');
    setConfirmText('');
    setError('');
    setStep('confirm');
    onClose();
  };

  const requiredConfirmText = `DELETE ${userName}`;

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)' }}>
        <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 24, width: '85%', maxWidth: 400 }}>
          {/* Header */}
          <View style={{ marginBottom: 20 }}>
            <Text style={{ fontSize: 20, fontWeight: '700', color: '#d32f2f', marginBottom: 8 }}>
              ⚠️ Delete Account
            </Text>
            <Text style={{ fontSize: 14, color: '#666', lineHeight: 20 }}>
              This action is permanent and cannot be undone. All your data will be deleted.
            </Text>
          </View>

          {step === 'confirm' && (
            <>
              <View style={{ marginBottom: 16, padding: 12, backgroundColor: '#fff3e0', borderRadius: 8, borderLeftWidth: 4, borderLeftColor: '#ff9800' }}>
                <Text style={{ fontSize: 13, color: '#e65100', lineHeight: 18 }}>
                  To confirm deletion, please type "{requiredConfirmText}" below:
                </Text>
              </View>

              <TextInput
                style={[styles.input, { marginBottom: 16 }]}
                placeholder={`Type: ${requiredConfirmText}`}
                placeholderTextColor="#ccc"
                value={confirmText}
                onChangeText={setConfirmText}
                autoCapitalize="none"
              />

              {error ? <Text style={[styles.errorText, { marginBottom: 16 }]}>{error}</Text> : null}

              <View style={{ flexDirection: 'row', gap: 12 }}>
                <TouchableOpacity
                  style={[styles.button, { flex: 1, backgroundColor: '#e0e0e0' }]}
                  onPress={handleClose}
                >
                  <Text style={[styles.buttonText, { color: '#333' }]}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.button,
                    { flex: 1, backgroundColor: '#d32f2f' },
                    !confirmText.trim() && { opacity: 0.6 },
                  ]}
                  onPress={handleConfirmDelete}
                  disabled={!confirmText.trim()}
                >
                  <Text style={styles.buttonText}>Proceed</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {step === 'verify' && (
            <>
              <View style={{ marginBottom: 16, padding: 12, backgroundColor: '#ffebee', borderRadius: 8, borderLeftWidth: 4, borderLeftColor: '#d32f2f' }}>
                <Text style={{ fontSize: 13, color: '#b71c1c', lineHeight: 18 }}>
                  Enter your password to confirm deletion:
                </Text>
              </View>

              <TextInput
                style={[styles.input, { marginBottom: 16 }]}
                placeholder="Enter password"
                placeholderTextColor="#999"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />

              {error ? <Text style={[styles.errorText, { marginBottom: 16 }]}>{error}</Text> : null}

              <View style={{ flexDirection: 'row', gap: 12 }}>
                <TouchableOpacity
                  style={[
                    styles.button,
                    { flex: 1, backgroundColor: '#e0e0e0' },
                    isDeleting && { opacity: 0.6 },
                  ]}
                  onPress={() => setStep('confirm')}
                  disabled={isDeleting}
                >
                  <Text style={[styles.buttonText, { color: '#333' }]}>Back</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.button,
                    { flex: 1, backgroundColor: '#d32f2f' },
                    (!password.trim() || isDeleting) && { opacity: 0.6 },
                  ]}
                  onPress={handleVerifyPassword}
                  disabled={!password.trim() || isDeleting}
                >
                  {isDeleting ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.buttonText}>Delete My Account</Text>
                  )}
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}
