import React, { useMemo, useRef, useState } from 'react';
import { Alert, StyleSheet, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { WebViewMessageEvent } from 'react-native-webview';
import { Text as GlobalText } from '../components/GlobalComponents';
import { BoundaryPoint } from '../services/api';

interface Props {
  initialBoundary?: BoundaryPoint[];
  onSave: (boundary: BoundaryPoint[]) => void | Promise<void>;
}

function buildLeafletHtml(initialBoundary: BoundaryPoint[]): string {
  const serializedBoundary = JSON.stringify(initialBoundary || []);

  return `<!DOCTYPE html>
  <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <style>
        html, body, #map {
          margin: 0;
          padding: 0;
          width: 100%;
          height: 100%;
          background: #f6f3ef;
        }
        .leaflet-container {
          font-family: sans-serif;
        }
      </style>
    </head>
    <body>
      <div id="map"></div>
      <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
      <script>
        const initialBoundary = ${serializedBoundary};
        const fallbackCenter = [12.9716, 77.5946];

        const map = L.map('map').setView(
          initialBoundary.length ? [initialBoundary[0].latitude, initialBoundary[0].longitude] : fallbackCenter,
          initialBoundary.length ? 16 : 13
        );

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 20,
          attribution: '&copy; OpenStreetMap contributors',
        }).addTo(map);

        let boundary = initialBoundary.slice();
        let markers = [];
        let polygon = null;

        function emitBoundary() {
          window.ReactNativeWebView.postMessage(JSON.stringify(boundary));
        }

        function redraw() {
          markers.forEach(marker => map.removeLayer(marker));
          markers = [];

          if (polygon) {
            map.removeLayer(polygon);
            polygon = null;
          }

          boundary.forEach((point, index) => {
            const marker = L.marker([point.latitude, point.longitude]).addTo(map);
            marker.bindPopup('Point ' + (index + 1));
            markers.push(marker);
          });

          if (boundary.length >= 3) {
            polygon = L.polygon(
              boundary.map(point => [point.latitude, point.longitude]),
              { color: '#8b5e3c', fillColor: '#c09a7e', fillOpacity: 0.28, weight: 3 }
            ).addTo(map);
          }

          if (boundary.length) {
            const latLngs = boundary.map(point => [point.latitude, point.longitude]);
            map.fitBounds(latLngs, { padding: [24, 24] });
          }
        }

        map.on('click', function(event) {
          boundary.push({
            latitude: event.latlng.lat,
            longitude: event.latlng.lng,
          });
          redraw();
          emitBoundary();
        });

        window.clearMap = function() {
          boundary = [];
          redraw();
          emitBoundary();
        };

        window.removeLastPoint = function() {
          boundary.pop();
          redraw();
          emitBoundary();
        };

        redraw();
        emitBoundary();
      </script>
    </body>
  </html>`;
}

export default function LeafletMapScreen({ initialBoundary = [], onSave }: Props) {
  const webViewRef = useRef<WebView>(null);
  const [boundary, setBoundary] = useState<BoundaryPoint[]>(initialBoundary);
  const [saving, setSaving] = useState(false);

  const html = useMemo(() => buildLeafletHtml(initialBoundary), [initialBoundary]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data) as BoundaryPoint[];
      setBoundary(payload);
    } catch (error) {
      console.error('Failed to parse boundary payload:', error);
    }
  };

  const clearBoundary = () => {
    webViewRef.current?.injectJavaScript('window.clearMap(); true;');
  };

  const removeLastPoint = () => {
    webViewRef.current?.injectJavaScript('window.removeLastPoint(); true;');
  };

  const saveBoundary = async () => {
    if (boundary.length < 3) {
      Alert.alert('Error', 'Minimum 3 points required');
      return;
    }

    try {
      setSaving(true);
      await onSave(boundary);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save boundary';
      Alert.alert('Error', message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.mapCard}>
        <WebView
          key={JSON.stringify(initialBoundary)}
          ref={webViewRef}
          originWhitelist={['*']}
          source={{ html }}
          javaScriptEnabled
          domStorageEnabled
          onMessage={handleMessage}
          style={styles.map}
        />
      </View>

      <View style={styles.infoCard}>
        <GlobalText style={styles.infoTitle}>Boundary Builder</GlobalText>
        <GlobalText style={styles.infoText}>Tap on the map to add college boundary points.</GlobalText>
        <GlobalText style={styles.infoText}>Points added: {boundary.length}</GlobalText>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity style={[styles.button, styles.secondaryButton]} onPress={removeLastPoint}>
          <GlobalText style={styles.secondaryButtonText}>Undo Last Point</GlobalText>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.button, styles.dangerButton]} onPress={clearBoundary}>
          <GlobalText style={styles.buttonText}>Clear</GlobalText>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.button, styles.primaryButton]} onPress={saveBoundary} disabled={saving}>
          <GlobalText style={styles.buttonText}>{saving ? 'Saving...' : 'Save Boundary'}</GlobalText>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  mapCard: {
    height: 420,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#ddd6cd',
    backgroundColor: '#fff',
  },
  map: {
    flex: 1,
    backgroundColor: '#fff',
  },
  infoCard: {
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 16,
    padding: 16,
    gap: 6,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#2e241c',
  },
  infoText: {
    fontSize: 14,
    color: '#5d5145',
  },
  actions: {
    gap: 12,
  },
  button: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: '#7a5233',
  },
  secondaryButton: {
    backgroundColor: '#efe7df',
  },
  dangerButton: {
    backgroundColor: '#c84d4d',
  },
  buttonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButtonText: {
    color: '#4c3b2c',
    fontSize: 15,
    fontWeight: '700',
  },
});
