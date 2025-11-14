import React from 'react';
import { View, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LineChart } from 'react-native-gifted-charts';

export default function LostValue({
  kpi = { total: 0, diffPrev: 0 },
  daily = [], // [{value, label?}]
  top5 = []  // [{name, value_lost}]
}) {
  const arrow = kpi.diffPrev > 0 ? '↑' : (kpi.diffPrev < 0 ? '↓' : '→');
  const arrowColor = kpi.diffPrev > 0 ? '#E11D48' : (kpi.diffPrev < 0 ? '#10B981' : '#6B7280');

  return (
    <View style={{ backgroundColor:'#fff', borderRadius:16, overflow:'hidden' }}>
      <LinearGradient colors={['#FFF5F0','#FFFFFF']} start={{ x:0,y:0 }} end={{ x:1,y:0 }} style={{ padding:12 }}>
        <Text style={{ fontWeight:'800', fontSize:16, color:'#222' }}>มูลค่าที่ทิ้งรวม</Text>
      </LinearGradient>

      <View style={{ padding:14, gap:10 }}>
        <View style={{ flexDirection:'row', alignItems:'baseline', gap:10 }}>
          <Text style={{ fontSize:32, fontWeight:'900' }}>{Math.round(kpi.total)} บาท</Text>
          <Text style={{ color:arrowColor, fontWeight:'700' }}>
            {arrow} {kpi.diffPrev > 0 ? '+' : ''}{Math.round(kpi.diffPrev)} เทียบช่วงก่อน
          </Text>
        </View>

        <LineChart
          data={daily}
          thickness={2}
          hideRules
          hideDataPoints
          isAnimated
          areaChart
          initialSpacing={0}
          spacing={22}
        />

        <View style={{ marginTop: 8 }}>
          <Text style={{ fontWeight:'800', marginBottom:6 }}>Top 5 มูลค่าสูง</Text>
          {top5.length ? top5.map((r,i) => (
            <View key={i} style={{ flexDirection:'row', gap:8, paddingVertical:6, borderBottomWidth:0.5, borderColor:'#EEE' }}>
              <Text style={{ width:20, color:'#6B7280' }}>{i+1}.</Text>
              <Text style={{ flex:1 }}>{r.name}</Text>
              <Text style={{ width:70, textAlign:'right' }}>{Math.round(r.value_lost)}</Text>
            </View>
          )) : <Text style={{ color:'#6B7280' }}>ยังไม่มีข้อมูล</Text>}
        </View>
      </View>
    </View>
  );
}
