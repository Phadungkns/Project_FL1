// components/AddListModal.js
import React, { useState, useEffect } from 'react';
import { Modal, View, Text, TextInput, TouchableOpacity, Platform, ScrollView } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { addList_Style } from '../style/addlist_modal';

const toThai = (d) => {
  const dd = String(d.getDate()).padStart(2,'0');
  const mm = String(d.getMonth()+1).padStart(2,'0');
  const yyyy = d.getFullYear() + 543;
  return `${dd}/${mm}/${yyyy}`;
};
const getTodayThai = () => toThai(new Date());

export default function AddListModal({
  visible,
  onClose,
  onConfirm,
  mode = 'create',            // 'create' | 'edit' | 'clone'
  initialData = null,         // { list_name, created_on | createdAt }
  prefillItems = []           // [{ item_name, item_quantity, unit_id, ... }]
}) {
  const [name, setName] = useState('');
  const [date, setDate] = useState(getTodayThai());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [focusedField, setFocusedField] = useState(null);

  useEffect(() => {
    if (!visible) return;

    if ((mode === 'edit' || mode === 'clone') && initialData) {
      setName(initialData.list_name || '');
      const base = initialData.created_on
        ? new Date(initialData.created_on)
        : (initialData.createdAt ? new Date(initialData.createdAt) : new Date());
      setSelectedDate(base);
      setDate(toThai(base));
    } else {
      setName('');
      const today = new Date();
      setSelectedDate(today);
      setDate(toThai(today));
    }
  }, [visible, mode, initialData]);

  const handleDateChange = (event, selected) => {
    const currentDate = selected || selectedDate;
    setShowDatePicker(Platform.OS === 'ios');
    setSelectedDate(currentDate);
    setDate(toThai(currentDate));
    setFocusedField(null);
  };

  const handleConfirm = () => {
    if (!name || !date) {
      alert('กรุณากรอกชื่อรายการและวันที่');
      return;
    }
    onConfirm({ name, date });
    if (mode === 'create') {
      setName('');
      setDate('');
    }
    onClose();
  };

  const titleMap = { create: 'New List', edit: 'Edit List', clone: 'New List from Items' };
  const confirmMap = { create: 'confirm', edit: 'save', clone: 'create' };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={addList_Style.modalBackground}>
        <View style={[addList_Style.modalContainer, { maxHeight: '78%' }]}>
          <Text style={addList_Style.title}>{titleMap[mode]}</Text>

          <Text style={addList_Style.label}>name</Text>
          <TextInput
            style={[
              addList_Style.input,
              focusedField === 'name' && { borderColor: 'blue', borderWidth: 2 }
            ]}
            value={name}
            onChangeText={setName}
            placeholder="ชื่อรายการ"
            onFocus={() => setFocusedField('name')}
            onBlur={() => setFocusedField(null)}
          />

          <Text style={addList_Style.label}>create</Text>
          <TouchableOpacity onPress={() => { setShowDatePicker(true); setFocusedField('date'); }}>
            <TextInput
              style={[
                addList_Style.input,
                focusedField === 'date' && { borderColor: 'blue', borderWidth: 2 }
              ]}
              value={date}
              placeholder={getTodayThai()}
              editable={false}
              pointerEvents="none"
            />
          </TouchableOpacity>

          {showDatePicker && (
            <DateTimePicker
              value={selectedDate}
              mode="date"
              display="default"
              onChange={handleDateChange}
            />
          )}

          {/* แสดงรายการ item เมื่อโหมด clone */}
          {mode === 'clone' && (
            <>
              <Text style={[addList_Style.label, { marginTop: 12 }]}>
                items to copy ({prefillItems.length})
              </Text>
              <View style={{ borderWidth: 1, borderColor: '#ddd', borderRadius: 8, paddingVertical: 8 }}>
                <ScrollView style={{ maxHeight: 180, paddingHorizontal: 12 }}>
                  {prefillItems.map((it, idx) => (
                    <Text key={`${it.item_name}-${idx}`} style={{ marginVertical: 2, color: '#333' }}>
                      • {it.item_name} {it.item_quantity ? `× ${it.item_quantity}` : ''}{it.unit_id ? ` ${it.unit_id}` : ''}
                    </Text>
                  ))}
                </ScrollView>
              </View>
            </>
          )}

          <View style={addList_Style.buttonRow}>
            <TouchableOpacity onPress={onClose} style={addList_Style.cancelButton}>
              <Text style={addList_Style.buttonText}>cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleConfirm} style={addList_Style.confirmButton}>
              <Text style={addList_Style.buttonText}>{confirmMap[mode]}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
