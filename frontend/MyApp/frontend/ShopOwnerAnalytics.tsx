import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Dimensions, ScrollView, TouchableOpacity, View } from 'react-native';
import { BarChart, LineChart, PieChart } from 'react-native-chart-kit';
import { Text as GlobalText } from './components/GlobalComponents';
import { analyticsStyles } from '../css style/Analytics.styles';
import { analyticsApi } from './services/api';

const screenWidth = Dimensions.get('window').width;

interface Props {
  onBack?: () => void;
}

type ShopAnalyticsData = {
  total_revenue: number;
  daily_revenue: Record<string, number>;
  monthly_revenue: Record<string, number>;
  payment_mode: { cash: number; online: number };
  top_selling_items: { name: string; quantity: number; revenue: number }[];
  peak_hours: Record<string, number>;
  demand_prediction: { historic: number[]; predicted: number[]; labels: string[] };
};

const DEMO_DATA: ShopAnalyticsData = {
  total_revenue: 32450,
  daily_revenue: { Sun: 3200, Mon: 3800, Tue: 3500, Wed: 4200, Thu: 4600, Fri: 5300, Sat: 7850 },
  monthly_revenue: { Jan: 22000, Feb: 24000, Mar: 32450, Apr: 28000, May: 29000, Jun: 31000, Jul: 34000, Aug: 35000, Sep: 32000, Oct: 33000, Nov: 36000, Dec: 42000 },
  payment_mode: { cash: 19470, online: 12980 },
  top_selling_items: [
    { name: 'Vadapav', quantity: 180, revenue: 4500 },
    { name: 'Coffee', quantity: 220, revenue: 5500 },
    { name: 'Biryani', quantity: 95, revenue: 8550 },
    { name: 'Sandwich', quantity: 140, revenue: 7000 },
    { name: 'Samosa', quantity: 160, revenue: 4800 },
  ],
  peak_hours: { '06:00': 15, '07:00': 28, '08:00': 42, '11:00': 48, '12:00': 65, '13:00': 58, '14:00': 38, '15:00': 42, '16:00': 48, '17:00': 62, '18:00': 52, '19:00': 75, '20:00': 48, '21:00': 35 },
  demand_prediction: {
    historic: [45, 58, 68, 75, 82, 75, 78, 88, 82, 70],
    predicted: [52, 65, 75, 85, 92, 82, 88, 98, 92, 80],
    labels: ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7', 'Day 8', 'Day 9', 'Day 10'],
  },
};

