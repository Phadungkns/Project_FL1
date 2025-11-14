import React from 'react';
import { View, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BarChart, LineChart } from 'react-native-gifted-charts';

export default function CategoryWasteBar({
  data = [],        // [{label, count, value, pct}]
  metric = 'count', // 'count' | 'value'
  onMetricChange,
  showPareto = true
}) {
  const bars = data.map(d => ({ label: d.label, value: metric === 'count' ? d.count : d.value }));

  let line = [];
  if (showPareto && data.length) {
    const total = data.reduce((s, d) => s + (metric === 'count' ? d.count : d.value), 0) || 1;
    let acc = 0;
    line = data.map(d => {
      acc += (metric === 'count' ? d.count : d.value);
      return { value: +(acc * 100 / total).toFixed(1) };
    });
  }

  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden' }}>
      <LinearGradient colors={['#F1EEFF', '#FFFFFF']} start={{ x:0,y:0 }} end={{ x:1,y:0 }} style={{ padding: 12 }}>
        <Text style={{ fontWeight: '800', fontSize: 16, color: '#222' }}>
          หมวดหมู่ที่ทิ้งมากที่สุด ({metric === 'count' ? 'จำนวนล็อต' : 'มูลค่า (บาท)'})
        </Text>
      </LinearGradient>

      <View style={{ padding: 12 }}>
        <Text
          onPress={() => onMetricChange?.(metric === 'count' ? 'value' : 'count')}
          style={{ alignSelf: 'flex-end', color: '#2563EB', fontWeight: '700', marginBottom: 6 }}
        >
          เปลี่ยนเป็น: {metric === 'count' ? 'มูลค่า' : 'จำนวน'}
        </Text>

        <BarChart
          data={bars}
          barWidth={20}
          spacing={18}
          xAxisThickness={0.6}
          yAxisThickness={0.6}
          noOfSections={4}
          yAxisTextStyle={{ fontSize: 10 }}
          isAnimated
          horizontal
          showValuesAsDataLabels
        />

        {showPareto && line.length ? (
          <View style={{ marginTop: 10 }}>
            <Text style={{ color: '#6B7280', marginBottom: 4 }}>เส้นสะสม (Pareto %)</Text>
            <LineChart data={line} thickness={2} hideRules hideDataPoints isAnimated />
          </View>
        ) : null}
      </View>
    </View>
  );
}
