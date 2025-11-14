// components/AddItemButton.js
import React from 'react';
import { View } from 'react-native';
import { FAB } from 'react-native-paper';
import { dashboard_style } from '../style/dashboardst';

export default function AddItemIcon({ onPress }) {
  return (
    <View>
      <FAB
        style={dashboard_style.fab}
        icon="plus"
        onPress={onPress}
        color="white"
      />
    </View>
  );
}
