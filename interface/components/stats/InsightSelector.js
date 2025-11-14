import React, { useState } from 'react';
import { Pressable, View, Text } from 'react-native';
import { Menu } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export const INSIGHTS = [
  { value: 'overview',      label: 'ภาพรวม (สถิติปัจจุบัน)', icon: 'gauge' },
  { value: 'waste-kpi',     label: 'จำนวนล็อตที่ทิ้ง (KPI)',  icon: 'delete-outline' },
  { value: 'by-category',   label: 'หมวดหมู่ที่ทิ้งมากที่สุด', icon: 'shape-outline' },
  { value: 'outcome-share', label: 'บริโภคหมด vs หมดอายุก่อน', icon: 'chart-arc' },
  { value: 'lost-value',    label: 'มูลค่าที่ทิ้งรวม',          icon: 'cash-multiple' },
];

export default function InsightSelector({ value, onChange, label="เลือกอินไซต์" }) {
  const [open, setOpen] = useState(false);
  const current = INSIGHTS.find(i => i.value === value) || INSIGHTS[0];

  return (
    <View style={{ alignSelf: 'flex-start' }}>
      <Menu
        visible={open}
        onDismiss={() => setOpen(false)}
        anchor={
          <Pressable
            onPress={() => setOpen(true)}
            style={{
              flexDirection:'row', alignItems:'center', gap:8,
              backgroundColor:'#F3F4F6', paddingHorizontal:14, paddingVertical:10, borderRadius:999
            }}>
            <MaterialCommunityIcons name={current.icon} size={18} color="#222" />
            <Text style={{ fontWeight:'700' }}>{current.label}</Text>
            <MaterialCommunityIcons name="chevron-down" size={18} color="#666" />
          </Pressable>
        }
      >
        {INSIGHTS.map(it => (
          <Menu.Item
            key={it.value}
            leadingIcon={it.icon}
            title={it.label}
            onPress={() => { onChange(it.value); setOpen(false); }}
          />
        ))}
      </Menu>
    </View>
  );
}
