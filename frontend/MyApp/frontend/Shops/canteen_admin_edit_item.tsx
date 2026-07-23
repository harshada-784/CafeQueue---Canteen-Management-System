import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity, Image, Alert, Platform } from 'react-native';
import { launchImageLibrary, ImagePickerResponse, MediaType } from 'react-native-image-picker';
import { Text, TextInput } from '../components/GlobalComponents';
import Background from '../Background';
import { MenuItem, menuApi } from '../services/api';
import { styles } from '../../css style/canteen_admin_edit_item.styles';
import { realtimeStore } from '../realtimeStore';

interface Props {
  itemId: number;
  onDone: () => void;
  onBack?: () => void;
  userName?: string;
}

export default function CanteenAdminEditItem({ itemId, onDone, onBack, userName = 'User' }: Props) {
  const [item, setItem] = useState<MenuItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [imageUri, setImageUri] = useState('');

  useEffect(() => {
    fetchItem();
  }, [itemId]);

  const fetchItem = async () => {
    try {
      setLoading(true);
      const response = await menuApi.getMyItems();
      if (response.data) {
        const foundItem = response.data.find((i: MenuItem) => i.id === itemId);
        if (foundItem) {
          setItem(foundItem);
          setName(foundItem.name);
          setPrice(foundItem.price);
          setImageUri(foundItem.image_url || '');
        }
      }
    } catch (error) {
      console.error('Error fetching item:', error);
      Alert.alert('Error', 'Failed to load item');
    } finally {
      setLoading(false);
    }
  };

  const handleImagePicker = () => {
    const options = {
      mediaType: 'photo' as MediaType,
      includeBase64: false,
      maxHeight: 2000,
      maxWidth: 2000,
      quality: 0.8 as any,
    };

    launchImageLibrary(options, (response: ImagePickerResponse) => {
      if (response.didCancel || response.errorMessage) {
        return;
      }

      if (response.assets && response.assets[0]) {
        const imageUri = response.assets[0].uri;
        if (imageUri) {
          setImageUri(imageUri);
        }
      }
    });
  };

  const handleSave = async () => {
    const n = name.trim();
    const p = Number(price);
    if (!n || isNaN(p)) {
      Alert.alert('Error', 'Please enter valid name and price');
      return;
    }

    try {
      const itemData = {
        name: n,
        price: price,
        image_url: imageUri.trim() || undefined,
      };

      const response = await menuApi.update(itemId, itemData);
      if (response.data) {
        // Trigger real-time update for students
        realtimeStore.triggerUpdate({
          type: 'menu_item_updated',
          data: response.data
        });
        
        Alert.alert('Success', 'Item updated successfully');
        onDone();
      }
    } catch (error) {
      console.error('Error updating item:', error);
      Alert.alert('Error', 'Failed to update item');
    }
  };

  return (
    <Background>
      <View style={styles.container}>
        {/* Back button */}
        <View style={styles.topBar}>
          {!!onBack && (
            <TouchableOpacity onPress={onBack} style={styles.backButton}>
              <Text style={styles.backIcon}>←</Text>
            </TouchableOpacity>
          )}
        </View>
        {/* No profile/greeting on this screen as requested */}
        <Text style={styles.title}>Edit item in{`\n`}Daily Specials</Text>
        <TextInput
          placeholder="Enter Item Name..."
          placeholderTextColor="#666"
          style={styles.input}
          value={name}
          onChangeText={setName}
        />
        <TextInput
          placeholder="Item Price"
          placeholderTextColor="#666"
          keyboardType="numeric"
          style={styles.input}
          value={price}
          onChangeText={setPrice}
        />
        
        {/* Image Section */}
        <View style={styles.imageSection}>
          {imageUri?.trim() ? (
            <View style={styles.imagePreviewContainer}>
              <Image
                source={{ uri: imageUri.trim() }}
                style={styles.preview}
                resizeMode="cover"
              />
              <TouchableOpacity 
                style={styles.changeImageBtn}
                onPress={handleImagePicker}
              >
                <Text style={styles.changeImageBtnText}>📷 Change Image</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity 
              style={styles.addImageBtn}
              onPress={handleImagePicker}
            >
              <Text style={styles.addImageBtnText}>📷 Add Image from Gallery</Text>
            </TouchableOpacity>
          )}
        </View>
        
        <TouchableOpacity style={styles.button} onPress={handleSave}>
          <Text style={styles.buttonText}>Proceed to Add</Text>
        </TouchableOpacity>
      </View>
    </Background>
  );
}
