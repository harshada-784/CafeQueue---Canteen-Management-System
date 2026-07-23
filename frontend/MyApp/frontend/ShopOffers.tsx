import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { Offer, offersApi } from './services/api';
import { useRealtimeUpdates, RealtimeUpdate } from './realtimeStore';

interface ShopOffersProps {
  shopId: number;
}

export default function ShopOffers({ shopId }: ShopOffersProps) {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchShopOffers();
  }, [shopId]);

  // Real-time updates for offers
  useRealtimeUpdates((update: RealtimeUpdate) => {
    if (update.type === 'offer_created' || 
        update.type === 'offer_updated' || 
        update.type === 'offer_deleted') {
      // Refresh offers when there's an update
      fetchShopOffers();
    }
  });

  const fetchShopOffers = async () => {
    try {
      setLoading(true);
      const response = await offersApi.getShopOffers(shopId);
      if (response.data) {
        setOffers(response.data);
      }
      if (response.error) {
        setError(response.error);
      }
    } catch (err) {
      console.error('Error fetching shop offers:', err);
      setError('Failed to load offers');
    } finally {
      setLoading(false);
    }
  };

  const formatDiscount = (offer: Offer) => {
    if (offer.discount_type === 'percentage') {
      return `${offer.discount_value}% OFF`;
    } else {
      return `₹${offer.discount_value} OFF`;
    }
  };

  const getConditions = (offer: Offer) => {
    const conditions = [];
    if (offer.min_order_amount) {
      conditions.push(`Min order: ₹${offer.min_order_amount}`);
    }
    if (offer.max_discount_amount) {
      conditions.push(`Max discount: ₹${offer.max_discount_amount}`);
    }
    if (offer.validity_days) {
      conditions.push(`Valid for ${offer.validity_days} days`);
    }
    return conditions;
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>🎉 Special Offers</Text>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading offers...</Text>
        </View>
      </View>
    );
  }

  if (error || offers.length === 0) {
    return null; // Don't show offers section if there are none or if there's an error
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>🎉 Special Offers</Text>
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContainer}
      >
        {offers.map((offer) => (
          <TouchableOpacity 
            key={offer.id} 
            style={styles.offerCard}
            onPress={() => {
              Alert.alert('Offer Details', `${offer.title}\n\n${offer.description}\n\n${formatDiscount(offer)}\n${getConditions(offer).join('\n')}`);
            }}
          >
            <View style={{ flex: 1 }}>
              <View style={styles.offerHeader}>
                <Text style={styles.offerTitle} numberOfLines={2}>
                  {offer.title}
                </Text>
                <View style={styles.discountBadge}>
                  <Text style={styles.discountText}>
                    {formatDiscount(offer)}
                  </Text>
                </View>
              </View>
              
              <Text style={styles.offerDescription} numberOfLines={2}>
                {offer.description}
              </Text>
              
              <View style={styles.conditionsContainer}>
                {getConditions(offer).slice(0, 1).map((condition, index) => (
                  <Text key={index} style={styles.conditionText}>
                    • {condition}
                  </Text>
                ))}
              </View>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 12,
    paddingHorizontal: 16,
  },
  loadingContainer: {
    padding: 20,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 14,
    color: '#6B7280',
  },
  scrollContainer: {
    paddingHorizontal: 16,
    gap: 12,
  },
  offerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 12,
    width: 320,
    height: 100,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    flexDirection: 'row',
  },
  offerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
    flex: 1,
  },
  offerTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    flex: 1,
    marginRight: 8,
  },
  discountBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  discountText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  offerDescription: {
    fontSize: 11,
    color: '#4B5563',
    marginBottom: 6,
    lineHeight: 14,
    flex: 1,
  },
  conditionsContainer: {
    marginBottom: 8,
  },
  conditionText: {
    fontSize: 10,
    color: '#6B7280',
    marginBottom: 1,
  },
});
