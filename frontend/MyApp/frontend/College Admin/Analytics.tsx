import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Dimensions, ScrollView, View } from 'react-native';
import { BarChart, StackedBarChart } from 'react-native-chart-kit';
import { Text as GlobalText } from '../components/GlobalComponents';
import { analyticsStyles } from '../../css style/Analytics.styles';
import {
  analyticsApi,
  AnalyticsSummary,
  PaymentBreakdownResponse,
  RevenueSummaryResponse,
  ShopPerformanceEntry,
} from '../services/api';

const screenWidth = Dimensions.get('window').width;

interface Props {
  onBack?: () => void;
}

const DEMO_SUMMARY: AnalyticsSummary = {
  total_shops: 4,
  active_shops: 4,
  total_orders: 200,
  total_revenue: 44450.75,
};

const DEMO_SHOPS: ShopPerformanceEntry[] = [
  { shop_id: 1, shop_name: 'Cafeteria', total_orders: 62, total_revenue: 15430 },
  { shop_id: 2, shop_name: 'Coffee Shop', total_orders: 48, total_revenue: 9320 },
  { shop_id: 3, shop_name: 'Pizza Corner', total_orders: 55, total_revenue: 11850.75 },
  { shop_id: 4, shop_name: 'Cafe', total_orders: 35, total_revenue: 7850 },
];

const DEMO_PAYMENT: PaymentBreakdownResponse = {
  results: [
    { shop_id: 1, shop_name: 'Cafeteria', cash_amount: 8700, online_amount: 6730 },
    { shop_id: 2, shop_name: 'Coffee Shop', cash_amount: 5200, online_amount: 4120 },
    { shop_id: 3, shop_name: 'Pizza Corner', cash_amount: 6750, online_amount: 5100.75 },
    { shop_id: 4, shop_name: 'Cafe', cash_amount: 4400, online_amount: 3450 },
  ],
  chart_data: {
    labels: ['Cafeteria', 'Coffee Shop', 'Pizza Corner', 'Cafe'],
    legend: ['Cash', 'Online'],
    data: [
      [8700, 5200, 6750, 4400],
      [6730, 4120, 5100.75, 3450],
    ],
    barColors: ['#FF9800', '#2196F3'],
  },
};

const DEMO_REVENUE: RevenueSummaryResponse = {
  results: [
    { shop_id: 1, shop_name: 'Cafeteria', revenue: 15430 },
    { shop_id: 2, shop_name: 'Coffee Shop', revenue: 9320 },
    { shop_id: 3, shop_name: 'Pizza Corner', revenue: 11850.75 },
    { shop_id: 4, shop_name: 'Cafe', revenue: 7850 },
  ],
  chart_data: {
    labels: ['Cafeteria', 'Coffee Shop', 'Pizza Corner', 'Cafe'],
    datasets: [{ data: [15430, 9320, 11850.75, 7850] }],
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

export default function Analytics({ onBack }: Props) {
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<AnalyticsSummary>(DEMO_SUMMARY);
  const [shopPerformance, setShopPerformance] = useState<ShopPerformanceEntry[]>(DEMO_SHOPS);
  const [paymentBreakdown, setPaymentBreakdown] = useState<PaymentBreakdownResponse>(DEMO_PAYMENT);
  const [revenueSummary, setRevenueSummary] = useState<RevenueSummaryResponse>(DEMO_REVENUE);

  useEffect(() => {
    const loadAnalytics = async () => {
      try {
        const [shopPerfRes, paymentRes, revenueRes] = await Promise.all([
          analyticsApi.getShopPerformance(),
          analyticsApi.getPaymentBreakdown(),
          analyticsApi.getRevenueSummary(),
        ]);

        if (shopPerfRes.data?.results?.length) {
          setShopPerformance(shopPerfRes.data.results);
          if (shopPerfRes.data.summary) {
            setSummary(shopPerfRes.data.summary);
          }
        }

        if (paymentRes.data?.results?.length) {
          setPaymentBreakdown(paymentRes.data);
        }

        if (revenueRes.data?.results?.length) {
          setRevenueSummary(revenueRes.data);
        }
      } catch (error) {
        console.error('Error loading admin analytics:', error);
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
      <GlobalText style={analyticsStyles.formTitle}>Analytics for College Admin</GlobalText>

      <View style={analyticsStyles.overviewGrid}>
        <View style={[analyticsStyles.overviewCard, { backgroundColor: '#4CAF50' }]}> 
          <GlobalText style={analyticsStyles.overviewNumber}>{summary.total_shops}</GlobalText>
          <GlobalText style={analyticsStyles.overviewLabel}>Total Shops</GlobalText>
          <GlobalText style={analyticsStyles.overviewSubtext}>{summary.active_shops} active</GlobalText>
        </View>
        <View style={[analyticsStyles.overviewCard, { backgroundColor: '#2196F3' }]}> 
          <GlobalText style={analyticsStyles.overviewNumber}>{summary.total_orders}</GlobalText>
          <GlobalText style={analyticsStyles.overviewLabel}>Total Orders</GlobalText>
          <GlobalText style={analyticsStyles.overviewSubtext}>Successful orders</GlobalText>
        </View>
        <View style={[analyticsStyles.overviewCard, { backgroundColor: '#FF9800' }]}> 
          <GlobalText style={analyticsStyles.overviewNumber}>Rs. {summary.total_revenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</GlobalText>
          <GlobalText style={analyticsStyles.overviewLabel}>Total Revenue</GlobalText>
          <GlobalText style={analyticsStyles.overviewSubtext}>Across all shops</GlobalText>
        </View>
      </View>

      <View style={analyticsStyles.analyticsSection}>
        <GlobalText style={analyticsStyles.sectionTitle}>Shop Performance</GlobalText>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={analyticsStyles.chartContainer}>
            <BarChart
              data={{
                labels: shopPerformance.map(shop => shop.shop_name),
                datasets: [{ data: shopPerformance.map(shop => shop.total_orders) }],
              }}
              width={Math.max(screenWidth - 40, 650)}
              height={280}
              fromZero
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
        <GlobalText style={analyticsStyles.sectionTitle}>Revenue Summary</GlobalText>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={analyticsStyles.chartContainer}>
            <BarChart
              data={{
                labels: revenueSummary.results.map(shop => shop.shop_name),
                datasets: [{ data: revenueSummary.results.map(shop => shop.revenue / 1000) }],
              }}
              width={Math.max(screenWidth - 40, 650)}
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

      <View style={analyticsStyles.analyticsSection}>
        <GlobalText style={analyticsStyles.sectionTitle}>Payment Breakdown</GlobalText>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={analyticsStyles.chartContainer}>
            <StackedBarChart
              data={{
                labels: paymentBreakdown.chart_data.labels,
                legend: paymentBreakdown.chart_data.legend,
                data: paymentBreakdown.results.map(entry => [entry.cash_amount, entry.online_amount]),
                barColors: paymentBreakdown.chart_data.barColors,
              }}
              width={Math.max(screenWidth - 40, 700)}
              height={280}
              chartConfig={chartConfig}
              hideLegend={false}
            />
          </View>
        </ScrollView>
      </View>
    </ScrollView>
  );
}
