import React from 'react';
import { Pressable, View, Image } from 'react-native';
import { Text } from 'react-native-paper';

export default function RecipeCard({ item, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        width: '48%',
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 10,
        marginBottom: 12,
        elevation: 2,
      }}
    >
      <Image
        source={{ uri: item.image }}
        style={{ width: '100%', height: 120, borderRadius: 12, marginBottom: 8 }}
        resizeMode="cover"
      />
      <Text variant="titleSmall" style={{ fontWeight: '700' }} numberOfLines={2}>
        {item.title}
      </Text>
      {!!item.readyInMinutes && (
        <Text style={{ color: '#666', marginTop: 4 }}>~ {item.readyInMinutes} นาที</Text>
      )}
    </Pressable>
  );
}
