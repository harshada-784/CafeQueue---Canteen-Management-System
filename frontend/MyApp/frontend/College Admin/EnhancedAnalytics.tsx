import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Dimensions, ScrollView, View } from 'react-native';
import { BarChart, StackedBarChart } from 'react-native-chart-kit';
import { Text as GlobalText } from '../components/GlobalComponents';
import { analyticsStyles } from '../../css style/Analytics.styles';
import { analyticsApi } from '../services/api';

const screenWidth = Dimensions.get('window').width;

interface Props {
  onBack?: () => void;
}

const DEMO_DATA = {
  performance: [
    { shop_name: 'Cafeteria', orders: 62, revenue: 15430 },
    { shop_name: 'Coffee Shop', orders: 48, revenue: 9320 },
    { shop_name: 'Pizza Corner', orders: 55, revenue: 11850.75 },
    { shop_name: 'Cafe', orders: 35, revenue: 7850 },
  ],
  revenue_summary: {
    total_revenue: 44450.75,
    total_orders: 200,
    avg_order_value: 222.25,
    total_shops: 4,
  },
};

const chartConfig = {
  backgroundColor: '#ffffff',
  backgroundGradientFrom: '#ffffff',
  backgroundGradientTo: '#ffffff',
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
  labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
  style: { borderRadius: 16 },
  propsForLabels: { fontSize: 12 },
  barPercentage: 0.95,
  categoryPercentage: 1.0,
};

export default function EnhancedAnalytics({ onBack }: Props) {
  const [loading, setLoading] = useState(true);
  const [performance, setPerformance] = useState(DEMO_DATA.performance);
  const [revenueSummary, setRevenueSummary] = useState(DEMO_DATA.revenue_summary);

  useEffect(() => {
    const loadAnalytics = async () => {
      try {
        const response = await analyticsApi.getEnhancedCollegeAnalytics();
        if (response.data?.performance?.length) {
          setPerformance(response.data.performance);
          if (response.data.revenue_summary) {
            setRevenueSummary(response.data.revenue_summary);
          }
        }
      } catch (error) {
        console.error('Error loading enhanced analytics:', error);
      } finally {
        setLoading(false);
      }
    };

    loadAnalytics();
  }, []);

  if (loading) {
    return (
      <View style={[analyticsStyles.formContainer, { justifyContent: 'center', alignItems: 'center', flex: 1 }]}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <GlobalText style={{ marginTop: 16 }}>Loading analytics...</GlobalText>
      </View>
    );
  }

  return (
    <ScrollView style={[analyticsStyles.formContainer, { paddingTop: 20 }]}>
      <GlobalText style={analyticsStyles.formTitle}>College Analytics</GlobalText>

      <View style={analyticsStyles.overviewGrid}>
        <View style={[analyticsStyles.overviewCard, { backgroundColor: '#4CAF50' }]}>
          <GlobalText style={analyticsStyles.overviewNumber}>Rs. {(revenueSummary.total_revenue / 1000).toFixed(0)}K</GlobalText>
          <GlobalText style={analyticsStyles.overviewLabel}>Total Revenue</GlobalText>
        </View>
        <View style={[analyticsStyles.overviewCard, { backgroundColor: '#2196F3' }]}>
          <GlobalText style={analyticsStyles.overviewNumber}>{revenueSummary.total_orders}</GlobalText>
          <GlobalText style={analyticsStyles.overviewLabel}>Total Orders</GlobalText>
        </View>
        <View style={[analyticsStyles.overviewCard, { backgroundColor: '#FF9800' }]}>
          <GlobalText style={analyticsStyles.overviewNumber}>{revenueSummary.total_shops}</GlobalText>
          <GlobalText style={analyticsStyles.overviewLabel}>Total Shops</GlobalText>
        </View>
      </View>

      <View style={analyticsStyles.analyticsSection}>
        <GlobalText style={analyticsStyles.sectionTitle}>Shop Performance Comparison</GlobalText>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={analyticsStyles.chartContainer}>
            <StackedBarChart
              data={{
                labels: performance.map(entry => entry.shop_name),
                legend: ['Orders', 'Revenue (x100 Rs.)'],
                data: performance.map(entry => [entry.orders, Math.round(entry.revenue / 100)]),
                barColors: ['#2196F3', '#4CAF50'],
              }}
              width={Math.max(screenWidth - 40, 600)}
              height={280}
              fromZero
              chartConfig={chartConfig}
              hideLegend={false}
            />
          </View>
        </ScrollView>
      </View>

      <View style={analyticsStyles.analyticsSection}>
        <GlobalText style={analyticsStyles.sectionTitle}>Aggregated Revenue by Shop</GlobalText>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={analyticsStyles.chartContainer}>
            <BarChart
              data={{
                labels: performance.map(entry => entry.shop_name),
                datasets: [{ data: performance.map(entry => entry.revenue / 1000) }],
              }}
              width={Math.max(screenWidth - 40, 600)}
              height={280}
              fromZero
              yAxisLabel="Rs."
              yAxisSuffix="K"
              chartConfig={{ ...chartConfig, color: (opacity = 1) => `rgba(244, 67, 54, ${opacity})` }}
              verticalLabelRotation={0}
              showValuesOnTopOfBars
            />
          </View>
        </ScrollView>
      </View>
    </ScrollView>
  );
}