const chartConfig = {
  backgroundColor: '#ffffff',
  backgroundGradientFrom: '#ffffff',
  backgroundGradientTo: '#ffffff',
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(244, 67, 54, ${opacity})`,
  labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
  style: { borderRadius: 16 },
  propsForLabels: { fontSize: 11 },
};

export default function ShopOwnerAnalytics({ onBack }: Props) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ShopAnalyticsData>(DEMO_DATA);

  useEffect(() => {
    const loadAnalytics = async () => {
      try {
        const response = await analyticsApi.getShopOwnerAnalytics();
        if (response.data) {
          setData({
            total_revenue: response.data.total_revenue || DEMO_DATA.total_revenue,
            daily_revenue: Object.keys(response.data.daily_revenue || {}).length ? response.data.daily_revenue : DEMO_DATA.daily_revenue,
            monthly_revenue: Object.keys(response.data.monthly_revenue || {}).length ? response.data.monthly_revenue : DEMO_DATA.monthly_revenue,
            payment_mode: response.data.payment_mode || DEMO_DATA.payment_mode,
            top_selling_items: response.data.top_selling_items?.length ? response.data.top_selling_items : DEMO_DATA.top_selling_items,
            peak_hours: Object.keys(response.data.peak_hours || {}).length ? response.data.peak_hours : DEMO_DATA.peak_hours,
            demand_prediction: response.data.demand_prediction || DEMO_DATA.demand_prediction,
          });
        }
      } catch (error) {
        console.error('Error loading shop analytics:', error);
      } finally {
        setLoading(false);
      }
    };

    loadAnalytics();
  }, []);

  if (loading) {
    return (
      <View style={[analyticsStyles.formContainer, { justifyContent: 'center', alignItems: 'center', flex: 1 }]}>
        <ActivityIndicator size="large" color="#FF5722" />
        <GlobalText style={{ marginTop: 16 }}>Loading analytics...</GlobalText>
      </View>
    );
  }

  return (
    <ScrollView
      style={analyticsStyles.formContainer}
      contentContainerStyle={{ paddingBottom: 180 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {onBack ? (
            <TouchableOpacity onPress={onBack} style={{ paddingRight: 12 }}>
              <GlobalText style={{ fontSize: 24 }}>{'<'}</GlobalText>
            </TouchableOpacity>
          ) : null}
          <GlobalText style={analyticsStyles.formTitle}>Shop Analytics</GlobalText>
        </View>
      </View>

      <View style={{ backgroundColor: '#FF5722', padding: 20, borderRadius: 12, marginBottom: 20, alignItems: 'center' }}>
        <GlobalText style={{ fontSize: 14, color: '#fff', marginBottom: 8 }}>Total Revenue</GlobalText>
        <GlobalText style={{ fontSize: 32, fontWeight: '800', color: '#fff' }}>
          Rs. {data.total_revenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
        </GlobalText>
      </View>

      <View style={analyticsStyles.analyticsSection}>
        <GlobalText style={analyticsStyles.sectionTitle}>Daily Revenue</GlobalText>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={analyticsStyles.chartContainer}>
            <BarChart
              data={{ labels: Object.keys(data.daily_revenue), datasets: [{ data: Object.values(data.daily_revenue) }] }}
              width={Math.max(screenWidth - 40, 420)}
              height={220}
              yAxisLabel=""
              yAxisSuffix=""
              chartConfig={chartConfig}
              verticalLabelRotation={0}
              showValuesOnTopOfBars
            />
          </View>
        </ScrollView>
      </View>

      <View style={analyticsStyles.analyticsSection}>
        <GlobalText style={analyticsStyles.sectionTitle}>Monthly Revenue Trend</GlobalText>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={analyticsStyles.chartContainer}>
            <LineChart
              data={{ labels: Object.keys(data.monthly_revenue), datasets: [{ data: Object.values(data.monthly_revenue) }] }}
              width={Math.max(screenWidth - 40, 600)}
              height={220}
              yAxisLabel=""
              yAxisSuffix=""
              chartConfig={chartConfig}
              bezier
            />
          </View>
        </ScrollView>
      </View>

      <View style={analyticsStyles.analyticsSection}>
        <GlobalText style={analyticsStyles.sectionTitle}>Payment Mode Distribution</GlobalText>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={analyticsStyles.chartContainer}>
            <PieChart
              data={[
                { name: 'Cash', population: Math.max(1, data.payment_mode.cash), color: '#4CAF50', legendFontColor: '#666', legendFontSize: 12 },
                { name: 'Online', population: Math.max(1, data.payment_mode.online), color: '#2196F3', legendFontColor: '#666', legendFontSize: 12 },
              ]}
              width={Math.max(screenWidth - 40, 400)}
              height={220}
              chartConfig={chartConfig}
              accessor="population"
              backgroundColor="transparent"
              paddingLeft="15"
            />
          </View>
        </ScrollView>
      </View>

      <View style={analyticsStyles.analyticsSection}>
        <GlobalText style={analyticsStyles.sectionTitle}>Top Selling Items</GlobalText>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={analyticsStyles.chartContainer}>
            <BarChart
              data={{
                labels: data.top_selling_items.map(item => item.name.slice(0, 8)),
                datasets: [{ data: data.top_selling_items.map(item => item.quantity) }],
              }}
              width={Math.max(screenWidth - 40, 420)}
              height={220}
              yAxisLabel=""
              yAxisSuffix=""
              chartConfig={{ ...chartConfig, color: (opacity = 1) => `rgba(33, 150, 243, ${opacity})` }}
              verticalLabelRotation={0}
              showValuesOnTopOfBars
            />
          </View>
        </ScrollView>
      </View>

      <View style={analyticsStyles.analyticsSection}>
        <GlobalText style={analyticsStyles.sectionTitle}>Peak Order Hours</GlobalText>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={analyticsStyles.chartContainer}>
            <LineChart
              data={{
                labels: Object.keys(data.peak_hours),
                datasets: [{ data: Object.values(data.peak_hours) }],
              }}
              width={Math.max(screenWidth - 40, 900)}
              height={220}
              yAxisLabel=""
              yAxisSuffix=""
              chartConfig={{ ...chartConfig, color: (opacity = 1) => `rgba(156, 39, 176, ${opacity})` }}
              bezier
            />
          </View>
        </ScrollView>
      </View>

      <View style={analyticsStyles.analyticsSection}>
        <GlobalText style={analyticsStyles.sectionTitle}>Demand Prediction</GlobalText>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={analyticsStyles.chartContainer}>
            <LineChart
              data={{
                labels: data.demand_prediction.labels,
                datasets: [
                  { data: data.demand_prediction.historic, color: (opacity = 1) => `rgba(255, 152, 0, ${opacity})` },
                  { data: data.demand_prediction.predicted, color: (opacity = 1) => `rgba(76, 175, 80, ${opacity})` },
                ],
                legend: ['Historic', 'Predicted'],
              }}
              width={Math.max(screenWidth - 40, 700)}
              height={240}
              yAxisLabel=""
              yAxisSuffix=""
              chartConfig={chartConfig}
              bezier
            />
          </View>
        </ScrollView>
      </View>
    </ScrollView>
  );
}
