import React, { useState } from 'react';
import { View, ScrollView } from 'react-native';
import { TextInput, Chip, IconButton } from 'react-native-paper';

export default function IngredientInput({ value, onChange, onSearch }) {
  const [text, setText] = useState('');

  const addChip = () => {
    const t = text.trim();
    if (!t) return;
    const tokens = Array.from(new Set([...value, t]));
    onChange(tokens);
    setText('');
  };

  const removeChip = (name) => {
    onChange(value.filter(v => v !== name));
  };

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <TextInput
          mode="outlined"
          placeholder="เช่น ไก่, คะน้า, เส้นหมี่"
          style={{ flex: 1, backgroundColor: 'white' }}
          value={text}
          onChangeText={setText}
          onSubmitEditing={addChip}
          left={<TextInput.Icon icon="food-variant" />}
          right={<TextInput.Icon icon="plus" onPress={addChip} forceTextInputFocus={false} />}
        />
        <IconButton icon="magnify" onPress={() => onSearch()} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {value.map(v => (
            <Chip key={v} onClose={() => removeChip(v)} icon="leaf">
              {v}
            </Chip>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
