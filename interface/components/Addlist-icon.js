import React from 'react';
import { View } from 'react-native-web';
import { FAB } from 'react-native-paper';
import { dashboard_style } from '../style/dashboardst';



export default function Addlisticon() {
  return (
    <View>
        {/* Floating Action Button */}
            <FAB
                style={dashboard_style.fab}
                icon="plus"
                onPress={() => console.log('Add item')}
                color="white"
            />
    </View>
    
  );
}