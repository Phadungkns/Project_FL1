//components/AddItemModel.js
import React, { useState, useEffect } from 'react';
import { Modal, View, TextInput, Text, TouchableOpacity, Platform } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { addList_Style } from '../style/addlist_modal';
import { Alert } from 'react-native';

export default function AddItemModal({ visible, onConfirm, onCancel, initialData, units = [] }) {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState('');

  // ดึงจาก database
  //const units = ['No unit', 'Kg', 'g', 'ml', 'box', 'bottle', 'which', 'L', 'gal', 'bag'];
  // units: [{ id: 'kg', name: 'Kg' }, ...] มาจาก props

  useEffect(() => {
    if (visible && initialData) {
      setName(initialData.item_name || '');
      setQuantity(initialData.item_quantity || 1);
      // ใช้ unit_id ที่ normalize แล้ว หรือ fallback เป็นตัวแรกของ units
      setUnit(initialData.unit_id || initialData.unit_ref?.unit_id || units[0]?.id || '');
    } else if (visible) {
      setName('');
      setQuantity(1);
      setUnit(units[0]?.id || '');
    }
  }, [visible, initialData, units]); // สำคัญ: ให้รันใหม่เมื่อ units เพิ่งโหลดเสร็จ


  const increaseQty = () => setQuantity(prev => prev + 1);
  const decreaseQty = () => setQuantity(prev => (prev > 1 ? prev - 1 : 1));

  const handleConfirm = () => {
    if (!name || quantity <= 0) {
      Alert.alert(
        'แจ้งเตือน',
        'กรุณากรอกชื่อและจำนวนให้ถูกต้อง',
        [{ text: 'ตกลง' }],
        { cancelable: true }
      );
      return; // ต้อง return เพื่อไม่ให้ทำงานต่อ
    }
    onConfirm({ name, quantity, unit });
    setName('');
    setQuantity(1);
    setUnit('No unit');
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={addList_Style.modalBackground}>
        <View style={addList_Style.modalContainer}>
          <Text style={addList_Style.title}>Add Item</Text>

          <Text style={addList_Style.label}>Name</Text>
          <TextInput
            style={addList_Style.input}
            placeholder="ชื่อสินค้า"
            value={name}
            onChangeText={setName}
          />

          <Text style={addList_Style.label}>Quantity</Text>
          <View style={addList_Style.qtyContainer}>
            <TouchableOpacity onPress={decreaseQty} style={addList_Style.qtyButton}>
              <Text style={addList_Style.qtyButtonText}>-</Text>
            </TouchableOpacity>

            <Text style={addList_Style.qtyText}>{quantity}</Text>

            <TouchableOpacity onPress={increaseQty} style={addList_Style.qtyButton}>
              <Text style={addList_Style.qtyButtonText}>+</Text>
            </TouchableOpacity>
          </View>

          <Text style={addList_Style.label}>Unit</Text>
          <View style={addList_Style.pickerContainer}>
            <Picker
              selectedValue={unit}
              onValueChange={(itemValue) => setUnit(itemValue)}
              style={{
                flex: 1,            //ให้ขยายเต็ม container
                color: '#000',
              }}
              dropdownIconColor="#000"
            >
              {units.map((u) => (
                <Picker.Item key={u.id} label={u.name} value={u.id} />
              ))}
            </Picker>
          </View>

          <View style={addList_Style.buttonRow}>
            <TouchableOpacity onPress={onCancel} style={addList_Style.cancelButton}>
              <Text style={addList_Style.buttonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleConfirm} style={addList_Style.confirmButton}>
              <Text style={addList_Style.buttonText}>Confirm</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
