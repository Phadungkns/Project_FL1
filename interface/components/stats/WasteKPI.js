import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LineChart } from 'react-native-gifted-charts';

export default function WasteKPI({
  kpi = { count: 0, pctOfFinished: 0, diffPrev: 0 },
  spark = [],
  onOpenTopList
}) {
  const arrow = kpi.diffPrev > 0 ? 'arrow-up' : (kpi.diffPrev < 0 ? 'arrow-down' : 'arrow-right');
  const arrowColor = kpi.diffPrev > 0 ? '#E11D48' : (kpi.diffPrev < 0 ? '#10B981' : '#6B7280');

  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden' }}>
      <LinearGradient colors={['#EAF4FF', '#FFFFFF']} start={{ x:0,y:0 }} end={{ x:1,y:0 }} style={{ padding: 12 }}>
        <Text style={{ fontWeight: '800', fontSize: 16, color: '#222' }}>จำนวนล็อตที่ทิ้ง</Text>
      </LinearGradient>

      <View style={{ padding: 14, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={{ fontSize: 36, fontWeight: '900' }}>{kpi.count}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <MaterialCommunityIcons name={arrow} size={18} color={arrowColor} />
            <Text style={{ color: arrowColor, fontWeight: '700' }}>
              {kpi.diffPrev > 0 ? '+' : ''}{kpi.diffPrev} เทียบช่วงก่อน
            </Text>
          </View>
        </View>

        <Text style={{ color: '#6B7280' }}>
          คิดเป็น {Number(kpi.pctOfFinished || 0).toFixed(1)}% ของล็อตที่ปิดจบในช่วงเดียวกัน
        </Text>

        <View style={{ paddingVertical: 6 }}>
          <LineChart
            data={spark}
            thickness={2}
            hideRules
            hideYAxisText
            hideDataPoints
            initialSpacing={0}
            spacing={18}
            xAxisLabelTexts={[]}
            yAxisLabelTexts={[]}
            isAnimated
            areaChart
          />
        </View>

        <Pressable
          onPress={onOpenTopList}
          style={{ alignSelf: 'flex-start', flexDirection:'row', alignItems:'center', gap:6, paddingVertical:6 }}>
          <MaterialCommunityIcons name="format-list-bulleted" size={18} color="#2563EB" />
          <Text style={{ color:'#2563EB', fontWeight:'800' }}>ดู Top 10 ที่ทิ้งบ่อย</Text>
        </Pressable>
      </View>
    </View>
  );
}
