// FloatingAddButton.js
import React from 'react';
import { FAB } from 'react-native-paper';
import { addButton } from '../style/FloatingAddButton';

export default function FloatingAddButton({ onPress, icon = "plus", style, color = "white" }) {
    return (
        <FAB
            style={addButton.fab}
            icon="plus"
            onPress={onPress}
            color={color}
        />
    );
}