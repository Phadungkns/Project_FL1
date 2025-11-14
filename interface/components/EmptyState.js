import React from 'react';
import { View } from 'react-native';
import { Text } from 'react-native-paper';

export default function EmptyState({ text = 'ไม่พบรายการ' }) {
  return (
    <View style={{ padding: 24, alignItems: 'center' }}>
      <Text style={{ color: '#aaa' }}>{text}</Text>
    </View>
  );
}
