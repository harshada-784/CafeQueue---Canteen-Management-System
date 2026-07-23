import React, { useEffect, useState } from 'react';
import { View, TextInput, TouchableOpacity, Alert } from 'react-native';
import { Text as GlobalText } from '../components/GlobalComponents';
import { geolocationBoundaryStyles } from '../../css style/GeolocationBoundary.styles';
import { getUserLocation } from '../Service/locationServices';

interface BoundaryPoint {
  latitude: number;
  longitude: number;
}

interface Props {
  onSave: (config: { center: BoundaryPoint; radiusMeters: number }) => void;
  initialCenter?: BoundaryPoint | null;
  initialRadiusMeters?: number;
}

const DEFAULT_RADIUS_METERS = 300;

export default function CollegeRadiusBoundary({
  onSave,
  initialCenter,
  initialRadiusMeters = DEFAULT_RADIUS_METERS,
}: Props) {
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [radiusMeters, setRadiusMeters] = useState(String(initialRadiusMeters));
  const [fetchingLocation, setFetchingLocation] = useState(false);

  useEffect(() => {
    if (initialCenter) {
      setLatitude(String(initialCenter.latitude));
      setLongitude(String(initialCenter.longitude));
    } else {
      setLatitude('');
      setLongitude('');
    }
  }, [initialCenter]);

  useEffect(() => {
    setRadiusMeters(String(initialRadiusMeters));
  }, [initialRadiusMeters]);

  const handleSave = () => {
    const parsedLatitude = Number.parseFloat(latitude);
    const parsedLongitude = Number.parseFloat(longitude);
    const parsedRadius = Number.parseInt(radiusMeters, 10);

    if (!Number.isFinite(parsedLatitude) || !Number.isFinite(parsedLongitude)) {
      Alert.alert('Error', 'Please enter a valid latitude and longitude.');
      return;
    }

    if (!Number.isFinite(parsedRadius) || parsedRadius <= 0) {
      Alert.alert('Error', 'Please enter a valid radius in meters.');
      return;
    }

    onSave({
      center: {
        latitude: parsedLatitude,
        longitude: parsedLongitude,
      },
      radiusMeters: parsedRadius,
    });
  };

  const handleClear = () => {
    setLatitude('');
    setLongitude('');
    setRadiusMeters(String(DEFAULT_RADIUS_METERS));
  };

  const handleUseCurrentLocation = async () => {
    try {
      setFetchingLocation(true);
      const location = await getUserLocation();
      setLatitude(String(location.latitude));
      setLongitude(String(location.longitude));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to fetch current location.';
      Alert.alert('Location error', message);
    } finally {
      setFetchingLocation(false);
    }
  };

  return (
    <View style={geolocationBoundaryStyles.formContainer}>
      <GlobalText style={geolocationBoundaryStyles.formTitle}>College Location Radius</GlobalText>

      <View style={geolocationBoundaryStyles.boundaryInfo}>
        <View style={geolocationBoundaryStyles.infoRow}>
          <GlobalText style={geolocationBoundaryStyles.infoLabel}>Center point:</GlobalText>
          <GlobalText style={geolocationBoundaryStyles.infoValue}>One coordinate only</GlobalText>
        </View>
        <View style={geolocationBoundaryStyles.infoRow}>
          <GlobalText style={geolocationBoundaryStyles.infoLabel}>Allowed radius:</GlobalText>
          <GlobalText style={geolocationBoundaryStyles.infoValue}>{radiusMeters || DEFAULT_RADIUS_METERS} meters</GlobalText>
        </View>
      </View>

      <View style={geolocationBoundaryStyles.instructionsList}>
        <GlobalText style={{ fontSize: 16, fontWeight: '700', color: '#5D4037', marginBottom: 16 }}>
          Setup Instructions
        </GlobalText>

        <View style={geolocationBoundaryStyles.instructionItem}>
          <View style={geolocationBoundaryStyles.instructionNumber}>
            <GlobalText style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>1</GlobalText>
          </View>
          <GlobalText style={geolocationBoundaryStyles.instructionText}>
            Enter the college latitude and longitude once.
          </GlobalText>
        </View>

        <View style={geolocationBoundaryStyles.instructionItem}>
          <View style={geolocationBoundaryStyles.instructionNumber}>
            <GlobalText style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>2</GlobalText>
          </View>
          <GlobalText style={geolocationBoundaryStyles.instructionText}>
            Adjust the radius in meters. We start with 300m as a practical default.
          </GlobalText>
        </View>

        <View style={geolocationBoundaryStyles.instructionItem}>
          <View style={geolocationBoundaryStyles.instructionNumber}>
            <GlobalText style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>3</GlobalText>
          </View>
          <GlobalText style={geolocationBoundaryStyles.instructionText}>
            Students can order only when their live location is within that distance.
          </GlobalText>
        </View>
      </View>

      <View style={geolocationBoundaryStyles.form}>
        <GlobalText style={{ fontSize: 16, fontWeight: '700', color: '#5D4037', marginBottom: 16 }}>
          College Coordinate
        </GlobalText>

        <TouchableOpacity
          style={{
            backgroundColor: '#e9dfd5',
            borderRadius: 12,
            paddingVertical: 14,
            alignItems: 'center',
            marginBottom: 16,
            borderWidth: 1,
            borderColor: '#d8c7b9',
          }}
          onPress={handleUseCurrentLocation}
          disabled={fetchingLocation}
        >
          <GlobalText style={{ color: '#5D4037', fontSize: 15, fontWeight: '700' }}>
            {fetchingLocation ? 'Fetching Current Location...' : 'Use Current Location'}
          </GlobalText>
        </TouchableOpacity>

        <View style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }}>
          <View style={{ flex: 1 }}>
            <GlobalText style={{ fontSize: 14, fontWeight: '600', color: '#666', marginBottom: 4 }}>
              Latitude
            </GlobalText>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: '#e0e0e0',
                borderRadius: 8,
                paddingHorizontal: 12,
                paddingVertical: 12,
                fontSize: 16,
                backgroundColor: '#fff',
              }}
              value={latitude}
              onChangeText={setLatitude}
              placeholder="Enter latitude"
              keyboardType="numeric"
            />
          </View>

          <View style={{ flex: 1 }}>
            <GlobalText style={{ fontSize: 14, fontWeight: '600', color: '#666', marginBottom: 4 }}>
              Longitude
            </GlobalText>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: '#e0e0e0',
                borderRadius: 8,
                paddingHorizontal: 12,
                paddingVertical: 12,
                fontSize: 16,
                backgroundColor: '#fff',
              }}
              value={longitude}
              onChangeText={setLongitude}
              placeholder="Enter longitude"
              keyboardType="numeric"
            />
          </View>
        </View>

        <GlobalText style={{ fontSize: 16, fontWeight: '700', color: '#5D4037', marginBottom: 12 }}>
          Radius
        </GlobalText>

        <TextInput
          style={{
            borderWidth: 1,
            borderColor: '#e0e0e0',
            borderRadius: 8,
            paddingHorizontal: 12,
            paddingVertical: 12,
            fontSize: 16,
            backgroundColor: '#fff',
          }}
          value={radiusMeters}
          onChangeText={setRadiusMeters}
          placeholder={`Default ${DEFAULT_RADIUS_METERS}`}
          keyboardType="numeric"
        />
      </View>

      <View style={geolocationBoundaryStyles.actionContainer}>
        <View style={geolocationBoundaryStyles.actionButtons}>
          <TouchableOpacity
            style={[geolocationBoundaryStyles.actionButton, geolocationBoundaryStyles.saveButton]}
            onPress={handleSave}
          >
            <GlobalText style={geolocationBoundaryStyles.actionButtonText}>Save</GlobalText>
          </TouchableOpacity>

          <TouchableOpacity
            style={[geolocationBoundaryStyles.actionButton, geolocationBoundaryStyles.cancelButton]}
            onPress={handleClear}
          >
            <GlobalText style={geolocationBoundaryStyles.actionButtonText}>Clear</GlobalText>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
