import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { Offer, offersApi } from '../services/api';

interface OffersSectionProps {
  onOfferPress?: (offer: Offer) => void;
}

export default function OffersSection({ onOfferPress }: OffersSectionProps) {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchOffers();
  }, []);

  const fetchOffers = async () => {
    try {
      setLoading(true);
      const response = await offersApi.getCollegeOffers();
      if (response.data) {
        setOffers(response.data);
      }
      if (response.error) {
        setError(response.error);
      }
    } catch (err) {
      console.error('Error fetching offers:', err);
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
            onPress={() => onOfferPress?.(offer)}
          >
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
            
            <Text style={styles.offerDescription} numberOfLines={3}>
              {offer.description}
            </Text>
            
            <View style={styles.conditionsContainer}>
              {getConditions(offer).map((condition, index) => (
                <Text key={index} style={styles.conditionText}>
                  • {condition}
                </Text>
              ))}
            </View>
            
            <TouchableOpacity 
              style={styles.viewOfferButton}
              onPress={() => onOfferPress?.(offer)}
            >
              <Text style={styles.viewOfferText}>View Offer</Text>
            </TouchableOpacity>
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
    fontSize: 20,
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
    fontSize: 16,
    color: '#6B7280',
  },
  scrollContainer: {
    paddingHorizontal: 16,
    gap: 12,
  },
  offerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    width: 280,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  offerHeader: {
    marginBottom: 8,
  },
  offerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
    flex: 1,
  },
  discountBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  discountText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  offerDescription: {
    fontSize: 14,
    color: '#4B5563',
    marginBottom: 12,
    lineHeight: 18,
  },
  conditionsContainer: {
    marginBottom: 12,
  },
  conditionText: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 2,
  },
  viewOfferButton: {
    backgroundColor: '#3B82F6',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    alignItems: 'center',
  },
  viewOfferText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
