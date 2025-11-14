// screens/ShoppingList.js
import React, { useState, useEffect } from 'react';
import { Text, FlatList, StyleSheet, Alert, TouchableOpacity, View } from 'react-native';
import { Appbar } from 'react-native-paper';
import Dashboard from '../components/Dashboard';
import FloatingAddButton from '../components/FloatingAddButton';
import AddListModal from '../components/AddListModal';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function ShoppingList() {
  const [lists, setLists] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalMode, setModalMode] = useState('create'); // 'create' | 'edit' | 'clone'
  const [editingList, setEditingList] = useState(null);
  const [prefillItems, setPrefillItems] = useState([]);  // << รายการ item สำหรับโหมด clone

  const navigation = useNavigation();
  const { ready, token } = useAuth();
  const API = 'http://10.0.2.2:5000/api';

  useEffect(() => { if (ready && token) fetchLists(); }, [ready, token]);

  const fetchLists = async () => {
    try {
      const res = await fetch(`${API}/shopping-lists`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      setLists(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching lists:', err);
    }
  };

  // ---------- Create ----------
  const openCreateModal = () => {
    setModalMode('create');
    setEditingList(null);
    setPrefillItems([]);
    setModalVisible(true);
  };

  // ---------- Edit ----------
  const openEditModal = (list) => {
    setModalMode('edit');
    setEditingList(list);
    setPrefillItems([]);
    setModalVisible(true);
  };

  // ---------- Clone ----------
  const openCloneModal = async (list) => {
    try {
      // โหลด items ของลิสต์ต้นทาง
      const res = await fetch(`${API}/shopping-list-items/by-list-id/${list.shopping_list_id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      // เตรียม items ที่จะโชว์ใน modal และส่งไป bulk
      const normalized = (Array.isArray(data) ? data : []).map((it, idx) => ({
        item_name: it.item_name,
        item_quantity: Number.isFinite(Number(it.item_quantity)) ? Number(it.item_quantity) : 1,
        unit_id: it.unit_ref?.unit_id || it.unit_id || '', // populate แล้วได้ unit_ref.unit_id
        checked: !!it.checked,
        item_sort: Number.isFinite(Number(it.item_sort)) ? Number(it.item_sort) : idx
      }));
      setModalMode('clone');
      setEditingList(list);
      setPrefillItems(normalized);
      setModalVisible(true);
    } catch (e) {
      console.error('openCloneModal error', e);
      Alert.alert('เกิดข้อผิดพลาด', 'โหลดรายการของลิสต์ที่ต้องการคัดลอกไม่สำเร็จ');
    }
  };

  // ---------- Confirm (Create / Edit / Clone) ----------
  const handleModalConfirm = async ({ name, date }) => {
  const listName = String(name || '').trim();
  if (!listName) {
    Alert.alert('กรอกไม่ครบ', 'กรุณากรอกชื่อรายการ');
    return;
  }

  try {
    if (modalMode === 'create') {
      // CREATE
      const res = await fetch(`${API}/shopping-lists`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ list_name: listName, created_on: date }),
      });

      if (!res.ok) {
        const e = await res.json().catch(() => ({}));
        if (res.status === 409) {
          Alert.alert('ชื่อลิสต์ซ้ำ', 'ชื่อลิสต์นี้มีอยู่แล้วในบัญชีของคุณ');
        } else {
          Alert.alert('สร้างไม่สำเร็จ', e?.error || `HTTP ${res.status}`);
        }
        return; // *** อย่าปิด modal ***
      }

      const saved = await res.json();
      setLists(prev => [saved, ...prev]);
      setModalVisible(false);           // ปิดเฉพาะเมื่อสำเร็จ
      setEditingList(null);
      setPrefillItems([]);
      navigation.navigate('ShoppingListDetail', { list: saved });

    } else if (modalMode === 'edit') {
      // UPDATE
      const res = await fetch(`${API}/shopping-lists/${editingList._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ list_name: listName, created_on: date }),
      });

      if (!res.ok) {
        const e = await res.json().catch(() => ({}));
        if (res.status === 409) {
          Alert.alert('ชื่อลิสต์ซ้ำ', 'ชื่อลิสต์นี้มีอยู่แล้วในบัญชีของคุณ');
        } else {
          Alert.alert('อัปเดตไม่สำเร็จ', e?.error || `HTTP ${res.status}`);
        }
        return; // *** อย่าปิด modal ***
      }

      const updated = await res.json();
      setLists(prev => prev.map(l => (l._id === updated._id ? updated : l)));
      setModalVisible(false);
      setEditingList(null);
      setPrefillItems([]);

    } else {
      // CLONE: สร้างลิสต์ใหม่ แล้ว bulk items
      // 1) สร้าง list ใหม่
      const res1 = await fetch(`${API}/shopping-lists`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ list_name: listName, created_on: date }),
      });

      if (!res1.ok) {
        const e = await res1.json().catch(() => ({}));
        if (res1.status === 409) {
          Alert.alert('ชื่อลิสต์ซ้ำ', 'ชื่อลิสต์นี้มีอยู่แล้วในบัญชีของคุณ');
        } else {
          Alert.alert('สร้างไม่สำเร็จ', e?.error || `HTTP ${res1.status}`);
        }
        return; // *** อย่าปิด modal ***
      }

      const newList = await res1.json();

      // 2) ส่ง items แบบ bulk (กันชื่อ item ซ้ำในลิสต์เดียวกันไว้แล้ว)
      if (prefillItems.length > 0) {
        const seen = new Map();
        const deduped = prefillItems.map((it) => {
          const base = it.item_name || 'item';
          let candidate = base;
          let i = 2;
          while (seen.has(candidate)) candidate = `${base} (${i++})`;
          seen.set(candidate, true);
          return { ...it, item_name: candidate };
        });

        const res2 = await fetch(`${API}/shopping-list-items/bulk`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({
            shopping_list_id: newList.shopping_list_id,
            items: deduped
          }),
        });

        if (!res2.ok) {
          const e2 = await res2.json().catch(() => ({}));
          // ลิสต์ถูกสร้างแล้ว แต่คัดลอก items ไม่สำเร็จ — แจ้งเตือนและยังคงพาเข้าไปที่ลิสต์ใหม่
          Alert.alert('คัดลอกของไม่สำเร็จ', e2?.error || `HTTP ${res2.status}`);
        }
      }

      // 3) อัปเดต state + ไปหน้ารายละเอียดลิสต์ใหม่
      setLists(prev => [newList, ...prev]);
      setModalVisible(false);
      setEditingList(null);
      setPrefillItems([]);
      navigation.navigate('ShoppingListDetail', { list: newList });
    }
  } catch (err) {
    console.error('Save/Clone list error:', err);
    Alert.alert('เกิดข้อผิดพลาด', String(err.message || err));
    // *** อย่าปิด modal เมื่อ error จากเครือข่าย/อื่น ๆ ***
  }
};

  // ---------- Delete (Long Press) ----------
  const confirmDeleteList = (list) => {
    Alert.alert(
      'ยืนยันการลบ',
      `ลบลิสต์ "${list.list_name}" และของในลิสต์ทั้งหมดหรือไม่?`,
      [
        { text: 'ยกเลิก', style: 'cancel' },
        { text: 'ลบ', style: 'destructive', onPress: () => deleteList(list) },
      ],
      { cancelable: true }
    );
  };

  const deleteList = async (list) => {
    try {
      const res = await fetch(`${API}/shopping-lists/${list._id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        const e = await res.json().catch(()=>({}));
        Alert.alert('ลบไม่สำเร็จ', e?.error || `HTTP ${res.status}`);
        return;
      }
      setLists(prev => prev.filter(l => l._id !== list._id));
    } catch (e) {
      console.error('delete list error', e);
      Alert.alert('เกิดข้อผิดพลาด', 'ลบไม่สำเร็จ');
    }
  };

  const renderHeader = ({ drawerOpen, setDrawerOpen }) => (
    <Appbar.Header style={{ backgroundColor: '#9D0707' }}>
      <Appbar.Action icon="menu" color="white" onPress={() => setDrawerOpen(!drawerOpen)} />
      <Appbar.Content title="Shopping List" titleStyle={{ color: 'white' }} />
      <Appbar.Action icon="dots-vertical" color="white" />
    </Appbar.Header>
  );

  return (
    <>
      <Dashboard header={renderHeader}>
        {lists.length === 0 ? (
          <Text style={{ color: '#aaa', padding: 20 }}>ยังไม่มีรายการ</Text>
        ) : (
          <FlatList
            data={lists}
            keyExtractor={(item) => item._id || item.shopping_list_id}
            renderItem={({ item }) => (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => navigation.navigate('ShoppingListDetail', { list: item })}
                onLongPress={() => confirmDeleteList(item)}
                style={styles.listItem}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.listText}>{item.list_name}</Text>
                  <Text style={styles.listDate}>
                    {item.created_on
                      ? new Date(item.created_on).toLocaleDateString('th-TH')
                      : (item.createdAt ? new Date(item.createdAt).toLocaleDateString('th-TH') : '')
                    }
                  </Text>
                </View>

                {/* ปุ่มแก้ไข */}
                <TouchableOpacity onPress={() => openEditModal(item)} style={{ paddingHorizontal: 8 }}>
                  <MaterialCommunityIcons name="pencil" size={22} color="#9D0707" />
                </TouchableOpacity>

                {/* ปุ่มคัดลอกเป็นลิสต์ใหม่ (+) */}
                <TouchableOpacity onPress={() => openCloneModal(item)} style={{ paddingLeft: 4 }}>
                  <MaterialCommunityIcons name="plus-box" size={24} color="#9D0707" />
                </TouchableOpacity>
              </TouchableOpacity>
            )}
          />
        )}
        <FloatingAddButton onPress={openCreateModal} />
      </Dashboard>

      {/* Modal เดียว รองรับ 3 โหมด: create / edit / clone */}
      <AddListModal
        visible={modalVisible}
        onClose={() => { setModalVisible(false); setEditingList(null); setPrefillItems([]); }}
        onConfirm={handleModalConfirm}
        mode={modalMode}
        initialData={editingList}
        prefillItems={prefillItems}  // << ส่งรายการไปแสดงใน Modal ตอน clone
      />
    </>
  );
}

const styles = StyleSheet.create({
  listItem: {
    backgroundColor: '#fff',
    padding: 16,
    marginVertical: 6,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
    width: '92%',
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  listText: { fontSize: 18, color: '#333' },
  listDate: { fontSize: 14, color: '#888' },
});
