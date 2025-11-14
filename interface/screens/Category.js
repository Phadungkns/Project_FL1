// screens/Category.js
import React, { useState } from 'react';
import { Text, FlatList, View } from 'react-native';
import { Appbar } from 'react-native-paper';
import Dashboard from '../components/Dashboard';
import FloatingAddButton from '../components/FloatingAddButton';
import AddCategoryModal from '../components/AddCategoryModal';
import { Category_style } from '../style/Category_style';
import { TouchableOpacity } from 'react-native';
import { Alert } from 'react-native';
import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext'; // << เพิ่มบรรทัดนี้

export default function Category() {
    const [modalVisible, setModalVisible] = useState(false);
    const [categories, setCategories] = useState([]);
    const [editData, setEditData] = useState(null);
    const [isEdit, setIsEdit] = useState(false);
    const { ready, token } = useAuth();  // << เอา token มาใช้

    const BACKEND_URL = 'http://10.0.2.2:5000/api/categories'; // แก้ให้ตรงกับ server จริง

    useEffect(() => {
        if (ready && token) fetchCategories();
    }, [ready, token]);

    const fetchCategories = async () => {
        if (!token) return;
        try {
            const res = await fetch(BACKEND_URL, {
                headers: {
                    'Authorization': `Bearer ${token}`,   // << แนบ token
                },
            });
            console.log('[GET] status', res.status);         // << ดูสถานะตอบกลับ
            const json = await res.json();
            console.log('[GET] raw json =', json);           // << ดูโครงสร้างจริง

            const list =
                Array.isArray(json) ? json :
                    Array.isArray(json.data) ? json.data :
                        Array.isArray(json.categories) ? json.categories :
                            [];

            setCategories(list);
            console.log('[STATE] setCategories ->', list);    // << ดูว่าเราส่งอะไรเข้า state
        } catch (err) {
            console.error(err);
            Alert.alert('เกิดข้อผิดพลาดในการโหลดหมวดหมู่');
        }
    };


    const renderHeader = ({ drawerOpen, setDrawerOpen }) => (
        <Appbar.Header style={{ backgroundColor: '#9D0707' }}>
            <Appbar.Action icon="menu" color="white" onPress={() => setDrawerOpen(!drawerOpen)} />
            <Appbar.Content title="Category" titleStyle={{ color: 'white' }} />
            <Appbar.Action icon="dots-vertical" color="white" />
        </Appbar.Header>
    );

    const handleConfirm = async (payload) => {
        try {
            const isUpdate = isEdit && editData?._id;
            const url = isUpdate ? `${BACKEND_URL}/${editData._id}` : BACKEND_URL;
            const method = isUpdate ? 'PUT' : 'POST';   // << ใช้ PUT แทน PATCH

            // เตรียม payload ให้ตรงกับ backend
            const body = {
                category_name: payload.category_name,
                category_color: payload.category_color ?? '#FFFFFF',
                category_sort: payload.category_sort ?? 0,
            };

            const res = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,   // << แนบ token
                },
                body: JSON.stringify(body),
            });

            if (!res.ok) {
                const errJson = await res.json().catch(() => ({}));
                throw new Error(errJson?.error || `${method} failed: ${res.status}`);
            }
            await fetchCategories();
        } catch (err) {
            console.error(err);
            Alert.alert('เกิดข้อผิดพลาด', String(err?.message || 'บันทึกหมวดหมู่ไม่สำเร็จ'));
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
        const id = categories[index]._id;
        try {
            const res = await fetch(`${BACKEND_URL}/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` },
            });
            if (!res.ok) {
                const js = await res.json().catch(() => ({}));
                if (res.status === 409) {
                    const total = Number(js?.inUse?.total ?? js?.inUse?.products ?? 0);
                    Alert.alert('ลบไม่ได้', `มีสินค้าที่ใช้งานหมวดหมู่นี้อยู่ ${total} รายการ`);
                    return;
                }
                throw new Error(js?.error || `Delete failed: ${res.status}`);
            }
            setCategories(categories.filter((_, i) => i !== index));
        } catch (err) {
            console.error(err);
            Alert.alert('เกิดข้อผิดพลาดในการลบหมวดหมู่');
        }
        setModalVisible(false);
        setEditData(null);
        setIsEdit(false);
    };

    // ฟังก์ชันแสดง Alert ยืนยันลบ
    const confirmDeleteItem = (index) => {
        Alert.alert(
            'ยืนยันการลบ',
            'คุณต้องการลบรายการนี้หรือไม่?',
            [
                { text: 'ยกเลิก', style: 'cancel' },
                {
                    text: 'ตกลง',
                    onPress: () => handleDeleteItem(index),
                    style: 'destructive',
                },
            ],
            { cancelable: true }
        );
    };

    return (
        <>
            <Dashboard header={renderHeader}>
                {categories.length === 0 ? (
                    <Text style={{ color: '#aaa', padding: 20 }}>ยังไม่มีรายการ</Text>
                ) : (
                    <FlatList
                        style={{ flex: 1 }}                          // ยืดเต็ม
                        contentContainerStyle={{ padding: 12 }}      // ระยะห่างรอบรายการ (ปรับได้)
                        data={categories}
                        keyExtractor={(item, i) => String(item._id ?? item.id ?? i)}
                        renderItem={({ item, index }) => (
                            <TouchableOpacity
                                onPress={() => handleEdit(item)}
                                onLongPress={() => confirmDeleteItem(index)}
                                activeOpacity={0.7}
                                style={{ alignSelf: 'stretch' }}         // กันไว้กรณีมี container อื่น
                            >
                                <View style={Category_style.categoryItem}>
                                    <View style={[Category_style.categoryCircle, { backgroundColor: item.category_color }]} />
                                    <Text style={Category_style.categoryText}>{item.category_name}</Text>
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

            <AddCategoryModal
                visible={modalVisible}
                onClose={() => setModalVisible(false)}
                onConfirm={handleConfirm}
                editData={editData}
                isEdit={isEdit}
            />
        </>
    );
}
