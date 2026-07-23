import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Dimensions, ScrollView, TouchableOpacity, View } from 'react-native';
import { BarChart, LineChart, PieChart } from 'react-native-chart-kit';
import { Text as GlobalText } from '../components/GlobalComponents';
import { analyticsStyles } from '../../css style/Analytics.styles';
import { customerAnalyticsStyles } from '../../css style/CustomerAnalytics.styles';
import { analyticsApi } from '../services/api';

const screenWidth = Dimensions.get('window').width;

interface Props {
  onBack?: () => void;
}

type CustomerAnalyticsData = {
  total_spent_this_month: number;
  most_ordered_items: { name: string; count: number }[];
  favorite_shops: { shop: string; orders: number }[];
  order_frequency: { week: string; orders: number }[];
};

const DEMO_DATA: CustomerAnalyticsData = {
  total_spent_this_month: 4250.75,
  most_ordered_items: [
    { name: 'Biryani', count: 12 },
    { name: 'Samosa', count: 10 },
    { name: 'Coffee', count: 15 },
    { name: 'Pizza', count: 8 },
  ],
  favorite_shops: [
    { shop: 'Cafeteria', orders: 22 },
    { shop: 'Coffee Shop', orders: 15 },
    { shop: 'Food Court', orders: 12 },
    { shop: 'Pizza Corner', orders: 8 },
  ],
  order_frequency: [
    { week: 'Week 1', orders: 8 },
    { week: 'Week 2', orders: 12 },
    { week: 'Week 3', orders: 9 },
    { week: 'Week 4', orders: 10 },
  ],
};

const chartConfig = {
  backgroundColor: '#ffffff',
  backgroundGradientFrom: '#ffffff',
  backgroundGradientTo: '#ffffff',
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(33, 150, 243, ${opacity})`,
  labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
  style: { borderRadius: 16 },
  propsForLabels: { fontSize: 12 },
  barPercentage: 0.95,
  categoryPercentage: 1.0,
};

const sanitizeNumber = (value: unknown): number => {
  const parsed = Number(value);
  if (Number.isNaN(parsed) || !Number.isFinite(parsed) || parsed < 0) {
    return 0;
  }
  return parsed;
};

export default function CustomerAnalytics({ onBack }: Props) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<CustomerAnalyticsData>(DEMO_DATA);

  useEffect(() => {
    const loadAnalytics = async () => {
      try {
        const response = await analyticsApi.getCustomerAnalytics();
        if (response.data) {
          setData({
            total_spent_this_month: sanitizeNumber(response.data.total_spent_this_month),
            most_ordered_items: response.data.most_ordered_items?.length ? response.data.most_ordered_items : DEMO_DATA.most_ordered_items,
            favorite_shops: response.data.favorite_shops?.length ? response.data.favorite_shops : DEMO_DATA.favorite_shops,
            order_frequency: response.data.order_frequency?.length ? response.data.order_frequency : DEMO_DATA.order_frequency,
          });
        }
      } catch (error) {
        console.error('Error loading customer analytics:', error);
      } finally {
        setLoading(false);
      }
    };

    loadAnalytics();
  }, []);

  if (loading) {
    return (
      <View style={[analyticsStyles.formContainer, { justifyContent: 'center', alignItems: 'center', flex: 1 }]}>
        <ActivityIndicator size="large" color="#2196F3" />
        <GlobalText style={{ marginTop: 16 }}>Loading analytics...</GlobalText>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#f5f5f5' }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 20,
          paddingVertical: 16,
          paddingTop: 28,
          backgroundColor: '#2196F3',
          zIndex: 10,
          elevation: 4,
        }}
      >
        <TouchableOpacity
          onPress={() => onBack?.()}
          style={{
            paddingRight: 12,
            paddingVertical: 10,
            paddingLeft: 4,
            marginRight: 6,
          }}
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
          activeOpacity={0.7}
        >
          <GlobalText style={{ fontSize: 24, color: '#fff' }}>{'<'}</GlobalText>
        </TouchableOpacity>
        <GlobalText style={{ fontSize: 20, fontWeight: '800', color: '#fff', flex: 1 }}>My Analytics</GlobalText>
      </View>

      <ScrollView style={[analyticsStyles.formContainer, { backgroundColor: '#f5f5f5' }]}>
        <GlobalText style={[analyticsStyles.formTitle, { marginBottom: 24 }]}>Your Purchase Analytics</GlobalText>

        <View style={customerAnalyticsStyles.kpiCard}>
          <GlobalText style={customerAnalyticsStyles.kpiLabel}>Total Spent This Month</GlobalText>
          <GlobalText style={customerAnalyticsStyles.kpiValue}>
            Rs. {sanitizeNumber(data.total_spent_this_month).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </GlobalText>
        </View>

        <View style={analyticsStyles.analyticsSection}>
          <GlobalText style={analyticsStyles.sectionTitle}>Most Ordered Items</GlobalText>
          <ScrollView horizontal showsHorizontalScrollIndicator>
            <View style={analyticsStyles.chartContainer}>
              <BarChart
                data={{
                  labels: data.most_ordered_items.map(item => item.name),
                  datasets: [{ data: data.most_ordered_items.map(item => Math.max(1, sanitizeNumber(item.count))) }],
                }}
                width={Math.max(screenWidth - 40, 550)}
                height={260}
                yAxisLabel=""
                yAxisSuffix=""
                chartConfig={{ ...chartConfig, color: (opacity = 1) => `rgba(76, 175, 80, ${opacity})` }}
                verticalLabelRotation={0}
                showValuesOnTopOfBars
              />
            </View>
          </ScrollView>
        </View>

        <View style={analyticsStyles.analyticsSection}>
          <GlobalText style={analyticsStyles.sectionTitle}>Favorite Shops</GlobalText>
          <ScrollView horizontal showsHorizontalScrollIndicator>
            <View style={analyticsStyles.chartContainer}>
              <PieChart
                data={data.favorite_shops.map((shop, index) => ({
                  name: shop.shop,
                  population: Math.max(1, sanitizeNumber(shop.orders)),
                  color: ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8'][index % 5],
                  legendFontColor: '#666',
                  legendFontSize: 12,
                }))}
                width={Math.max(screenWidth - 40, 500)}
                height={260}
                chartConfig={chartConfig}
                accessor="population"
                backgroundColor="transparent"
                paddingLeft="15"
              />
            </View>
          </ScrollView>
        </View>

        <View style={analyticsStyles.analyticsSection}>
          <GlobalText style={analyticsStyles.sectionTitle}>Order Frequency</GlobalText>
          <ScrollView horizontal showsHorizontalScrollIndicator>
            <View style={analyticsStyles.chartContainer}>
              <LineChart
                data={{
                  labels: data.order_frequency.map(entry => entry.week),
                  datasets: [{ data: data.order_frequency.map(entry => Math.max(1, sanitizeNumber(entry.orders))) }],
                }}
                width={Math.max(screenWidth - 40, 500)}
                height={260}
                yAxisLabel=""
                yAxisSuffix=""
                chartConfig={{ ...chartConfig, color: (opacity = 1) => `rgba(255, 152, 0, ${opacity})` }}
                bezier
              />
            </View>
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  );
}
