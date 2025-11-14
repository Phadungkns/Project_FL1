//screen/Units.js
import React, { useState, useEffect } from 'react';
import { Text, FlatList, View, TouchableOpacity, Alert } from 'react-native';
import { Appbar } from 'react-native-paper';
import Dashboard from '../components/Dashboard';
import FloatingAddButton from '../components/FloatingAddButton';
import AddUnitModal from '../components/AddUnitModal';
import { useAuth } from '../context/AuthContext';

export default function Units() {
    const [modalVisible, setModalVisible] = useState(false);
    const [units, setUnits] = useState([]);
    const [editData, setEditData] = useState(null);
    const [isEdit, setIsEdit] = useState(false);
    const { ready, token } = useAuth();

    const BACKEND_URL = 'http://10.0.2.2:5000/api/units';

    useEffect(() => {
        if (ready && token) fetchUnits();
    }, [ready, token]);

    const fetchUnits = async () => {
        if (!token) return;
        try {
            const res = await fetch(BACKEND_URL, {
                headers: { 'Authorization': `Bearer ${token}` },
            });
            const json = await res.json();
            setUnits(Array.isArray(json) ? json : []);
        } catch (err) {
            console.error(err);
            Alert.alert('เกิดข้อผิดพลาด', 'โหลดข้อมูลหน่วยไม่สำเร็จ');
        }
    };

    const handleConfirm = async (payload) => {
        console.log('Sending payload:', payload); //แสดง การเพิ่ม
        try {
            const isUpdate = isEdit && editData?._id;
            const url = isUpdate ? `${BACKEND_URL}/${editData._id}` : BACKEND_URL;
            const method = isUpdate ? 'PUT' : 'POST';

            const body = {
                unit_name: payload.unit_name,
                unit_sort: payload.unit_sort ?? 0,   // ไม่ส่งมาก็ให้ backend default = 0 อยู่แล้ว
            };

            const res = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify(body),
            });

            if (!res.ok) {
                const errJson = await res.json().catch(() => ({}));
                throw new Error(errJson?.error || `${method} failed: ${res.status}`);
            }
            await fetchUnits();
        } catch (err) {
            console.error(err);
            Alert.alert('เกิดข้อผิดพลาด', String(err?.message || 'บันทึกหน่วยไม่สำเร็จ'));
        } finally {
            setModalVisible(false);
            setEditData(null);
            setIsEdit(false);
        }
    };

    const handleEdit = (item) => {
        setEditData(item);
        setIsEdit(true);
        setModalVisible(true);
    };

    const handleDeleteItem = async (index) => {
        const id = units[index]._id;
        try {
            const res = await fetch(`${BACKEND_URL}/${id}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` },
            });

            if (!res.ok) {
                const js = await res.json().catch(() => ({}));
                if (res.status === 409) {
                    const total = Number(js?.inUse?.total ?? 0);
                    Alert.alert('ลบไม่ได้', `มีสินค้าที่ใช้งานหน่วยนี้อยู่ ${total} รายการ`);
                    return;
                }
                throw new Error(js?.error || `Delete failed: ${res.status}`);
            }

            setUnits(units.filter((_, i) => i !== index));
        } catch (err) {
            console.error(err);
            Alert.alert('เกิดข้อผิดพลาด', 'ลบหน่วยไม่สำเร็จ');
        }
    };


    const confirmDeleteItem = (index) => {
        Alert.alert('ยืนยันการลบ', 'คุณต้องการลบหน่วยนี้หรือไม่?', [
            { text: 'ยกเลิก', style: 'cancel' },
            { text: 'ตกลง', onPress: () => handleDeleteItem(index), style: 'destructive' },
        ]);
    };

    const renderHeader = ({ drawerOpen, setDrawerOpen }) => (
        <Appbar.Header style={{ backgroundColor: '#9D0707' }}>
            <Appbar.Action icon="menu" color="white" onPress={() => setDrawerOpen(!drawerOpen)} />
            <Appbar.Content title="Units" titleStyle={{ color: 'white' }} />
            <Appbar.Action icon="dots-vertical" color="white" />
        </Appbar.Header>
    );

    return (
        <>
            <Dashboard header={renderHeader}>
                {units.length === 0 ? (
                    <Text style={{ color: '#aaa', padding: 20 }}>ยังไม่มีหน่วย</Text>
                ) : (
                    <FlatList
                        data={units}
                        keyExtractor={(item) => String(item._id)}
                        style={styles.list}
                        contentContainerStyle={styles.listContent}
                        renderItem={({ item, index }) => (
                            <TouchableOpacity
                                onPress={() => handleEdit(item)}
                                onLongPress={() => confirmDeleteItem(index)}
                                activeOpacity={0.7}
                            >
                                <View style={styles.card}>
                                    <View style={styles.avatar}>
                                        <Text style={styles.avatarText}>
                                            {String(item.unit_name || '').trim().charAt(0) || 'U'}
                                        </Text>
                                    </View>

                                    <View style={styles.textCol}>
                                        <Text style={styles.name} numberOfLines={1}>{item.unit_name}</Text>
                                        {/* ใส่รายละเอียดเสริม เช่น sort หรือ id ถ้าต้องการ */}
                                        {!!item.unit_sort && (
                                            <Text style={styles.sub} numberOfLines={1}>ลำดับ: {item.unit_sort}</Text>
                                        )}
                                    </View>

                                    <Text style={styles.chevron}>›</Text>
                                </View>
                            </TouchableOpacity>
                        )}
                    />
                )}
                <FloatingAddButton onPress={() => {
                    setModalVisible(true);
                    setIsEdit(false);
                    setEditData(null);
                }} />
            </Dashboard>

            <AddUnitModal
                visible={modalVisible}
                onClose={() => setModalVisible(false)}
                onConfirm={handleConfirm}
                editData={editData}
                isEdit={isEdit}
            />
        </>
    );
    
}
const styles = {
  list: { flex: 1, backgroundColor: '#F6F7FB' },
  listContent: { padding: 16, paddingBottom: 28 },

  card: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 10,
    backgroundColor: '#fff',
    borderRadius: 14,

    // เงา (iOS) + elevation (Android)
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },

  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F1F1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: { fontWeight: '800', color: '#9D0707' },

  textCol: { flex: 1, minWidth: 0 }, // ให้ numberOfLines ทำงาน
  name: { fontSize: 15, fontWeight: '800', color: '#1F2328' },
  sub: { marginTop: 2, fontSize: 12, color: '#667085' },

  chevron: { marginLeft: 8, fontSize: 22, lineHeight: 22, color: '#98A2B3' },
};

