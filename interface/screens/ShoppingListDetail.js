// Screens/ShoppingDetail.js
import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, Alert } from 'react-native';
import AddItemModal from '../components/AddItemModal';
import Dashboard from '../components/Dashboard';
import { Appbar } from 'react-native-paper';
import FloatingAddButton from '../components/FloatingAddButton';
import { StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';

export default function ShoppingListDetail({ route }) {
  const { list } = route.params;
  const [items, setItems] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [units, setUnits] = useState([]); // [{unit_id, unit_name}, ...]

  const API = 'http://10.0.2.2:5000/api';
  const { ready, token } = useAuth();

  useEffect(() => {
    if (ready && token) {
      fetchItems();
      fetchUnits();
    }
  }, [ready, token]);

  const fetchItems = async () => {
    try {
      const res = await fetch(`${API}/shopping-list-items/by-list-id/${list.shopping_list_id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      console.log("Items from backend:", data); // <--- ตรวจสอบ property
      const normalized = (Array.isArray(data) ? data : []).map(it => ({
        ...it,
        unit_id: it.unit_id || it.unit_ref?.unit_id || '',
        unit_name: it.unit_name || it.unit_ref?.unit_name || '',
      }));
      setItems(normalized);
    } catch (err) {
      console.error("Error fetching items:", err);
    }
  };

  const fetchUnits = async () => {
    try {
      const res = await fetch(`${API}/units`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      // map ให้เหลือเฉพาะที่ modal ใช้ง่าย
      setUnits((Array.isArray(data) ? data : []).map(u => ({ id: u.unit_id, name: u.unit_name })));
    } catch (e) { console.error('fetchUnits error', e); }
  };

  const renderHeader = ({ drawerOpen, setDrawerOpen }) => (
    <Appbar.Header style={{ backgroundColor: '#9D0707' }}>
      <Appbar.Action icon="menu" color="white" onPress={() => setDrawerOpen(!drawerOpen)} />
      <Appbar.Content title={list.list_name || list.name}  // <- ใช้ list_name ก่อน fallback เป็น name
        titleStyle={{ color: 'white' }} />
      <Appbar.Action icon="dots-vertical" color="white" />
    </Appbar.Header>
  );

  const openAddModal = () => {
    setEditingItem(null);
    setModalVisible(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setModalVisible(true);
  };

  // API: เพิ่ม item
  const addItem = async (data) => {
  try {
    const res = await fetch(`${API}/shopping-list-items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        shopping_list_id: list.shopping_list_id,
        item_name: data.name,
        item_quantity: data.quantity,
        unit_id: data.unit,
      })
    });

    if (!res.ok) {
      const e = await res.json().catch(() => ({}));
      const msg = e?.error || '';
      if (res.status === 409 || /duplicate key|already exists/i.test(msg)) {
        Alert.alert('ชื่อซ้ำ', 'ชื่อนี้มีอยู่แล้วในลิสต์นี้');
      } else if (res.status === 404 && /unit/i.test(msg)) {
        Alert.alert('หน่วยไม่พบ', 'กรุณาเลือกหน่วยให้ถูกต้อง');
      } else if (res.status === 404 && /list not found/i.test(msg)) {
        Alert.alert('ไม่พบลิสต์', 'ลิสต์นี้อาจถูกลบไปแล้ว');
      } else {
        Alert.alert('เกิดข้อผิดพลาดในการเพิ่ม item', msg || `HTTP ${res.status}`);
      }
      return false; // << ล้มเหลว
    }

    await fetchItems();
    return true;      // << สำเร็จ
  } catch (err) {
    console.error(err);
    Alert.alert('เกิดข้อผิดพลาดในการเชื่อมต่อ server', String(err.message || err));
    return false;     // << ล้มเหลว
  }
};


  // API: แก้ไข item
  const editItem = async (id, data) => {
  try {
    const res = await fetch(`${API}/shopping-list-items/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        item_name: data.name,
        item_quantity: data.quantity,
        unit_id: data.unit
      })
    });

    if (!res.ok) {
      const e = await res.json().catch(()=>({}));
      const msg = e?.error || '';
      if (res.status === 409 || /duplicate key|already exists/i.test(msg)) {
        Alert.alert('ชื่อซ้ำ', 'ชื่อนี้มีอยู่แล้วในลิสต์นี้');
      } else {
        Alert.alert('แก้ไขไม่สำเร็จ', msg || `HTTP ${res.status}`);
      }
      return false;
    }

    await fetchItems();
    return true;
  } catch (err) {
    console.error(err);
    Alert.alert('เกิดข้อผิดพลาดในการแก้ไข item', String(err.message || err));
    return false;
  }
};


  // API: ลบ item
  const deleteItem = async (id) => {
    try {
      await fetch(`${API}/shopping-list-items/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      fetchItems();
    } catch (err) {
      console.error(err);
      alert('เกิดข้อผิดพลาดในการลบ item');
    }
  };

  const handleAddOrEditItem = async (data) => {
  let ok = false;
  if (editingItem) {
    ok = await editItem(editingItem._id, {
      name: data.name,
      quantity: data.quantity,
      unit: data.unit
    });
  } else {
    ok = await addItem(data);
  }
  if (ok) {
    setModalVisible(false);
    setEditingItem(null);
  }
};


  const confirmDeleteItem = (item) => {
    Alert.alert(
      'ยืนยันการลบ',
      'คุณต้องการลบรายการนี้หรือไม่?',
      [
        { text: 'ยกเลิก', style: 'cancel' },
        { text: 'ตกลง', onPress: () => deleteItem(item._id), style: 'destructive' }
      ],
      { cancelable: true }
    );
  };

  // สลับสถานะ purchased
  const toggleItemPurchased = async (item) => {
    try {
      await fetch(`${API}/shopping-list-items/${item._id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ checked: !item.checked })
      });
      fetchItems();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <>
      <Dashboard header={renderHeader}>
        {items.length === 0 ? (
          <Text style={{ color: '#aaa', padding: 20 }}>ยังไม่มีรายการ</Text>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => item._id}
            renderItem={({ item }) => (
              <View style={[styles.listItem, { flexDirection: 'row', alignItems: 'center' }]}>
                <TouchableOpacity
                  onPress={() => toggleItemPurchased(item)}
                  style={{ paddingRight: 10 }}
                >
                  <MaterialCommunityIcons
                    name={item.checked ? 'checkbox-marked' : 'checkbox-blank-outline'}
                    size={22}
                    color={item.checked ? '#9D0707' : '#9aa0a6'}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => { if (!item.checked) openEditModal(item); }}
                  onLongPress={() => confirmDeleteItem(item)}
                  style={{ flex: 1 }}
                  activeOpacity={item.checked ? 1 : 0.5}
                >
                  <Text style={[styles.listText, item.checked && styles.purchasedText]}>
                    {item.item_name || item.name} - {item.item_quantity || item.quantity} {item.unit_name || item.unit_id || ''}
                  </Text>

                </TouchableOpacity>
              </View>
            )}
          />
        )}

        <FloatingAddButton onPress={openAddModal} />
      </Dashboard>

      <AddItemModal
        visible={modalVisible}
        onConfirm={handleAddOrEditItem}
        onCancel={() => { setModalVisible(false); setEditingItem(null); }}
        initialData={editingItem}
        units={units} // << ส่งหน่วยจริงจาก DB
      />
    </>
  );
}

const styles = StyleSheet.create({
  listItem: {
    backgroundColor: '#fff',
    padding: 16,
    marginVertical: 3,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
    width: '100%',
    alignSelf: 'center',
    marginHorizontal: 145 //จุดต้องแก้ไข หากเอาออก List จะรวมกัน***********
  },
  listText: {
    fontSize: 18,
    color: '#333',
  },
  purchasedText: {
    textDecorationLine: 'line-through',
    color: '#888',
  }
});
