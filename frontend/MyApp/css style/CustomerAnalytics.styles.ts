import { StyleSheet } from 'react-native';

export const customerAnalyticsStyles = StyleSheet.create({
  kpiCard: {
    backgroundColor: '#2196F3',
    padding: 24,
    borderRadius: 12,
    marginBottom: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  kpiLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 8,
  },
  kpiValue: {
    fontSize: 36,
    fontWeight: '800',
    color: '#fff',
  },
});
