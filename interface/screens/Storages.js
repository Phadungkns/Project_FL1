//screens/Storage.js
import React, { useState, useEffect } from 'react';
import { Text, FlatList, View, TouchableOpacity, Alert } from 'react-native';
import { Appbar } from 'react-native-paper';
import Dashboard from '../components/Dashboard';
import FloatingAddButton from '../components/FloatingAddButton';
import AddStoragesModal from '../components/AddStoragesModal';
import { Category_style } from '../style/Category_style';
import { useAuth } from '../context/AuthContext';

export default function Storages() {
    const [modalVisible, setModalVisible] = useState(false);
    const [storages, setStorages] = useState([]);
    const [editData, setEditData] = useState(null);
    const [isEdit, setIsEdit] = useState(false);
    const { ready, token } = useAuth();

    const BACKEND_URL = 'http://10.0.2.2:5000/api/storages';

    useEffect(() => {
        if (ready && token) fetchStorages();
    }, [ready, token]);

    const fetchStorages = async () => {
        if (!token) return;
        try {
            const res = await fetch(BACKEND_URL, {
                headers: { 'Authorization': `Bearer ${token}` },
            });
            const json = await res.json();
            const list = Array.isArray(json) ? json : Array.isArray(json.storages) ? json.storages : [];
            setStorages(list);
        } catch (err) {
            console.error(err);
            Alert.alert('เกิดข้อผิดพลาดในการโหลด Storage');
        }
    };

    const handleConfirm = async (payload) => {
        try {
            const url = isEdit && editData ? `${BACKEND_URL}/${editData._id}` : BACKEND_URL;
            const method = isEdit && editData ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify({
                    storage_name: payload.storage_name,
                    storage_color: payload.storage_color,
                    storage_detail: payload.storage_detail ?? '',   // << เพิ่มส่ง detail
                }),
            });

            if (!res.ok) throw new Error(`${method} failed: ${res.status}`);

            await fetchStorages();
        } catch (err) {
            console.error(err);
            Alert.alert('เกิดข้อผิดพลาดในการบันทึก Storage');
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
        const id = storages[index]._id;
        try {
            const res = await fetch(`${BACKEND_URL}/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` },
            });
            if (!res.ok) {
                const js = await res.json().catch(() => ({}));
                if (res.status === 409) {
                    const total = Number(js?.inUse?.total ?? 0);
                    Alert.alert('ลบไม่ได้', `มีรายการที่ใช้งานที่เก็บนี้อยู่ ${total} รายการ`);
                    return;
                }
                throw new Error(js?.error || `Delete failed: ${res.status}`);
            }
            setStorages(storages.filter((_, i) => i !== index));
        } catch (err) {
            console.error(err);
            Alert.alert('เกิดข้อผิดพลาดในการลบ Storage');
        }
        setModalVisible(false);
        setEditData(null);
        setIsEdit(false);
    };

    const confirmDeleteItem = (index) => {
        Alert.alert(
            'ยืนยันการลบ',
            'คุณต้องการลบรายการนี้หรือไม่?',
            [
                { text: 'ยกเลิก', style: 'cancel' },
                { text: 'ตกลง', onPress: () => handleDeleteItem(index), style: 'destructive' },
            ],
            { cancelable: true }
        );
    };

    return (
        <>
            <Dashboard header={({ drawerOpen, setDrawerOpen }) => (
                <Appbar.Header style={{ backgroundColor: '#9D0707' }}>
                    <Appbar.Action icon="menu" color="white" onPress={() => setDrawerOpen(!drawerOpen)} />
                    <Appbar.Content title="Storages" titleStyle={{ color: 'white' }} />
                    <Appbar.Action icon="dots-vertical" color="white" />
                </Appbar.Header>
            )}>
                {storages.length === 0 ? (
                    <Text style={{ color: '#aaa', padding: 20 }}>ยังไม่มี Storage</Text>
                ) : (
                    <FlatList
                        data={storages}
                        keyExtractor={(item, index) => String(item._id ?? item.id ?? index)}
                        renderItem={({ item, index }) => (
                            <TouchableOpacity
                                onPress={() => handleEdit(item)}
                                onLongPress={() => confirmDeleteItem(index)}
                            >
                                <View style={Category_style.categoryItem}>
                                    <View style={[Category_style.categoryCircle, { backgroundColor: item.storage_color }]} />
                                    <View style={{ flex: 1 }}>
                                        <Text style={Category_style.categoryText}>
                                            {item.storage_name}
                                        </Text>
                                        {Boolean(item.storage_detail?.trim()) ? (
                                            <Text style={Category_style.detailText} numberOfLines={2} ellipsizeMode="tail">
                                                {item.storage_detail}
                                            </Text>
                                        ) : (
                                            <Text style={Category_style.detailPlaceholder}>—</Text>
                                        )}
                                    </View>
                                </View>
                            </TouchableOpacity>
                        )}
                    />
                )}
                <FloatingAddButton
                    onPress={() => {
                        setModalVisible(true);
                        setIsEdit(false);
                        setEditData(null);
                    }}
                />
            </Dashboard>

            <AddStoragesModal
                visible={modalVisible}
                onClose={() => setModalVisible(false)}
                onConfirm={handleConfirm}
                editData={editData}
                isEdit={isEdit}
                existingStorages={storages} // ส่ง list สำหรับเช็คชื่อซ้ำ
            />
        </>
    );
}
