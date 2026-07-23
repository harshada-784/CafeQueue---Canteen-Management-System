import React, { useState } from 'react';
import { View, TouchableOpacity, Alert, ScrollView, ActivityIndicator } from 'react-native';
import { Text, TextInput } from '../components/GlobalComponents';
import Background from '../Background';
import { styles } from '../../css style/Login.styles';

interface StudentProfileProps {
  userName: string;
  userMobile: string;
  collegeName: string;
  onBack: () => void;
  onUpdate?: (name: string, mobile: string) => void;
}

export default function StudentProfile({ userName, userMobile, collegeName, onBack, onUpdate }: StudentProfileProps) {
  const [editUsername, setEditUsername] = useState(userName);
  const [editMobile, setEditMobile] = useState(userMobile);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleEdit = () => {
    setIsEditing(true);
    setError('');
    setSuccessMessage('');
  };

  const handleCancel = () => {
    setEditUsername(userName);
    setEditMobile(userMobile);
    setIsEditing(false);
    setError('');
    setSuccessMessage('');
  };

  const handleSave = async () => {
    setError('');
    setSuccessMessage('');

    // Validate inputs
    if (!editUsername.trim()) {
      setError('Username is required');
      return;
    }

    if (!editMobile.trim() || editMobile.length !== 10) {
      setError('Please enter a valid 10-digit mobile number');
      return;
    }

    setIsSaving(true);
    if (onUpdate) onUpdate(editUsername.trim(), editMobile.trim());
    setSuccessMessage('Profile updated successfully!');
    setTimeout(() => {
      setIsEditing(false);
      setSuccessMessage('');
    }, 2000);
    setIsSaving(false);
  };

  return (
    <Background>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20 }}>
        <View style={{ marginBottom: 20 }}>
          <TouchableOpacity onPress={onBack}>
            <Text style={{ fontSize: 16, color: '#007BFF' }}>← Back</Text>
          </TouchableOpacity>
        </View>

        <View style={{ backgroundColor: '#fff', borderRadius: 12, padding: 20, marginBottom: 20 }}>
          <Text style={{ fontSize: 20, fontWeight: '700', marginBottom: 16, color: '#333' }}>
            Profile Settings
          </Text>

          {!isEditing ? (
            <>
              {/* View Mode */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>Username</Text>
                <Text style={{ fontSize: 16, fontWeight: '600', color: '#333' }}>{editUsername}</Text>
              </View>

              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>Mobile Number</Text>
                <Text style={{ fontSize: 16, fontWeight: '600', color: '#333' }}>{editMobile}</Text>
              </View>

              <View style={{ marginBottom: 20 }}>
                <Text style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>College</Text>
                <Text style={{ fontSize: 16, fontWeight: '600', color: '#333' }}>{collegeName}</Text>
              </View>

              <TouchableOpacity
                style={styles.button}
                onPress={handleEdit}
              >
                <Text style={styles.buttonText}>Edit Profile</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              {/* Edit Mode */}
              <>
                  <TextInput
                    style={[styles.input, { marginBottom: 16 }]}
                    placeholder="Username"
                    value={editUsername}
                    onChangeText={setEditUsername}
                    placeholderTextColor="#999"
                  />

                  <TextInput
                    style={[styles.input, { marginBottom: 16 }]}
                    placeholder="Mobile Number"
                    value={editMobile}
                    onChangeText={(text) => {
                      const numericText = text.replace(/[^0-9]/g, '');
                      setEditMobile(numericText);
                    }}
                    keyboardType="phone-pad"
                    maxLength={10}
                    placeholderTextColor="#999"
                  />

                  {error ? <Text style={[styles.errorText, { marginBottom: 16 }]}>{error}</Text> : null}
                  {successMessage ? (
                    <Text style={{ color: '#4CAF50', fontSize: 14, marginBottom: 16 }}>{successMessage}</Text>
                  ) : null}

                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <TouchableOpacity
                      style={[styles.button, { flex: 1, backgroundColor: '#e0e0e0' }]}
                      onPress={handleCancel}
                      disabled={isSaving}
                    >
                      <Text style={[styles.buttonText, { color: '#333' }]}>Cancel</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.button,
                        { flex: 1 },
                        (!editUsername.trim() || !editMobile.trim() || isSaving) && { opacity: 0.6 },
                      ]}
                      onPress={handleSave}
                      disabled={!editUsername.trim() || !editMobile.trim() || isSaving}
                    >
                      {isSaving ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Text style={styles.buttonText}>Save Changes</Text>
                      )}
                    </TouchableOpacity>
                  </View>
              </>
            </>
          )}
        </View>
      </ScrollView>
    </Background>
  );
}
