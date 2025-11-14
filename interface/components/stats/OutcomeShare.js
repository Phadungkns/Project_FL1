import React from 'react';
import { View, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BarChart } from 'react-native-gifted-charts';

export default function OutcomeShare({
  share = { finished: { count: 0 }, expired_unfinished: { count: 0, value_lost: 0 } },
  timeline = [], // [{label, finishedPct, expiredPct}]
  mode = 'week',
  onModeChange
}) {
  const total = (share.finished.count || 0) + (share.expired_unfinished.count || 0);
  const expiredPct = total ? (share.expired_unfinished.count * 100 / total) : 0;
  const finishedPct = 100 - expiredPct;

  const single = [{ value: finishedPct }, { value: expiredPct }];
  const timelineBars = timeline.map(t => ({
    stacks: [{ value: t.finishedPct }, { value: t.expiredPct }],
    label: t.label,
  }));

  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden' }}>
      <LinearGradient colors={['#E7FFF9', '#FFFFFF']} start={{ x:0,y:0 }} end={{ x:1,y:0 }} style={{ padding: 12 }}>
        <Text style={{ fontWeight: '800', fontSize: 16, color: '#222' }}>
          บริโภคหมด vs หมดอายุก่อน ({mode === 'week' ? 'รายสัปดาห์' : 'รายเดือน'})
        </Text>
      </LinearGradient>

      <View style={{ padding: 12, gap: 12 }}>
        <Text
          onPress={() => onModeChange?.(mode === 'week' ? 'month' : 'week')}
          style={{ alignSelf: 'flex-end', color: '#2563EB', fontWeight: '700' }}
        >
          เปลี่ยนเป็น {mode === 'week' ? 'รายเดือน' : 'รายสัปดาห์'}
        </Text>

        <BarChart
          stackData={[{ stacks: single }]}
          width={260}
          height={26}
          showYAxisIndices={false}
          yAxisThickness={0}
          xAxisThickness={0}
          isAnimated
        />
        <Text style={{ color:'#6B7280' }}>
          รวม {total} ล็อต | หมดอายุก่อน {share.expired_unfinished.count} ล็อต
          (เสียมูลค่า {Math.round(share.expired_unfinished.value_lost || 0)} บาท)
        </Text>

        {timelineBars.length ? (
          <View style={{ marginTop: 6 }}>
            <BarChart
              stackData={timelineBars}
              noOfSections={4}
              yAxisTextStyle={{ fontSize: 10 }}
              isAnimated
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}
